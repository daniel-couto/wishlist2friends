import { normalizeTitle } from '@w2f/domain';
import type { Offer } from '../domain/offer.js';
import type { Product } from '../domain/product.js';
import type { OfferRepository, ProductRepository } from './ports/catalog-repositories.js';

export const MAX_SUGGESTIONS = 6;

export interface ProductSuggestion {
  product: Product;
  offer: Offer;
}

/** Offers we can still read first, then the cheapest known price. */
function bestOffer(offers: readonly Offer[]): Offer | undefined {
  const rank = (o: Offer) => {
    const s = o.snapshot();
    return [
      s.status === 'active' ? 0 : 1,
      s.lastCheckedAt ? 0 : 1,
      s.priceCents ?? Number.MAX_SAFE_INTEGER,
    ];
  };
  return [...offers].sort((a, b) => {
    const [x, y] = [rank(a), rank(b)];
    return x[0]! - y[0]! || x[1]! - y[1]! || x[2]! - y[2]!;
  })[0];
}

/**
 * Autocomplete for "add an item": products of the shared catalog whose name came from a store
 * page. Personal descriptions never reach the catalog, and typed titles are never listed.
 */
export class SearchProducts {
  constructor(
    private readonly products: ProductRepository,
    private readonly offers: OfferRepository,
  ) {}

  async execute(query: string): Promise<ProductSuggestion[]> {
    const normalized = normalizeTitle(query);
    if (normalized.length < 2) return [];
    const found = await this.products.searchListed(normalized, MAX_SUGGESTIONS);
    const suggestions = await Promise.all(
      found.map(async (product) => ({
        product,
        offer: bestOffer(await this.offers.listByProduct(product.id)),
      })),
    );
    return suggestions.filter((s): s is ProductSuggestion => s.offer !== undefined);
  }
}
