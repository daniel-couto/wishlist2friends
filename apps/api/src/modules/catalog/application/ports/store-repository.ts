import type { StoreDomain } from '../../domain/store-domain.js';
import type { Store } from '../../domain/store.js';

/** Output port: the application layer only knows this interface, never the ORM. */
export interface StoreRepository {
  findByDomain(domain: StoreDomain): Promise<Store | null>;
  list(): Promise<Store[]>;
  /** Inserts; rejects with DuplicateStoreError if the domain already exists (race-safe via unique index). */
  insert(store: Store): Promise<void>;
}

export const STORE_REPOSITORY = Symbol('StoreRepository');

export class DuplicateStoreError extends Error {
  constructor(readonly domain: string) {
    super(`Store already registered: ${domain}`);
    this.name = 'DuplicateStoreError';
  }
}
