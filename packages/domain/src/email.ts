import { err, ok, type Result } from './result.js';

export type Email = string & { readonly __brand: 'Email' };
export type EmailError = { readonly kind: 'invalid_email'; readonly value: string };

/**
 * Deliberately permissive syntax check (one "@", non-empty local part, dotted domain).
 * Real validation happens by sending a confirmation e-mail; strict regexes reject valid addresses.
 */
export function parseEmail(raw: string): Result<Email, EmailError> {
  const value = raw.trim().toLowerCase();
  const valid = value.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
  return valid ? ok(value as Email) : err({ kind: 'invalid_email', value: raw });
}
