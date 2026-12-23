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

  it('replaces typed text with what the store page says when it becomes listed', () => {
    const p = Product.create(
      'p1',
      {
        title: 'Presente da minha mãe',
        brand: 'da mamãe',
        gtin: '7891234567895',
        mpn: null,
        imageUrl: 'https://i/pessoal.jpg',
      },
      now,
    );
    expect(p.isListed).toBe(false);
    const page = {
      title: 'Cafeteira Oster 110 V',
      brand: null,
      gtin: null,
      mpn: null,
      imageUrl: null,
    };
    p.list(page, now);
    expect(p.isListed).toBe(true);
    expect(p.snapshot()).toMatchObject({
      title: 'Cafeteira Oster 110 V',
      normalizedTitle: 'cafeteira oster 110v',
      brand: null,
      normalizedBrand: null,
      imageUrl: null,
      gtin: '07891234567895',
    });
    // The first reading stays: another store's title does not rename the product.
    p.list({ ...page, title: 'Outro nome' }, now);
    expect(p.snapshot().title).toBe('Cafeteira Oster 110 V');
  });

  it('never takes typed brand or photo once listed, only identifiers', () => {
    const facts = { title: 'Cafeteira', brand: null, gtin: null, mpn: null, imageUrl: null };
    const p = Product.create('p1', facts, now);
    p.list(facts, now);
    const typed = { ...facts, brand: 'da mamãe', mpn: 'X1', imageUrl: 'https://i/pessoal.jpg' };
    p.enrich(typed, now);
    expect(p.snapshot()).toMatchObject({ brand: null, imageUrl: null, mpn: 'X1' });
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
