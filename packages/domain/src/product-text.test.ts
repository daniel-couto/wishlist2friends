import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import {
  foldText,
  normalizeBrand,
  normalizeMpn,
  normalizeTitle,
  variantTokens,
} from './product-text.js';

describe('normalizeTitle', () => {
  it.each([
    [
      'Fritadeira Elétrica Air Fryer 4L Mondial 110V - Frete Grátis!',
      'fritadeira eletrica air fryer 4l mondial 110v',
    ],
    ['Smartphone Galaxy A55 128 GB Azul', 'smartphone galaxy a55 128gb azul'],
    ['Liquidificador 127 V 1,5 L', 'liquidificador 110v 1.5l'],
    ['TV 55 polegadas 4K', 'tv 55pol 4k'],
    ['  LIVRO   O Hobbit — Edição Especial (Original) ', 'livro o hobbit edicao especial'],
  ])('%s', (input, expected) => {
    expect(normalizeTitle(input)).toBe(expected);
  });

  it('is idempotent', () => {
    fc.assert(
      fc.property(fc.string({ maxLength: 120 }), (s) => {
        const once = normalizeTitle(s);
        expect(normalizeTitle(once)).toBe(once);
      }),
    );
  });

  it('never keeps uppercase letters, accents or double spaces', () => {
    fc.assert(
      fc.property(fc.string({ maxLength: 120 }), (s) => {
        const n = normalizeTitle(s);
        expect(n).toBe(n.toLowerCase());
        expect(n.normalize('NFD')).toBe(n);
        expect(n).not.toMatch(/\s{2}|^\s|\s$/);
      }),
    );
  });
});

describe('normalizeBrand / normalizeMpn', () => {
  it('drops legal suffixes and accents', () => {
    expect(normalizeBrand('Mondial Eletrodomésticos LTDA')).toBe('mondial eletrodomesticos');
    expect(normalizeBrand('Samsung do Brasil')).toBe('samsung');
  });

  it('keeps only letters and digits in MPNs', () => {
    expect(normalizeMpn('sm-a556e/ds')).toBe('SMA556EDS');
  });

  it('foldText is idempotent', () => {
    fc.assert(
      fc.property(fc.string(), (s) => {
        expect(foldText(foldText(s))).toBe(foldText(s));
      }),
    );
  });
});

describe('variantTokens', () => {
  it('tells voltage, capacity and size variants apart', () => {
    expect(variantTokens(normalizeTitle('Air Fryer 4L 110V'))).toEqual(['110v', '4l']);
    expect(variantTokens(normalizeTitle('Air Fryer 4L 220V'))).toEqual(['220v', '4l']);
    expect(variantTokens(normalizeTitle('Camiseta Básica Preta GG'))).toEqual(['gg']);
  });
});
