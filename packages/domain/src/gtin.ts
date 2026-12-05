import { err, ok, type Result } from './result.js';

/** A GTIN normalized to 14 digits (GTIN-8/12/13 are left-padded with zeros). */
export type Gtin14 = string & { readonly __brand: 'Gtin14' };

export type GtinError =
  | { readonly kind: 'invalid_format'; readonly value: string }
  | { readonly kind: 'invalid_check_digit'; readonly value: string };

const VALID_LENGTHS = new Set([8, 12, 13, 14]);

/**
 * GS1 check digit for the given digits (without the check digit).
 * From the right, weights alternate 3,1,3,1...
 * Source: GS1 General Specifications, "Check digit calculation".
 */
export function gtinCheckDigit(payload: string): number {
  let sum = 0;
  for (let i = 0; i < payload.length; i++) {
    const digit = Number(payload[payload.length - 1 - i]);
    sum += digit * (i % 2 === 0 ? 3 : 1);
  }
  return (10 - (sum % 10)) % 10;
}

/** Validates a GTIN-8/12/13/14 (EAN/UPC) and normalizes it to GTIN-14. */
export function parseGtin(raw: string): Result<Gtin14, GtinError> {
  const value = raw.replace(/[\s-]/g, '');
  if (!/^\d+$/.test(value) || !VALID_LENGTHS.has(value.length)) {
    return err({ kind: 'invalid_format', value: raw });
  }
  const payload = value.slice(0, -1);
  const check = Number(value.at(-1));
  if (gtinCheckDigit(payload) !== check) {
    return err({ kind: 'invalid_check_digit', value: raw });
  }
  return ok(value.padStart(14, '0') as Gtin14);
}
