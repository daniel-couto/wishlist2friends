import { err, ok, type Result } from '@w2f/domain';
import type { DomainRateLimiter } from '../../../shared/net/domain-rate-limiter.js';
import type { RobotsPolicy } from '../../../shared/net/robots-policy.js';
import { SafeFetchError, type SafeHttpClient } from '../../../shared/net/safe-http-client.js';
import type {
  FetchedPage,
  PageFetchError,
  ProductPageFetcher,
} from '../application/ports/product-page-fetcher.js';

const MAX_HTML_BYTES = 3 * 1024 * 1024;

/** Adapter: SafeHttpClient + robots.txt + per-domain rate limit. Stores only parsed facts, never the HTML. */
export class HttpProductPageFetcher implements ProductPageFetcher {
  constructor(
    private readonly http: SafeHttpClient,
    private readonly robots: RobotsPolicy,
    private readonly limiter: DomainRateLimiter,
  ) {}

  async fetch(url: string): Promise<Result<FetchedPage, PageFetchError>> {
    try {
      const host = new URL(url).hostname;
      if (!(await this.robots.isAllowed(url))) return err({ kind: 'robots_disallowed' });
      if (!(await this.limiter.acquire(host))) return err({ kind: 'rate_limited' });
      const res = await this.http.fetch(url, {
        accept: ['text/html', 'application/xhtml+xml'],
        maxBytes: MAX_HTML_BYTES,
        timeoutMs: 10_000,
      });
      // Short links redirect to another host: obey that host's robots.txt too.
      if (
        new URL(res.finalUrl).origin !== new URL(url).origin &&
        !(await this.robots.isAllowed(res.finalUrl))
      ) {
        return err({ kind: 'robots_disallowed' });
      }
      return ok({ finalUrl: res.finalUrl, html: res.body.toString('utf8') });
    } catch (e) {
      if (e instanceof SafeFetchError) {
        if (e.kind === 'blocked_destination' || e.kind === 'invalid_url')
          return err({ kind: 'blocked_destination' });
        if (e.kind === 'unsupported_content_type') return err({ kind: 'not_a_page' });
        return err({ kind: 'unreachable', detail: e.kind });
      }
      throw e;
    }
  }
}
