import { Parser } from 'htmlparser2';
import type { ParsedPage } from './types.js';

const MAX_JSON_LD_BLOCKS = 20;

/** Single streaming pass over the HTML collecting only what extractors need. */
export function parsePage(html: string, pageUrl: string): ParsedPage {
  const meta = new Map<string, string>();
  const jsonLdTexts: string[] = [];
  let title: string | undefined;
  let canonicalHref: string | undefined;

  let inTitle = false;
  let inJsonLd = false;
  let buffer = '';

  const parser = new Parser(
    {
      onopentag(name, attrs) {
        if (name === 'meta') {
          const key = (attrs.property ?? attrs.name ?? attrs.itemprop)?.toLowerCase();
          const content = attrs.content;
          if (key && content !== undefined && !meta.has(key)) meta.set(key, content);
        } else if (
          name === 'link' &&
          attrs.rel?.toLowerCase().split(/\s+/).includes('canonical') &&
          attrs.href
        ) {
          canonicalHref ??= attrs.href;
        } else if (name === 'title' && title === undefined) {
          inTitle = true;
          buffer = '';
        } else if (
          name === 'script' &&
          attrs.type?.toLowerCase().trim() === 'application/ld+json'
        ) {
          inJsonLd = true;
          buffer = '';
        }
      },
      ontext(text) {
        if (inTitle || inJsonLd) buffer += text;
      },
      onclosetag(name) {
        if (name === 'title' && inTitle) {
          title = buffer;
          inTitle = false;
        } else if (name === 'script' && inJsonLd) {
          if (jsonLdTexts.length < MAX_JSON_LD_BLOCKS) jsonLdTexts.push(buffer);
          inJsonLd = false;
        }
      },
    },
    { decodeEntities: true, lowerCaseTags: true, lowerCaseAttributeNames: true },
  );
  parser.write(html);
  parser.end();

  const jsonLd: unknown[] = [];
  for (const text of jsonLdTexts) {
    try {
      jsonLd.push(JSON.parse(text.trim()));
    } catch {
      // Malformed JSON-LD is common; ignore the block rather than the page.
    }
  }

  return { pageUrl, title, meta, jsonLd, canonicalHref };
}
