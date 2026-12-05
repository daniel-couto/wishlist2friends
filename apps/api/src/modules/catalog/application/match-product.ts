import type { ProductFacts } from '../domain/product.js';
import {
  canonicalProduct,
  strongMatch,
  subjectOf,
  titleSuggestion,
  type CatalogMatch,
} from './catalog-matching.js';
import type { OfferRepository, ProductRepository } from './ports/catalog-repositories.js';

/**
 * Read-only matching for the "paste a link" preview: tells the user whether we already know this
 * product, and asks "is it this one?" for title-only similarity. Persists nothing.
 */
export class MatchProduct {
  constructor(
    private readonly products: ProductRepository,
    private readonly offers: OfferRepository,
  ) {}

  async execute(
    url: string,
    facts: ProductFacts,
    priceCents: number | null,
  ): Promise<CatalogMatch | null> {
    const offer = await this.offers.findByUrl(url);
    if (offer) {
      const product = await canonicalProduct(this.products, offer.productId);
      if (product) return { product, method: 'same_url', confidence: 1, needsConfirmation: false };
    }
    const subject = subjectOf(facts, priceCents);
    return (
      (await strongMatch(this.products, subject)) ?? (await titleSuggestion(this.products, subject))
    );
  }
}
