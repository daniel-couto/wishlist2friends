import { lookup as dnsLookup } from 'node:dns/promises';
import { isIP } from 'node:net';
import { Agent, request } from 'undici';
import { isPublicAddress } from './ip-policy.js';

export type SafeFetchErrorKind =
  | 'invalid_url'
  | 'blocked_destination'
  | 'dns_failure'
  | 'too_many_redirects'
  | 'timeout'
  | 'too_large'
  | 'unsupported_content_type'
  | 'http_error'
  | 'network_error';

export class SafeFetchError extends Error {
  constructor(
    readonly kind: SafeFetchErrorKind,
    message: string,
    readonly status?: number,
  ) {
    super(message);
    this.name = 'SafeFetchError';
  }
}

export interface SafeFetchOptions {
  /** Accepted content types (prefix match on the media type, e.g. "text/html", "image/"). */
  accept: readonly string[];
  maxBytes: number;
  timeoutMs?: number;
  maxRedirects?: number;
  headers?: Record<string, string>;
}

export interface SafeFetchResult {
  finalUrl: string;
  status: number;
  contentType: string;
  body: Buffer;
  headers: Record<string, string | string[] | undefined>;
}

export type Resolver = (hostname: string) => Promise<{ address: string; family: number }[]>;

export interface SafeHttpClientConfig {
  userAgent: string;
  resolver?: Resolver;
  /** Test seam only: production must keep the default public-address policy. */
  isAllowedAddress?: (address: string) => boolean;
  /** Test seam only: lets tests reach a local server on a random port. */
  allowNonDefaultPorts?: boolean;
}

type LookupCallback = (
  err: Error | null,
  address: string | { address: string; family: number }[],
  family?: number,
) => void;

const DEFAULT_PORTS: Record<string, string> = { 'http:': '80', 'https:': '443' };

/**
 * Outbound HTTP for user-supplied URLs (prompt §5.4):
 * - http/https only, default ports only, no credentials in URL
 * - every DNS answer must be public; the connection is pinned to the validated IP (no DNS rebinding)
 * - redirects followed manually (max N), each hop re-validated
 * - total timeout, response size cap, content-type allowlist
 */
export class SafeHttpClient {
  private readonly resolver: Resolver;
  private readonly isAllowed: (address: string) => boolean;

  constructor(private readonly config: SafeHttpClientConfig) {
    this.resolver = config.resolver ?? ((host) => dnsLookup(host, { all: true, verbatim: true }));
    this.isAllowed = config.isAllowedAddress ?? isPublicAddress;
  }

  async fetch(rawUrl: string, options: SafeFetchOptions): Promise<SafeFetchResult> {
    const timeoutMs = options.timeoutMs ?? 8_000;
    const maxRedirects = options.maxRedirects ?? 5;
    const signal = AbortSignal.timeout(timeoutMs);
    let url = this.validateUrl(rawUrl);

    for (let hop = 0; hop <= maxRedirects; hop++) {
      const pinned = await this.resolvePinned(url.hostname);
      const result = await this.requestOnce(url, pinned, options, signal);
      if ('redirect' in result) {
        url = this.validateUrl(new URL(result.redirect, url).toString());
        continue;
      }
      return result;
    }
    throw new SafeFetchError('too_many_redirects', `More than ${maxRedirects} redirects`);
  }

  private validateUrl(raw: string): URL {
    let url: URL;
    try {
      url = new URL(raw);
    } catch {
      throw new SafeFetchError('invalid_url', 'Invalid URL');
    }
    const defaultPort = DEFAULT_PORTS[url.protocol];
    if (!defaultPort)
      throw new SafeFetchError('blocked_destination', 'Only http and https are allowed');
    if (url.port && url.port !== defaultPort && !this.config.allowNonDefaultPorts)
      throw new SafeFetchError('blocked_destination', 'Non-default port');
    if (url.username || url.password)
      throw new SafeFetchError('blocked_destination', 'Credentials in URL');
    return url;
  }

