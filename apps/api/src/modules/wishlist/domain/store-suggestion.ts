/**
 * "Outras lojas" (ADR-0038): links that the owner's friends, or the owner, suggest as other places
 * to buy an item. A suggestion is a URL and an optional price typed by a person. Nothing is fetched
 * from it: no scraping, no automatic price.
 */
export interface StoreSuggestion {
  id: string;
  itemId: string;
  wishlistId: string;
  suggestedBy: string;
  url: string;
  /** Host name shown in bold next to the link (punycode for internationalized names). */
  host: string;
  priceCents: number | null;
  createdAt: Date;
}

/** Suggestions an item may hold, so a list does not turn into a link farm. */
export const MAX_SUGGESTIONS_PER_ITEM = 10;
/** Suggestions one person may keep on one item. */
export const MAX_SUGGESTIONS_PER_PERSON_PER_ITEM = 3;
/** New suggestions one person may send per day (all lists). */
export const MAX_SUGGESTIONS_PER_PERSON_PER_DAY = 20;

export type SuggestedUrlRefusal = 'invalid_store_link';

const IPV4 = /^\d{1,3}(\.\d{1,3}){3}$/;

/**
 * Accepts only plain web addresses to a named host. Refuses what is common in phishing links and
 * never needed for a shop: user and password in the URL (`loja.com@golpe.xyz`), IP addresses,
 * host names without a dot. The host comes from the WHATWG parser, so look-alike Unicode names
 * show as `xn--...` instead of passing for a known store.
 */
export function parseSuggestedUrl(
  raw: string,
): { ok: true; url: string; host: string } | { ok: false; reason: SuggestedUrlRefusal } {
  const text = raw.trim();
  if (text.length === 0 || text.length > 2048) return { ok: false, reason: 'invalid_store_link' };
  let parsed: URL;
  try {
    parsed = new URL(text);
  } catch {
    return { ok: false, reason: 'invalid_store_link' };
  }
  const hostname = parsed.hostname.replace(/\.$/, '');
  if (
    (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') ||
    parsed.username !== '' ||
    parsed.password !== '' ||
    hostname.startsWith('[') ||
    IPV4.test(hostname) ||
    !hostname.includes('.') ||
    hostname.length > 253
  ) {
    return { ok: false, reason: 'invalid_store_link' };
  }
  return { ok: true, url: parsed.toString(), host: hostname.replace(/^www\./, '') };
}

/** The person who suggested a link can take it back; the list owner can remove any of them. */
export function canRemoveSuggestion(
  suggestion: Pick<StoreSuggestion, 'suggestedBy'>,
  viewerId: string,
  ownerId: string,
): boolean {
  return suggestion.suggestedBy === viewerId || ownerId === viewerId;
}

export type SuggestionLimitRefusal = 'too_many_suggestions' | 'duplicate_suggestion';

/** Checks a new suggestion against those already on the item. */
export function suggestionLimitRefusal(
  existing: readonly Pick<StoreSuggestion, 'suggestedBy' | 'url'>[],
  suggestedBy: string,
  url: string,
): SuggestionLimitRefusal | null {
  if (existing.some((s) => s.url === url)) return 'duplicate_suggestion';
  if (existing.length >= MAX_SUGGESTIONS_PER_ITEM) return 'too_many_suggestions';
  const mine = existing.filter((s) => s.suggestedBy === suggestedBy).length;
  if (mine >= MAX_SUGGESTIONS_PER_PERSON_PER_ITEM) return 'too_many_suggestions';
  return null;
}
