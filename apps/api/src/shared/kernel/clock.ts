/** Time and id generation are ports so use cases are deterministic in tests. */
export interface Clock {
  now(): Date;
}
export interface IdGenerator {
  next(): string;
}
export const CLOCK = Symbol('Clock');
export const ID_GENERATOR = Symbol('IdGenerator');
