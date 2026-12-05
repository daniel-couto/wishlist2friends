import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { Money, decimalTextToCents } from './money.js';

const brl = (cents: number): Money => {
  const r = Money.of(cents, 'BRL');
  if (!r.ok) throw new Error('fixture');
  return r.value;
};

describe('Money', () => {
  it('rejects non-integer amounts', () => {
    expect(Money.of(10.5, 'BRL').ok).toBe(false);
  });

  it('rejects invalid currency codes', () => {
    expect(Money.of(100, 'REAL').ok).toBe(false);
  });

  it('normalizes currency to upper case', () => {
    const r = Money.of(100, 'brl');
    expect(r.ok && r.value.currency).toBe('BRL');
  });

  it('refuses to add different currencies', () => {
    const usd = Money.of(100, 'USD');
    if (!usd.ok) throw new Error('fixture');
    const r = brl(100).add(usd.value);
    expect(r.ok).toBe(false);
  });

  it('addition is commutative (property)', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: -1e9, max: 1e9 }),
        fc.integer({ min: -1e9, max: 1e9 }),
        (a, b) => {
          const ab = brl(a).add(brl(b));
          const ba = brl(b).add(brl(a));
          return ab.ok && ba.ok && ab.value.equals(ba.value);
        },
      ),
    );
  });

  it('decimal string round-trips through the parser (property)', () => {
    fc.assert(
      fc.property(fc.integer({ min: 0, max: 1e12 }), (cents) => {
        return decimalTextToCents(brl(cents).toDecimalString()) === cents;
      }),
    );
  });
});

describe('decimalTextToCents', () => {
  it.each([
    ['1299', 129900],
    ['1299.9', 129990],
    ['1299,90', 129990],
    ['1.299,90', 129990],
    ['1,299.90', 129990],
    ['1.299', 129900],
    ['0,99', 99],
    ['-5,00', -500],
  ])('parses %s', (text, cents) => {
    expect(decimalTextToCents(text)).toBe(cents);
  });

  it.each(['', 'abc', '1.2.3,4,5', '12,34,56', '.', 'R$ 10'])('rejects %s', (text) => {
    expect(decimalTextToCents(text)).toBeNull();
  });
});
