import { decimalTextToCents } from '@w2f/domain';
import { availabilityOf } from './json-ld.js';
import { absoluteHttpUrl, cleanText } from './text.js';
import type { ExtractedProduct, ParsedPage, ProductExtractor } from './types.js';

const pick = (meta: ReadonlyMap<string, string>, ...keys: string[]): string | undefined => {
  for (const k of keys) {
    const v = meta.get(k);
    if (v?.trim()) return v;
  }
  return undefined;
};

/** Open Graph / product:* / Twitter Card meta tags. Broad coverage, less precise. */
export const openGraphExtractor: ProductExtractor = {
  name: 'open_graph',
  extract({ meta, pageUrl }: ParsedPage): ExtractedProduct {
    const src = 'open_graph' as const;
    const result: ExtractedProduct = {};
    const title = cleanText(pick(meta, 'og:title', 'twitter:title'));
    if (title) result.title = { value: title, source: src };
    const description = cleanText(pick(meta, 'og:description', 'twitter:description'), 1000);
    if (description) result.description = { value: description, source: src };
    const image = absoluteHttpUrl(
      pick(meta, 'og:image:secure_url', 'og:image', 'og:image:url', 'twitter:image'),
      pageUrl,
    );
    if (image) result.imageUrl = { value: image, source: src };
    const brand = cleanText(pick(meta, 'product:brand', 'og:brand'));
    if (brand) result.brand = { value: brand, source: src };
    const priceText = pick(
      meta,
      'product:price:amount',
      'og:price:amount',
      'product:sale_price:amount',
    );
    const cents = priceText ? decimalTextToCents(priceText) : null;
    if (cents !== null && cents >= 0) result.priceCents = { value: cents, source: src };
    const currency = pick(meta, 'product:price:currency', 'og:price:currency')
      ?.trim()
      .toUpperCase();
    if (currency && /^[A-Z]{3}$/.test(currency)) result.currency = { value: currency, source: src };
    const availability = pick(meta, 'product:availability', 'og:availability');
    if (availability) {
      const a = availabilityOf(availability.replace(/\s+/g, ''));
      if (a) result.availability = { value: a, source: src };
    }
    const url = absoluteHttpUrl(pick(meta, 'og:url'), pageUrl);
    if (url) result.canonicalUrl = { value: url, source: src };
    return result;
  },
};

/** Last resort: <title> and <link rel=canonical>. */
export const htmlMetaExtractor: ProductExtractor = {
  name: 'html_meta',
  extract({ title, canonicalHref, meta, pageUrl }: ParsedPage): ExtractedProduct {
    const result: ExtractedProduct = {};
    const t = cleanText(title);
    if (t) result.title = { value: t, source: 'html_meta' };
    const d = cleanText(meta.get('description'), 1000);
    if (d) result.description = { value: d, source: 'html_meta' };
    const c = absoluteHttpUrl(canonicalHref, pageUrl);
    if (c) result.canonicalUrl = { value: c, source: 'html_meta' };
    return result;
  },
};
