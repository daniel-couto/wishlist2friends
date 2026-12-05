import { err, ok, type Result } from '@w2f/domain';
import {
  extractProduct,
  normalizeProductUrl,
  storeDomainOf,
  type ExtractedProduct,
} from '@w2f/extractors';
import type { Clock } from '../../../shared/kernel/clock.js';
import { parseStoreDomain } from '../domain/store-domain.js';
import type { PageFetchError, ProductPageFetcher } from './ports/product-page-fetcher.js';
import type { StoreRepository } from './ports/store-repository.js';

export interface ProductPreview {
  readonly url: string;
  readonly storeDomain: string;
  readonly product: ExtractedProduct;
  readonly extractedAt: Date;
}

export type ExtractProductError =
  | { readonly kind: 'invalid_url' }
  | { readonly kind: 'collection_disabled'; readonly storeDomain: string }
  | PageFetchError;

/**
 * "Paste a link" flow, step 1: normalize the URL, fetch the page (if the store allows it) and
 * read product facts. Nothing is persisted here; the user reviews and edits before saving.
 */
export class ExtractProductFromUrl {
  constructor(
    private readonly fetcher: ProductPageFetcher,
    private readonly stores: StoreRepository,
    private readonly clock: Clock,
  ) {}

  async execute(rawUrl: string): Promise<Result<ProductPreview, ExtractProductError>> {
    const url = normalizeProductUrl(rawUrl);
    const domain = url ? parseStoreDomain(url) : null;
    if (!url || !domain?.ok) return err({ kind: 'invalid_url' });

    const store = await this.stores.findByDomain(domain.value);
    if (store && !store.allowsCollection)
      return err({ kind: 'collection_disabled', storeDomain: domain.value });

    const page = await this.fetcher.fetch(url);
    if (!page.ok) return page;

    // Short links (e.g. amzn.to) end on the real store: re-check that store's policy.
    const finalDomain = parseStoreDomain(page.value.finalUrl);
    if (finalDomain.ok && finalDomain.value !== domain.value) {
      const finalStore = await this.stores.findByDomain(finalDomain.value);
      if (finalStore && !finalStore.allowsCollection) {
        return err({ kind: 'collection_disabled', storeDomain: finalDomain.value });
      }
    }

    const product = extractProduct(page.value.html, page.value.finalUrl);
    const canonical =
      product.canonicalUrl?.value ?? normalizeProductUrl(page.value.finalUrl) ?? url;
    return ok({
      url: canonical,
      storeDomain: storeDomainOf(canonical) ?? domain.value,
      product,
      extractedAt: this.clock.now(),
    });
  }
}
