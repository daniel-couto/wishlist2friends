import { parseGtin } from '@w2f/domain';
import { normalizeProductUrl, type ExtractedProduct } from '@w2f/extractors';
import type { Clock } from '../../../shared/kernel/clock.js';
import type { ProductFacts } from '../domain/product.js';

const MAX_TITLE = 200;

/**
 * What a store page says about a product, or null when the page does not look like one. People can
 * paste any link (a shared document, a photo), so a title alone is not enough: the page must also
 * state a price or a valid GTIN before its title may be suggested to other people (ADR-0041).
 */
export function listingFrom(page: ExtractedProduct): ProductFacts | null {
  const title = page.title?.value.trim();
  if (!title || title.length > MAX_TITLE) return null;
  const hasGtin = page.gtin ? parseGtin(page.gtin.value).ok : false;
  if (!page.priceCents && !hasGtin) return null;
  return {
    title,
    brand: page.brand?.value ?? null,
    gtin: page.gtin?.value ?? null,
    mpn: page.mpn?.value ?? null,
    imageUrl: page.imageUrl?.value ?? null,
  };
}

/**
 * Listings our own server read in the last minutes, kept between the "paste a link" preview and
 * the moment the item is saved. The client sends back text the user may have edited, so it cannot
 * be the source of a public title. In memory: on a miss, the price job lists the product later.
 */
export class RecentPages {
  private readonly pages = new Map<string, { listing: ProductFacts; readAt: number }>();

  constructor(
    private readonly clock: Clock,
    private readonly max = 1_000,
    private readonly ttlMs = 30 * 60_000,
  ) {}

  remember(url: string, page: ExtractedProduct): void {
    const key = normalizeProductUrl(url);
    const listing = listingFrom(page);
    if (!key || !listing) return;
    this.pages.delete(key);
    this.pages.set(key, { listing, readAt: this.clock.now().getTime() });
    if (this.pages.size > this.max) this.pages.delete(this.pages.keys().next().value!);
  }

  listingOf(url: string): ProductFacts | null {
    const key = normalizeProductUrl(url);
    const page = key ? this.pages.get(key) : undefined;
    if (!page || this.clock.now().getTime() - page.readAt > this.ttlMs) return null;
    return page.listing;
  }
}
