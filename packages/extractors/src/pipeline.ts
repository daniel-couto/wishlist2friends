import { htmlMetaExtractor, openGraphExtractor } from './open-graph.js';
import { jsonLdExtractor } from './json-ld.js';
import { parsePage } from './parse-html.js';
import type { ExtractedProduct, ProductExtractor } from './types.js';
import { normalizeProductUrl, storeDomainOf } from './url.js';

/** Default priority order (prompt §5.1): structured data first, then Open Graph, then bare HTML. */
export const DEFAULT_EXTRACTORS: readonly ProductExtractor[] = [
  jsonLdExtractor,
  openGraphExtractor,
  htmlMetaExtractor,
];

/** Field-wise merge: earlier results win; later ones only fill gaps. */
export function mergeExtractions(results: readonly ExtractedProduct[]): ExtractedProduct {
  const merged: Record<string, unknown> = {};
  for (const r of results) {
    for (const [k, v] of Object.entries(r)) {
      if (v !== undefined && merged[k] === undefined) merged[k] = v;
    }
  }
  return merged;
}

/**
 * A canonical/og:url is accepted only when it stays on the same store domain as the fetched page;
 * otherwise a page could claim to be another store's product.
 */
function sanitizeCanonical(result: ExtractedProduct, pageUrl: string): ExtractedProduct {
  const canonical = result.canonicalUrl?.value;
  const pageDomain = storeDomainOf(pageUrl);
  const normalized = canonical ? normalizeProductUrl(canonical) : null;
  if (normalized && storeDomainOf(normalized) === pageDomain) {
    return { ...result, canonicalUrl: { value: normalized, source: result.canonicalUrl!.source } };
  }
  const fallback = normalizeProductUrl(pageUrl);
  const { canonicalUrl: _drop, ...rest } = result;
  return fallback ? { ...rest, canonicalUrl: { value: fallback, source: 'html_meta' } } : rest;
}

/** Pure entry point: HTML in, product facts out. */
export function extractProduct(
  html: string,
  pageUrl: string,
  extractors: readonly ProductExtractor[] = DEFAULT_EXTRACTORS,
): ExtractedProduct {
  const page = parsePage(html, pageUrl);
  const merged = mergeExtractions(extractors.map((e) => e.extract(page)));
  // A price without currency is ambiguous; default only for .br stores [Provável: they price in BRL].
  if (merged.priceCents && !merged.currency && storeDomainOf(pageUrl)?.endsWith('.br')) {
    merged.currency = { value: 'BRL', source: merged.priceCents.source };
  }
  return sanitizeCanonical(merged, pageUrl);
}
