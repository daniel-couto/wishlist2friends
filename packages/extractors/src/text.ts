import { decodeHTML } from 'entities';

/**
 * Text coming from third-party pages is untrusted. We store plain text only:
 * strip any markup, collapse whitespace, cap length. Rendering layers still escape on output.
 */
export function cleanText(value: unknown, maxLength = 300): string | undefined {
  if (typeof value !== 'string' && typeof value !== 'number') return undefined;
  // Entities first (JSON-LD often carries "&amp;"), then strip any tags they may reveal.
  const text = decodeHTML(String(value))
    .replace(/<[^>]*>/g, ' ')
    // eslint-disable-next-line no-control-regex -- removing control characters is the point
    .replace(/[\u0000-\u001f\u007f]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (!text) return undefined;
  return text.length > maxLength ? `${text.slice(0, maxLength - 1)}…` : text;
}

/** Resolves a possibly relative URL against the page and accepts only http(s). */
export function absoluteHttpUrl(value: unknown, base: string): string | undefined {
  if (typeof value !== 'string' || !value.trim()) return undefined;
  try {
    const url = new URL(value.trim(), base);
    return url.protocol === 'https:' || url.protocol === 'http:' ? url.toString() : undefined;
  } catch {
    return undefined;
  }
}
