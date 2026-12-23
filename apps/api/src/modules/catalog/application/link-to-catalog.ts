import type { Clock, IdGenerator } from '../../../shared/kernel/clock.js';
import { Offer } from '../domain/offer.js';
import type { MatchMethod } from '../domain/matching.js';
import { Product, type ProductFacts } from '../domain/product.js';
import { PRICE_DROPPED } from './catalog-events.js';
import {
  canonicalProduct,
  pricePointFor,
  strongMatch,
  subjectOf,
  type ObservedPrice,
} from './catalog-matching.js';
import {
  DuplicateGtinError,
  DuplicateOfferUrlError,
  type OfferRepository,
  type ProductRepository,
} from './ports/catalog-repositories.js';
import type { RecentPages } from './recent-pages.js';

export interface LinkInput {
  /** Normalized product URL. */
  url: string;
  storeDomain: string;
  facts: ProductFacts;
  /** Price read from the store page; null when the user typed it (not a store observation). */
  observed: ObservedPrice | null;
  /** Product the user confirmed from a title-similarity suggestion. */
  confirmedProductId?: string | null;
}

export interface CatalogLink {
  offerId: string;
  productId: string;
  method: MatchMethod;
  confidence: number;
}

/**
 * Links a wished item's store URL to the global catalog: finds or creates the canonical product
 * and the offer for that URL (prompt §6). Strong identifiers link automatically; a title-only
 * match links only when the user confirmed it; otherwise a new "local" product is created.
 */
export class LinkToCatalog {
  constructor(
    private readonly products: ProductRepository,
    private readonly offers: OfferRepository,
    private readonly clock: Clock,
    private readonly ids: IdGenerator,
    private readonly pages: RecentPages,
  ) {}

  async execute(input: LinkInput): Promise<CatalogLink> {
    for (let attempt = 0; ; attempt++) {
      try {
        return await this.link(input);
      } catch (error) {
        // Two people adding the same product at once: the loser re-reads the winner's rows.
        const race = error instanceof DuplicateGtinError || error instanceof DuplicateOfferUrlError;
        if (!race || attempt >= 2) throw error;
      }
    }
  }

  private async link(input: LinkInput): Promise<CatalogLink> {
    const now = this.clock.now();
    const listing = this.pages.listingOf(input.url);
    const existing = await this.offers.findByUrl(input.url);
    if (existing) {
      const product = await canonicalProduct(this.products, existing.productId);
      if (product && listing && !product.isListed) {
        product.list(listing, now);
        await this.products.save(product);
      }
      if (input.observed) await this.recordObservation(existing, input.observed);
      return {
        offerId: existing.id,
        productId: product?.id ?? existing.productId,
        method: 'same_url',
        confidence: 1,
      };
    }

    const subject = subjectOf(input.facts, input.observed?.priceCents ?? null);
    let product: Product | null = null;
    let method: MatchMethod = 'new_product';
    let confidence = 1;

    const strong = await strongMatch(this.products, subject);
    if (strong) {
      product = strong.product;
      method = strong.method as MatchMethod;
      confidence = strong.confidence;
    } else if (input.confirmedProductId) {
      product = await canonicalProduct(this.products, input.confirmedProductId);
      if (product) method = 'user_confirmed';
    }

    if (product) {
      product.enrich(input.facts, now);
    } else {
      product = Product.create(this.ids.next(), input.facts, now);
    }
    if (listing) product.list(listing, now);
    await this.products.save(product);

    const offer = Offer.create(
      {
        id: this.ids.next(),
        productId: product.id,
        storeDomain: input.storeDomain,
        url: input.url,
      },
      input.observed?.priceCents != null ? input.observed : null,
      now,
    );
    await this.offers.save(offer, { pricePoint: pricePointFor(this.ids, offer, null, now) });
    return { offerId: offer.id, productId: product.id, method, confidence };
  }

  private async recordObservation(offer: Offer, observed: ObservedPrice): Promise<void> {
    if (observed.priceCents == null) return;
    const now = this.clock.now();
    const before = offer.snapshot();
    const drop = offer.recordCheck(observed, now);
    await this.offers.save(offer, {
      pricePoint: pricePointFor(this.ids, offer, before, now),
      events: drop
        ? [{ id: this.ids.next(), type: PRICE_DROPPED, occurredAt: now, payload: drop }]
        : [],
    });
  }
}
