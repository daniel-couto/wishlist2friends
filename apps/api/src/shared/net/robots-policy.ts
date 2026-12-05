import robotsParser from 'robots-parser';
import { SafeFetchError, type SafeHttpClient } from './safe-http-client.js';

interface CacheEntry {
  allows: (url: string) => boolean;
  expiresAt: number;
}

/**
 * robots.txt compliance (prompt §5.2), cached per origin for `ttlMs`.
 * - 2xx: parsed and obeyed for our agent token
 * - 4xx (incl. 404): everything allowed (RFC 9309 §2.3.1.3)
 * - 5xx / network failure: everything disallowed for now (RFC 9309 §2.3.1.4 "unreachable")
 */
export class RobotsPolicy {
  private readonly cache = new Map<string, CacheEntry>();

  constructor(
    private readonly http: SafeHttpClient,
    private readonly agentToken: string,
    private readonly ttlMs = 6 * 60 * 60 * 1000,
    private readonly now: () => number = Date.now,
  ) {}

  async isAllowed(url: string): Promise<boolean> {
    const origin = new URL(url).origin;
    let entry = this.cache.get(origin);
    if (!entry || entry.expiresAt < this.now()) {
      entry = await this.load(origin);
      this.cache.set(origin, entry);
    }
    return entry.allows(url);
  }

  private async load(origin: string): Promise<CacheEntry> {
    const robotsUrl = `${origin}/robots.txt`;
    const expiresAt = this.now() + this.ttlMs;
    try {
      const res = await this.http.fetch(robotsUrl, {
        accept: ['text/plain', 'text/html'],
        maxBytes: 500_000,
        timeoutMs: 5_000,
      });
      const robots = robotsParser(robotsUrl, res.body.toString('utf8'));
      return { allows: (u) => robots.isAllowed(u, this.agentToken) !== false, expiresAt };
    } catch (e) {
      if (
        e instanceof SafeFetchError &&
        e.kind === 'http_error' &&
        e.status !== undefined &&
        e.status < 500
      ) {
        return { allows: () => true, expiresAt };
      }
      if (e instanceof SafeFetchError && e.kind === 'unsupported_content_type') {
        return { allows: () => true, expiresAt }; // not a robots file; treat as absent
      }
      // Unreachable: retry sooner than the normal TTL.
      return { allows: () => false, expiresAt: this.now() + 10 * 60 * 1000 };
    }
  }
}
