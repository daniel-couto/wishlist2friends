import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { gtinCheckDigit, parseGtin } from './gtin.js';

describe('parseGtin', () => {
  it.each([
    // Example GTINs from GS1 documentation and common retail barcodes.
    ['4006381333931', '04006381333931'], // EAN-13
    ['96385074', '00000096385074'], // EAN-8
    ['036000291452', '00036000291452'], // UPC-A
    ['10012345000017', '10012345000017'], // GTIN-14
    ['789-1000-1002-02', '07891000100202'], // separators are ignored (synthetic, valid check digit)
  ])('accepts %s', (raw, expected) => {
    const r = parseGtin(raw);
    expect(r.ok && r.value).toBe(expected);
  });

  it.each(['4006381333932', '123', 'abcdefghijklm', '400638133393100'])('rejects %s', (raw) => {
    expect(parseGtin(raw).ok).toBe(false);
  });

  it('any payload plus its computed check digit is valid (property)', () => {
    fc.assert(
      fc.property(
        fc.constantFrom(7, 11, 12, 13),
        fc.array(fc.integer({ min: 0, max: 9 }), { minLength: 13, maxLength: 13 }),
        (len, digits) => {
          const payload = digits.slice(0, len).join('');
          return parseGtin(payload + String(gtinCheckDigit(payload))).ok;
        },
      ),
    );
  });

  it('changing a single digit invalidates the code (property)', () => {
    fc.assert(
      fc.property(
        fc.array(fc.integer({ min: 0, max: 9 }), { minLength: 12, maxLength: 12 }),
        fc.nat({ max: 11 }),
        fc.integer({ min: 1, max: 9 }),
        (digits, pos, delta) => {
          const payload = digits.join('');
          const code = payload + String(gtinCheckDigit(payload));
          const mutated = digits.slice();
          mutated[pos] = ((mutated[pos] ?? 0) + delta) % 10;
          const mutatedPayload = mutated.join('');
          return !parseGtin(mutatedPayload + code.at(-1)).ok;
        },
      ),
    );
  });
});
