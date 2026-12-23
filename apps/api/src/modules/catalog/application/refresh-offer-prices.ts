import type { Clock, IdGenerator } from '../../../shared/kernel/clock.js';
import type { Offer } from '../domain/offer.js';
import { PRICE_DROPPED } from './catalog-events.js';
import { canonicalProduct, pricePointFor } from './catalog-matching.js';
import type { ExtractedProduct } from '@w2f/extractors';
import type { ExtractProductError, ExtractProductFromUrl } from './extract-product.js';
import type { OfferRepository, ProductRepository } from './ports/catalog-repositories.js';
import { listingFrom } from './recent-pages.js';

/** Failures that will not fix themselves: stop monitoring until the store or the link changes. */
const PERMANENT: ReadonlySet<ExtractProductError['kind']> = new Set([
  'invalid_url',
  'blocked_destination',
  'robots_disallowed',
  'collection_disabled',
]);

export interface RefreshReport {
  checked: number;
  updated: number;
  failed: number;
  skipped: number;
  drops: number;
  /** Per store domain, for the job metrics in the logs (prompt §2). */
  byDomain: Record<string, { ok: number; failed: number }>;
}

/**
 * The periodic price job: re-reads due offers through the same polite, SSRF-safe pipeline used
 * for previews (robots.txt, per-domain rate limit, store collection policy).
 */
export class RefreshOfferPrices {
  constructor(
    private readonly offers: OfferRepository,
    private readonly products: ProductRepository,
    private readonly extract: ExtractProductFromUrl,
    private readonly clock: Clock,
    private readonly ids: IdGenerator,
  ) {}

  async execute(limit: number): Promise<RefreshReport> {
    const report: RefreshReport = {
      checked: 0,
      updated: 0,
      failed: 0,
      skipped: 0,
      drops: 0,
      byDomain: {},
    };
    const due = await this.offers.listDue(this.clock.now(), limit);
    for (const offer of due) {
      const outcome = await this.refresh(offer);
      const domain = (report.byDomain[offer.snapshot().storeDomain] ??= { ok: 0, failed: 0 });
      report.checked++;
      if (outcome === 'skipped') report.skipped++;
      else if (outcome === 'failed') {
        report.failed++;
        domain.failed++;
      } else {
        report.updated++;
        domain.ok++;
        if (outcome === 'dropped') report.drops++;
      }
    }
    return report;
  }

  private async refresh(offer: Offer): Promise<'updated' | 'dropped' | 'failed' | 'skipped'> {
    const result = await this.extract.execute(offer.url);
    const now = this.clock.now();
    if (!result.ok) {
      // Our own per-domain limiter said "not now": leave it due for the next run.
      if (result.error.kind === 'rate_limited') return 'skipped';
      offer.recordFailure(result.error.kind, PERMANENT.has(result.error.kind), now);
      await this.offers.save(offer);
      return 'failed';
    }
    const p = result.value.product;
    const before = offer.snapshot();
    const drop = offer.recordCheck(
      {
        priceCents: p.priceCents?.value ?? null,
        currency: p.currency?.value ?? null,
        availability: p.availability?.value ?? 'unknown',
        source: p.priceCents?.source ?? 'json_ld',
      },
      now,
    );
    await this.offers.save(offer, {
      pricePoint: pricePointFor(this.ids, offer, before, now),
      events: drop
        ? [{ id: this.ids.next(), type: PRICE_DROPPED, occurredAt: now, payload: drop }]
        : [],
    });
    await this.list(offer.productId, p, now);
    return drop ? 'dropped' : 'updated';
  }

  /** A product known only by typed text gets the store's title, so it can be suggested. */
  private async list(productId: string, page: ExtractedProduct, now: Date): Promise<void> {
    const listing = listingFrom(page);
    if (!listing) return;
    const product = await canonicalProduct(this.products, productId);
    if (!product || product.isListed) return;
    product.list(listing, now);
    await this.products.save(product);
  }
}
