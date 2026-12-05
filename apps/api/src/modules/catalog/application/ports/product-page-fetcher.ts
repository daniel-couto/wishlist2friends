import type { Result } from '@w2f/domain';

export type PageFetchError =
  | { readonly kind: 'blocked_destination' }
  | { readonly kind: 'robots_disallowed' }
  | { readonly kind: 'rate_limited' }
  | { readonly kind: 'unreachable'; readonly detail: string }
  | { readonly kind: 'not_a_page' };

export interface FetchedPage {
  /** URL after redirects (short links resolved). */
  readonly finalUrl: string;
  readonly html: string;
}

/** Output port: fetch a product page politely and safely. */
export interface ProductPageFetcher {
  fetch(url: string): Promise<Result<FetchedPage, PageFetchError>>;
}

export const PRODUCT_PAGE_FETCHER = Symbol('ProductPageFetcher');
