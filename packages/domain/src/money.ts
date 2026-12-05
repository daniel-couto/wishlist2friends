import { err, ok, type Result } from './result.js';

/** ISO 4217 alphabetic code, e.g. "BRL". */
export type CurrencyCode = string & { readonly __brand: 'CurrencyCode' };

export type MoneyError =
  | { readonly kind: 'invalid_currency'; readonly value: string }
  | { readonly kind: 'invalid_amount'; readonly value: number }
  | { readonly kind: 'currency_mismatch'; readonly left: string; readonly right: string };

const CURRENCY_PATTERN = /^[A-Z]{3}$/;

export function parseCurrency(value: string): Result<CurrencyCode, MoneyError> {
  const upper = value.trim().toUpperCase();
  return CURRENCY_PATTERN.test(upper)
    ? ok(upper as CurrencyCode)
    : err({ kind: 'invalid_currency', value });
}

/**
 * Monetary amount stored as integer minor units (cents) plus currency.
 * Never use floating point for money: 0.1 + 0.2 !== 0.3.
 *
 * Assumption [Provável]: every currency we handle has 2 minor digits (BRL, USD, EUR).
 * Currencies with 0 or 3 minor digits (JPY, KWD) would need a minor-unit table.
 */
export class Money {
  private constructor(
    readonly amountInCents: number,
    readonly currency: CurrencyCode,
  ) {}

  static of(amountInCents: number, currency: string): Result<Money, MoneyError> {
    if (!Number.isSafeInteger(amountInCents)) {
      return err({ kind: 'invalid_amount', value: amountInCents });
    }
    const parsed = parseCurrency(currency);
    if (!parsed.ok) return parsed;
    return ok(new Money(amountInCents, parsed.value));
  }

  /**
   * Parses a decimal string such as "1.299,90", "1299.90" or "1299" into cents.
   * Returns null when the text is ambiguous or not a number.
   */
  static parseDecimal(text: string, currency: string): Result<Money, MoneyError> | null {
    const cents = decimalTextToCents(text);
    if (cents === null) return null;
    return Money.of(cents, currency);
  }

  add(other: Money): Result<Money, MoneyError> {
    if (other.currency !== this.currency) {
      return err({ kind: 'currency_mismatch', left: this.currency, right: other.currency });
    }
    return Money.of(this.amountInCents + other.amountInCents, this.currency);
  }

  compare(other: Money): Result<-1 | 0 | 1, MoneyError> {
    if (other.currency !== this.currency) {
      return err({ kind: 'currency_mismatch', left: this.currency, right: other.currency });
    }
    const diff = this.amountInCents - other.amountInCents;
    return ok(diff === 0 ? 0 : diff < 0 ? -1 : 1);
  }

  equals(other: Money): boolean {
    return this.currency === other.currency && this.amountInCents === other.amountInCents;
  }

  /** Decimal representation with a dot separator, e.g. "1299.90". Formatting for humans is a UI concern. */
  toDecimalString(): string {
    const sign = this.amountInCents < 0 ? '-' : '';
    const abs = Math.abs(this.amountInCents);
    const units = Math.trunc(abs / 100);
    const cents = String(abs % 100).padStart(2, '0');
    return `${sign}${units}.${cents}`;
  }
}

/**
 * Accepts "1299", "1299.9", "1299.90", "1,299.90", "1.299,90", "1299,90".
 * The last separator followed by 1-2 digits is the decimal separator; others are grouping.
 */
export function decimalTextToCents(text: string): number | null {
  const cleaned = text.trim().replace(/\s/g, '');
  if (!/^-?[\d.,]+$/.test(cleaned) || !/\d/.test(cleaned)) return null;
  const negative = cleaned.startsWith('-');
  const body = negative ? cleaned.slice(1) : cleaned;

  const match = /^(.*?)(?:[.,](\d{1,2}))?$/.exec(body);
  if (!match) return null;
  const integerPart = match[1] ?? '';
  const fraction = match[2] ?? '';
  // Grouping separators must split the integer part into groups of exactly 3 digits.
  if (/[.,]/.test(integerPart) && !/^\d{1,3}([.,]\d{3})+$/.test(integerPart)) return null;
  const digits = integerPart.replace(/[.,]/g, '');
  if (digits === '' || !/^\d+$/.test(digits)) return null;

  const cents = Number(digits) * 100 + Number(fraction.padEnd(2, '0') || '0');
  if (!Number.isSafeInteger(cents)) return null;
  return negative ? -cents : cents;
}
