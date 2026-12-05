export type Availability = 'in_stock' | 'out_of_stock' | 'preorder' | 'unknown';

/** Where a field came from, shown to users and used to decide trust. */
export type ExtractionSource = 'store_api' | 'json_ld' | 'open_graph' | 'html_meta';

export interface ExtractedField<T> {
  readonly value: T;
  readonly source: ExtractionSource;
}

/** Everything a page told us about a product. Every field is optional: pages are messy. */
export interface ExtractedProduct {
  title?: ExtractedField<string>;
  description?: ExtractedField<string>;
  imageUrl?: ExtractedField<string>;
  brand?: ExtractedField<string>;
  /** Integer minor units (cents). */
  priceCents?: ExtractedField<number>;
  currency?: ExtractedField<string>;
  availability?: ExtractedField<Availability>;
  gtin?: ExtractedField<string>;
  mpn?: ExtractedField<string>;
  sku?: ExtractedField<string>;
  canonicalUrl?: ExtractedField<string>;
}

/** Raw facts collected from one HTML document in a single parse. */
export interface ParsedPage {
  readonly pageUrl: string;
  readonly title: string | undefined;
  /** meta[property|name] -> content, keys lower-cased; first occurrence wins. */
  readonly meta: ReadonlyMap<string, string>;
  readonly jsonLd: readonly unknown[];
  readonly canonicalHref: string | undefined;
}

/**
 * Strategy: one way of reading a product from a page.
 * Extractors are tried in priority order and results merged field by field (Chain of Responsibility):
 * the first extractor that provides a field wins it.
 */
export interface ProductExtractor {
  readonly name: ExtractionSource;
  extract(page: ParsedPage): ExtractedProduct;
}
