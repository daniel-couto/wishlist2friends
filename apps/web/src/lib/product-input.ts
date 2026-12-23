const HTTP_LINK = /https?:\/\/\S+/i;
/** "loja.com.br/p/1", as some browsers copy it: a domain ending in letters, then "www." or a path. */
const BARE_LINK =
  /^(?:www\.[a-z0-9-]+(?:\.[a-z0-9-]+)*\.[a-z]{2,}\S*|[a-z0-9-]+(?:\.[a-z0-9-]+)*\.[a-z]{2,}\/\S*)$/i;

/**
 * The "add an item" field takes a product name or a store link. Returns the link, also when it
 * comes inside the text that store apps share, or null when the text is a product name.
 */
export function linkIn(text: string): string | null {
  const http = HTTP_LINK.exec(text);
  if (http) return http[0];
  const bare = text.trim();
  return BARE_LINK.test(bare) ? `https://${bare}` : null;
}
