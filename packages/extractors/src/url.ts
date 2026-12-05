/**
 * Product URL normalization: removes tracking parameters and noise so the same product page
 * shared from different places maps to one canonical URL.
 *
 * [Provável] The tracking-parameter list covers the common ad/analytics/affiliate tags seen on
 * Brazilian retail links. Unknown parameters are kept: some stores encode the product or the
 * variant in the query string, and dropping them would point to a different product.
 */
const TRACKING_PARAMS = new Set([
  'gclid',
  'gbraid',
  'wbraid',
  'dclid',
  'fbclid',
  'msclkid',
  'yclid',
  'ttclid',
  'twclid',
  'li_fat_id',
  'igshid',
  'igsh',
  'mc_cid',
  'mc_eid',
  '_ga',
  '_gl',
  'srsltid',
  'spm',
  'scm',
  '_branch_match_id',
  'ref',
  'ref_',
  'referrer',
  'tag',
  'linkcode',
  'linkid',
  'ascsubtag',
  'psc',
  'smid',
  'th',
  'pf_rd_p',
  'pf_rd_r',
  'pd_rd_r',
  'pd_rd_w',
  'pd_rd_wg',
  'content-id',
  'crid',
  'sprefix',
  'qid',
  'sr',
  'dib',
  'dib_tag',
  'matt_tool',
  'matt_word',
  'matt_source',
  'matt_campaign',
  'forceinapp',
  'tracking_id',
  'sck',
  'cmpid',
  'cm_mmc',
  'af_id',
  'partner_id',
  'awc',
  'irclickid',
  'clickid',
]);

const TRACKING_PREFIXES = [
  'utm_',
  'pk_',
  'mtm_',
  'hsa_',
  'trk_',
  'aff_',
  'c_id',
  'pf_rd_',
  'pd_rd_',
];

export type UrlError = { readonly kind: 'invalid_url'; readonly value: string };

export function isTrackingParam(name: string): boolean {
  const lower = name.toLowerCase();
  return TRACKING_PARAMS.has(lower) || TRACKING_PREFIXES.some((p) => lower.startsWith(p));
}

/**
 * Returns the canonical form of an http(s) URL, or null if it is not one.
 * - lower-cases scheme and host, keeps the host otherwise unchanged
 * - drops default ports, fragment, tracking params, empty params
 * - sorts remaining params for stable comparison
 * - removes a trailing slash from non-root paths
 */
export function normalizeProductUrl(raw: string): string | null {
  let url: URL;
  try {
    url = new URL(raw.trim());
  } catch {
    return null;
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') return null;
  if (url.username || url.password) return null; // credentials in URLs are never legitimate here

  url.hash = '';
  const kept = [...url.searchParams.entries()]
    .filter(([k, v]) => !isTrackingParam(k) && v !== '')
    .sort(([a, av], [b, bv]) => (a === b ? av.localeCompare(bv) : a.localeCompare(b)));
  url.search = '';
  for (const [k, v] of kept) url.searchParams.append(k, v);

  if (url.pathname.length > 1 && url.pathname.endsWith('/')) {
    url.pathname = url.pathname.replace(/\/+$/, '');
  }
  return url.toString();
}

/** Host without a leading "www.", lower case. */
export function storeDomainOf(url: string): string | null {
  try {
    return new URL(url).hostname.toLowerCase().replace(/^www\./, '');
  } catch {
    return null;
  }
}
