import { decimalTextToCents, parseGtin } from '@w2f/domain';
import { absoluteHttpUrl, cleanText } from './text.js';
import type { Availability, ExtractedProduct, ParsedPage, ProductExtractor } from './types.js';

type Node = Record<string, unknown>;

const isNode = (v: unknown): v is Node => typeof v === 'object' && v !== null && !Array.isArray(v);

const typesOf = (node: Node): string[] => {
  const t = node['@type'];
  const list = Array.isArray(t) ? t : [t];
  return list
    .filter((x): x is string => typeof x === 'string')
    .map((x) => x.replace(/^.*[/#]/, ''));
};

/** Flattens arrays and @graph containers into a list of nodes (depth-limited). */
function collectNodes(value: unknown, out: Node[] = [], depth = 0): Node[] {
  if (depth > 6) return out;
  if (Array.isArray(value)) {
    for (const v of value) collectNodes(v, out, depth + 1);
  } else if (isNode(value)) {
    out.push(value);
    if (value['@graph']) collectNodes(value['@graph'], out, depth + 1);
  }
  return out;
}

const first = (v: unknown): unknown => (Array.isArray(v) ? v[0] : v);

function textOf(v: unknown): string | undefined {
  const value = first(v);
  if (isNode(value)) return cleanText(value.name ?? value['@value']);
  return cleanText(value);
}

function imageOf(v: unknown, base: string): string | undefined {
  const value = first(v);
  if (isNode(value)) return absoluteHttpUrl(value.url ?? value.contentUrl, base);
  return absoluteHttpUrl(value, base);
}

const AVAILABILITY: Record<string, Availability> = {
  instock: 'in_stock',
  instoreonly: 'in_stock',
  onlineonly: 'in_stock',
  limitedavailability: 'in_stock',
  outofstock: 'out_of_stock',
  soldout: 'out_of_stock',
  discontinued: 'out_of_stock',
  preorder: 'preorder',
  presale: 'preorder',
  backorder: 'preorder',
};

export function availabilityOf(v: unknown): Availability | undefined {
  const value = first(v);
  if (typeof value !== 'string') return undefined;
  const key = value.replace(/^.*[/#]/, '').toLowerCase();
  return AVAILABILITY[key] ?? 'unknown';
}

function priceCentsOf(v: unknown): number | undefined {
  if (typeof v === 'number' && Number.isFinite(v) && v >= 0) return Math.round(v * 100);
  if (typeof v === 'string') {
    const cents = decimalTextToCents(v);
    return cents !== null && cents >= 0 ? cents : undefined;
  }
  return undefined;
}

/** Picks the most useful offer: the first one with a price (AggregateOffer -> lowPrice). */
function offerOf(offers: unknown): Node | undefined {
  const nodes = collectNodes(offers);
  return nodes.find((o) => o.price !== undefined || o.lowPrice !== undefined) ?? nodes[0];
}

function gtinOf(product: Node, offer: Node | undefined): string | undefined {
  for (const source of [product, offer]) {
    if (!source) continue;
    for (const key of ['gtin14', 'gtin13', 'gtin12', 'gtin8', 'gtin', 'isbn']) {
      const raw = first(source[key]);
      if (typeof raw === 'string' || typeof raw === 'number') {
        const parsed = parseGtin(String(raw).replace(/^.*[/:]/, '')); // accepts GS1 Digital Link forms
        if (parsed.ok) return parsed.value;
      }
    }
  }
  return undefined;
}

/** schema.org Product / Offer published as JSON-LD. The most reliable source after store APIs. */
export const jsonLdExtractor: ProductExtractor = {
  name: 'json_ld',
  extract(page: ParsedPage): ExtractedProduct {
    const nodes = page.jsonLd.flatMap((block) => collectNodes(block));
    let product = nodes.find((n) => typesOf(n).includes('Product'));
    if (!product) {
      // ProductGroup (variants): use the first variant, falling back to the group.
      const group = nodes.find((n) => typesOf(n).includes('ProductGroup'));
      const variant = group ? collectNodes(group.hasVariant)[0] : undefined;
      product = variant ? { ...group, ...variant } : group;
    }
    if (!product) return {};

    const src = 'json_ld' as const;
    const offer = offerOf(product.offers);
    const result: ExtractedProduct = {};
    const set = <K extends keyof ExtractedProduct>(key: K, value: unknown) => {
      if (value !== undefined) (result as Record<string, unknown>)[key] = { value, source: src };
    };

    set('title', textOf(product.name));
    set('description', cleanText(first(product.description), 1000));
    set('imageUrl', imageOf(product.image, page.pageUrl));
    set('brand', textOf(product.brand ?? product.manufacturer));
    set('mpn', cleanText(first(product.mpn), 100));
    set('sku', cleanText(first(product.sku), 100));
    set('gtin', gtinOf(product, offer));
    if (offer) {
      set('priceCents', priceCentsOf(first(offer.price ?? offer.lowPrice)));
      const currency = cleanText(first(offer.priceCurrency), 3)?.toUpperCase();
      set('currency', currency && /^[A-Z]{3}$/.test(currency) ? currency : undefined);
      set('availability', availabilityOf(offer.availability));
      set('canonicalUrl', absoluteHttpUrl(first(offer.url), page.pageUrl));
    }
    if (!result.canonicalUrl)
      set('canonicalUrl', absoluteHttpUrl(first(product.url), page.pageUrl));
    return result;
  },
};
