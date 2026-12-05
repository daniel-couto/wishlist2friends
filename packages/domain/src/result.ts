/**
 * Explicit success/failure value for business outcomes.
 *
 * Why: use cases return expected business failures (e.g. "invalid GTIN") as values,
 * so callers must handle them; exceptions stay reserved for bugs and infrastructure faults.
 */
export type Result<T, E> = Ok<T> | Err<E>;

export interface Ok<T> {
  readonly ok: true;
  readonly value: T;
}

export interface Err<E> {
  readonly ok: false;
  readonly error: E;
}

export const ok = <T>(value: T): Ok<T> => ({ ok: true, value });
export const err = <E>(error: E): Err<E> => ({ ok: false, error });