  private async resolvePinned(hostname: string): Promise<{ address: string; family: number }> {
    const host = hostname.replace(/^\[|\]$/g, '');
    let answers: { address: string; family: number }[];
    if (isIP(host)) {
      answers = [{ address: host, family: isIP(host) }];
    } else {
      try {
        answers = await this.resolver(host);
      } catch {
        throw new SafeFetchError('dns_failure', 'Could not resolve host');
      }
    }
    // Reject if ANY answer is non-public: an attacker controlling DNS could mix answers.
    if (answers.length === 0 || answers.some((a) => !this.isAllowed(a.address))) {
      throw new SafeFetchError('blocked_destination', 'Destination address is not allowed');
    }
    return answers[0]!;
  }

  private async requestOnce(
    url: URL,
    pinned: { address: string; family: number },
    options: SafeFetchOptions,
    signal: AbortSignal,
  ): Promise<SafeFetchResult | { redirect: string }> {
    // The agent's lookup always returns the validated address, so the socket cannot be redirected
    // to another IP by a second DNS answer. TLS still verifies the certificate for the hostname.
    const agent = new Agent({
      connect: {
        // Node may ask for all addresses (happy-eyeballs); answer in both shapes with the pinned IP.
        lookup: (_host: string, opts: { all?: boolean }, cb: LookupCallback) =>
          opts.all
            ? cb(null, [{ address: pinned.address, family: pinned.family }])
            : cb(null, pinned.address, pinned.family),
      },
      headersTimeout: options.timeoutMs ?? 8_000,
      bodyTimeout: options.timeoutMs ?? 8_000,
    });
    try {
      const res = await request(url, {
        method: 'GET',
        dispatcher: agent,
        signal,
        headers: {
          'user-agent': this.config.userAgent,
          accept: options.accept.join(', ') + ', */*;q=0.1',
          'accept-language': 'pt-BR,pt;q=0.9,en;q=0.5',
          ...options.headers,
        },
      });

      if (res.statusCode >= 300 && res.statusCode < 400) {
        await res.body.dump();
        const location = res.headers.location;
        if (typeof location !== 'string')
          throw new SafeFetchError('http_error', 'Redirect without location', res.statusCode);
        return { redirect: location };
      }
      if (res.statusCode >= 400) {
        await res.body.dump();
        throw new SafeFetchError('http_error', `HTTP ${res.statusCode}`, res.statusCode);
      }

      const contentType = String(res.headers['content-type'] ?? '')
        .split(';')[0]!
        .trim()
        .toLowerCase();
      if (!options.accept.some((a) => contentType.startsWith(a))) {
        await res.body.dump();
        throw new SafeFetchError(
          'unsupported_content_type',
          `Content type not allowed: ${contentType || 'none'}`,
        );
      }
      const declared = Number(res.headers['content-length']);
      if (Number.isFinite(declared) && declared > options.maxBytes) {
        await res.body.dump();
        throw new SafeFetchError('too_large', 'Response too large');
      }

      const chunks: Buffer[] = [];
      let size = 0;
      for await (const chunk of res.body) {
        const buf = chunk as Buffer;
        size += buf.length;
        if (size > options.maxBytes) {
          res.body.destroy();
          throw new SafeFetchError('too_large', 'Response too large');
        }
        chunks.push(buf);
      }
      return {
        finalUrl: url.toString(),
        status: res.statusCode,
        contentType,
        body: Buffer.concat(chunks),
        headers: res.headers,
      };
    } catch (e) {
      if (e instanceof SafeFetchError) throw e;
      if (
        signal.aborted ||
        (e as { name?: string }).name === 'AbortError' ||
        /Timeout/i.test((e as Error).name)
      ) {
        throw new SafeFetchError('timeout', 'Request timed out');
      }
      throw new SafeFetchError('network_error', 'Network error');
    } finally {
      await agent.close();
    }
  }
}
