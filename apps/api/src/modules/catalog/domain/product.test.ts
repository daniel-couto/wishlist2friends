import { describe, expect, it } from 'vitest';
import { Product } from './product.js';

const now = new Date('2026-12-05T12:00:00Z');

describe('Product', () => {
  it('derives matching keys on creation', () => {
    const p = Product.create(
      'p1',
      {
        title: 'Galaxy A55 128 GB',
        brand: 'Samsung',
        gtin: '7891234567895',
        mpn: 'SM-A556E',
        imageUrl: null,
      },
      now,
    );
    expect(p.snapshot()).toMatchObject({
      normalizedTitle: 'galaxy a55 128gb',
      normalizedBrand: 'samsung',
      gtin: '07891234567895',
      mpn: 'SMA556E',
    });
  });

  it('fills unknown identifiers but never replaces known ones', () => {
    const p = Product.create(
      'p1',
      { title: 'X', brand: null, gtin: null, mpn: 'A1', imageUrl: null },
      now,
    );
    p.enrich(
      { title: 'X', brand: 'Acme', gtin: '7891234567895', mpn: 'B2', imageUrl: 'https://i/x.jpg' },
      now,
    );
    expect(p.snapshot()).toMatchObject({
      mpn: 'A1',
      normalizedBrand: 'acme',
      gtin: '07891234567895',
      imageUrl: 'https://i/x.jpg',
    });
  });

  it('cannot be merged into itself', () => {
    const p = Product.create(
      'p1',
      { title: 'X', brand: null, gtin: null, mpn: null, imageUrl: null },
      now,
    );
    expect(() => p.mergeInto('p1', now)).toThrow();
  });
});
