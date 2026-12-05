import type { StoreDomain } from '../domain/store-domain.js';
import type { Store } from '../domain/store.js';
import {
  DuplicateStoreError,
  type StoreRepository,
} from '../application/ports/store-repository.js';

/** Test double with the same contract as the Drizzle adapter (see store-repository.contract.ts). */
export class InMemoryStoreRepository implements StoreRepository {
  private readonly byDomain = new Map<string, Store>();

  findByDomain(domain: StoreDomain): Promise<Store | null> {
    return Promise.resolve(this.byDomain.get(domain) ?? null);
  }

  list(): Promise<Store[]> {
    return Promise.resolve(
      [...this.byDomain.values()].sort((a, b) => a.domain.localeCompare(b.domain)),
    );
  }

  insert(store: Store): Promise<void> {
    if (this.byDomain.has(store.domain))
      return Promise.reject(new DuplicateStoreError(store.domain));
    this.byDomain.set(store.domain, store);
    return Promise.resolve();
  }
}
