/**
 * Text normalization for product matching (prompt §6). Pure and deterministic so the same title
 * always yields the same key; idempotence is covered by property tests.
 */

/** Marketing phrases that say nothing about the product itself. Matched on normalized text. */
const NOISE_PHRASES = [
  'frete gratis',
  'envio imediato',
  'pronta entrega',
  'promocao',
  'oferta',
  'lancamento',
  'original',
  'novo',
  'nova',
  'lacrado',
  'com nota fiscal',
  'nf',
];

const NOISE = new RegExp(
  `\\b(?:${NOISE_PHRASES.map((p) => p.replace(/ /g, '\\s+')).join('|')})\\b`,
  'g',
);

/** Lowercase, no accents, only letters/digits separated by single spaces. */
export function foldText(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/\p{M}+/gu, '')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim()
    .replace(/\s+/g, ' ');
}

/** Units glued to their number: "128 GB" -> "128gb", "220 V" -> "220v", "1,5 L" -> "1.5l". */
function standardizeUnits(folded: string): string {
  return folded
    .replace(/\b(\d+) (\d+) (l|ml|kg|g|gb|tb|mb|w|v|mah|pol)\b/g, '$1.$2$3')
    .replace(/\b(\d+(?:\.\d+)?) (l|ml|kg|g|gb|tb|mb|w|v|mah|pol|polegadas)\b/g, '$1$2')
    .replace(/\b(\d+)polegadas\b/g, '$1pol')
    .replace(/\b127v\b/g, '110v')
    .replace(/\bbivolt(?:agem)?\b/g, 'bivolt');
}

export function normalizeTitle(title: string): string {
  const folded = standardizeUnits(foldText(title));
  return folded.replace(NOISE, ' ').replace(/\s+/g, ' ').trim();
}

const BRAND_SUFFIXES = /\b(?:ltda|s a|sa|inc|corp|co|brasil|do brasil|oficial)\b/g;

export function normalizeBrand(brand: string): string {
  return foldText(brand).replace(BRAND_SUFFIXES, ' ').replace(/\s+/g, ' ').trim();
}

export function normalizeMpn(mpn: string): string {
  return mpn.toUpperCase().replace(/[^A-Z0-9]/g, '');
}

/**
 * Tokens that tell variants apart (voltage, capacity, size, volume). Two titles with different
 * variant tokens are different products even when the rest is identical.
 */
export function variantTokens(normalizedTitle: string): string[] {
  const tokens = normalizedTitle.match(
    /\b(?:\d+(?:\.\d+)?(?:l|ml|kg|g|gb|tb|mb|w|v|mah|pol)|bivolt|p|m|g|gg|xg|pp)\b/g,
  );
  return [...new Set(tokens ?? [])].sort();
}
