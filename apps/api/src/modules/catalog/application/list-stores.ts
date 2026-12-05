import type { Store } from '../domain/store.js';
import type { StoreRepository } from './ports/store-repository.js';

/** Read use case (CQRS-light: queries stay separate from commands). */
export class ListStores {
  constructor(private readonly stores: StoreRepository) {}

  execute(): Promise<Store[]> {
    return this.stores.list();
  }
}
