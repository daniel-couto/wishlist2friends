/** Time and id generation are ports so use cases are deterministic in tests. */
export interface Clock {
  now(): Date;
}
export interface IdGenerator {
  next(): string;
}
export const CLOCK = Symbol('Clock');
export const ID_GENERATOR = Symbol('IdGenerator');

/** Unguessable tokens for share links (128 bits of randomness). */
export interface TokenGenerator {
  next(): string;
}
export const TOKEN_GENERATOR = Symbol('TokenGenerator');
