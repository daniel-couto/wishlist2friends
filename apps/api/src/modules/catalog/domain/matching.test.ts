import { describe, expect, it } from 'vitest';
import { matchingKeys } from './product.js';
import {
  sameBrandAndMpn,
  sameGtin,
  titleSuggestionAllowed,
  type MatchSubject,
} from './matching.js';

const subject = (
  title: string,
  extra: Partial<{ brand: string; gtin: string; mpn: string; priceCents: number }> = {},
): MatchSubject => ({
  ...matchingKeys({
    title,
    brand: extra.brand ?? null,
    gtin: extra.gtin ?? null,
    mpn: extra.mpn ?? null,
  }),
  priceCents: extra.priceCents ?? null,
});

describe('catalog matching rules', () => {
  it('matches equal GTINs written in different formats (EAN-13 vs GTIN-14)', () => {
    expect(
      sameGtin(subject('a', { gtin: '7891234567895' }), subject('b', { gtin: '07891234567895' })),
    ).toBe(true);
  });

  it('ignores invalid GTINs instead of trusting them', () => {
    expect(
      matchingKeys({ title: 'x', brand: null, gtin: '7891234567890', mpn: null }).gtin,
    ).toBeNull();
  });

  it('matches brand + MPN regardless of punctuation and legal suffix', () => {
    const a = subject('Galaxy A55', { brand: 'Samsung', mpn: 'SM-A556E' });
    const b = subject('Smartphone Samsung Galaxy A55', {
      brand: 'Samsung do Brasil',
      mpn: 'sma556e',
    });
    expect(sameBrandAndMpn(a, b)).toBe(true);
  });

  it('never merges brand + MPN when GTINs disagree', () => {
    const a = subject('X', { brand: 'Acme', mpn: 'K1', gtin: '7891234567895' });
    const b = subject('X', { brand: 'Acme', mpn: 'K1', gtin: '96385074' });
    expect(sameBrandAndMpn(a, b)).toBe(false);
  });

  it.each([
    ['Air Fryer Mondial 4L 110V', 'Air Fryer Mondial 4L 220V'],
    ['iPhone 15 128GB Preto', 'iPhone 15 256GB Preto'],
    ['Camiseta Básica Algodão M', 'Camiseta Básica Algodão G'],
  ])('does not suggest variant %s for %s', (a, b) => {
    expect(titleSuggestionAllowed(subject(a), subject(b))).toBe(false);
  });

  it('suggests the same product from another store', () => {
    const a = subject('Fritadeira Air Fryer Mondial 4L 110V Frete Grátis', { priceCents: 39990 });
    const b = subject('Air Fryer Mondial 4L 110V', { brand: 'Mondial', priceCents: 35990 });
    expect(titleSuggestionAllowed(a, b)).toBe(true);
  });

  it('refuses suggestions across different brands or implausible prices', () => {
    expect(
      titleSuggestionAllowed(
        subject('Fone X', { brand: 'Sony' }),
        subject('Fone X', { brand: 'JBL' }),
      ),
    ).toBe(false);
    expect(
      titleSuggestionAllowed(
        subject('Fone X', { priceCents: 1000 }),
        subject('Fone X', { priceCents: 9000 }),
      ),
    ).toBe(false);
  });
});
