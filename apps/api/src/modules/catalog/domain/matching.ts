import { variantTokens } from '@w2f/domain';

/**
 * Matching rules (prompt §6), as small composable specifications. Strong rules may link
 * automatically; title similarity only ever produces a suggestion the user confirms.
 */
export type MatchMethod = 'gtin' | 'brand_mpn' | 'same_url' | 'user_confirmed' | 'new_product';

export interface MatchSubject {
  gtin: string | null;
  normalizedBrand: string | null;
  mpn: string | null;
  normalizedTitle: string;
  priceCents: number | null;
}

export type Specification = (candidate: MatchSubject, existing: MatchSubject) => boolean;

export const allOf =
  (...specs: Specification[]): Specification =>
  (a, b) =>
    specs.every((spec) => spec(a, b));

/** Two different valid GTINs are two different products, whatever else looks alike. */
export const noConflictingGtin: Specification = (a, b) => !a.gtin || !b.gtin || a.gtin === b.gtin;

/** An unknown brand on either side is not a conflict; two different known brands are. */
export const compatibleBrand: Specification = (a, b) =>
  !a.normalizedBrand || !b.normalizedBrand || a.normalizedBrand === b.normalizedBrand;

/** 110V vs 220V, 128GB vs 256GB, size M vs G: variants are never the same product. */
export const sameVariant: Specification = (a, b) =>
  variantTokens(a.normalizedTitle).join(' ') === variantTokens(b.normalizedTitle).join(' ');

/** Prices within a factor of 2 (unknown prices do not count against a match). */
export const plausiblePrice: Specification = (a, b) => {
  if (a.priceCents == null || b.priceCents == null || a.priceCents === 0 || b.priceCents === 0)
    return true;
  const ratio = a.priceCents / b.priceCents;
  return ratio >= 0.5 && ratio <= 2;
};

export const sameGtin: Specification = (a, b) => a.gtin !== null && a.gtin === b.gtin;

export const sameBrandAndMpn: Specification = allOf(
  (a, b) =>
    a.normalizedBrand !== null &&
    a.mpn !== null &&
    a.normalizedBrand === b.normalizedBrand &&
    a.mpn === b.mpn,
  noConflictingGtin,
  sameVariant,
);

/** Minimum pg_trgm similarity for a suggestion. Tuned on test cases; logged with each match. */
export const TITLE_SIMILARITY_THRESHOLD = 0.55;

export const titleSuggestionAllowed: Specification = allOf(
  noConflictingGtin,
  compatibleBrand,
  sameVariant,
  plausiblePrice,
);
