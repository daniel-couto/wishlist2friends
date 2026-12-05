import type { IdGenerator } from '../../../shared/kernel/clock.js';
import type { Availability, Offer, PriceSource } from '../domain/offer.js';
import {
  sameBrandAndMpn,
  TITLE_SIMILARITY_THRESHOLD,
  titleSuggestionAllowed,
  type MatchMethod,
  type MatchSubject,
} from '../domain/matching.js';
import { matchingKeys, type Product, type ProductFacts } from '../domain/product.js';
import type { PricePoint, ProductRepository } from './ports/catalog-repositories.js';

export interface CatalogMatch {
  product: Product;
  method: MatchMethod | 'title_similarity';
  confidence: number;
  /** Title similarity is only a suggestion: the user must confirm it (prompt §6). */
  needsConfirmation: boolean;
}

const MAX_MERGE_HOPS = 5;

/** Follows "merged into" pointers to the product that currently represents this one. */
export async function canonicalProduct(
  products: ProductRepository,
  id: string,
): Promise<Product | null> {
  let product = await products.findById(id);
  for (let hop = 0; product?.mergedIntoId && hop < MAX_MERGE_HOPS; hop++) {
    product = await products.findById(product.mergedIntoId);
  }
  return product;
}

export function subjectOf(facts: ProductFacts, priceCents: number | null): MatchSubject {
  const { normalizedTitle, normalizedBrand, gtin, mpn } = matchingKeys(facts);
  return { normalizedTitle, normalizedBrand, gtin, mpn, priceCents };
}

function subjectOfProduct(product: Product): MatchSubject {
  const p = product.snapshot();
  return {
    normalizedTitle: p.normalizedTitle,
    normalizedBrand: p.normalizedBrand,
    gtin: p.gtin,
    mpn: p.mpn,
    priceCents: null,
  };
}

/** Strong identifiers only (GTIN, brand + MPN): safe to link without asking. */
export async function strongMatch(
  products: ProductRepository,
  subject: MatchSubject,
): Promise<CatalogMatch | null> {
  if (subject.gtin) {
    const byGtin = await products.findByGtin(subject.gtin);
    const product = byGtin && (await canonicalProduct(products, byGtin.id));
    if (product) return { product, method: 'gtin', confidence: 1, needsConfirmation: false };
  }
  if (subject.normalizedBrand && subject.mpn) {
    for (const candidate of await products.findByBrandAndMpn(
      subject.normalizedBrand,
      subject.mpn,
    )) {
      if (!sameBrandAndMpn(subject, subjectOfProduct(candidate))) continue;
      const product = await canonicalProduct(products, candidate.id);
      if (product)
        return { product, method: 'brand_mpn', confidence: 0.95, needsConfirmation: false };
    }
  }
  return null;
}

/** Best title-similarity candidate that passes the variant, brand and price rules. */
export async function titleSuggestion(
  products: ProductRepository,
  subject: MatchSubject,
): Promise<CatalogMatch | null> {
  if (subject.normalizedTitle.length < 4) return null;
  const candidates = await products.findSimilarTitles(
    subject.normalizedTitle,
    TITLE_SIMILARITY_THRESHOLD,
    5,
  );
  for (const { product, similarity } of candidates) {
    if (titleSuggestionAllowed(subject, subjectOfProduct(product))) {
      return {
        product,
        method: 'title_similarity',
        confidence: Math.round(similarity * 100) / 100,
        needsConfirmation: true,
      };
    }
  }
  return null;
}

export interface ObservedPrice {
  priceCents: number | null;
  currency: string | null;
  availability: Availability;
  source: PriceSource;
}

/** A price point is stored when the offer is new or its price changed. */
export function pricePointFor(
  ids: IdGenerator,
  offer: Offer,
  before: { priceCents: number | null; currency: string | null } | null,
  now: Date,
): PricePoint | undefined {
  const o = offer.snapshot();
  if (o.priceCents == null || o.currency == null || o.priceSource == null) return undefined;
  if (before && before.priceCents === o.priceCents && before.currency === o.currency)
    return undefined;
  return {
    id: ids.next(),
    offerId: o.id,
    priceCents: o.priceCents,
    currency: o.currency,
    availability: o.availability,
    source: o.priceSource,
    capturedAt: now,
  };
}
