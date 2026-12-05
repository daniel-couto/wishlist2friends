import { err, ok, type Result } from '@w2f/domain';
import { parseStoreDomain } from '../domain/store-domain.js';
import { Store, type CollectionPolicy } from '../domain/store.js';
import type { Clock, IdGenerator } from '../../../shared/kernel/clock.js';
import { DuplicateStoreError, type StoreRepository } from './ports/store-repository.js';

export interface RegisterStoreCommand {
  domain: string;
  name: string;
  collectionPolicy: CollectionPolicy;
}

export type RegisterStoreError =
  | { readonly kind: 'invalid_store_domain'; readonly value: string }
  | { readonly kind: 'store_already_registered'; readonly domain: string };

/** Write use case. Framework-free: wired into Nest by CatalogModule. */
export class RegisterStore {
  constructor(
    private readonly stores: StoreRepository,
    private readonly clock: Clock,
    private readonly ids: IdGenerator,
  ) {}

  async execute(cmd: RegisterStoreCommand): Promise<Result<Store, RegisterStoreError>> {
    const domain = parseStoreDomain(cmd.domain);
    if (!domain.ok) return domain;

    if (await this.stores.findByDomain(domain.value)) {
      return err({ kind: 'store_already_registered', domain: domain.value });
    }

    const store = Store.register({
      id: this.ids.next(),
      domain: domain.value,
      name: cmd.name,
      collectionPolicy: cmd.collectionPolicy,
      now: this.clock.now(),
    });

    try {
      await this.stores.insert(store);
    } catch (e) {
      // Another request inserted the same domain between our check and insert.
      if (e instanceof DuplicateStoreError) {
        return err({ kind: 'store_already_registered', domain: domain.value });
      }
      throw e;
    }
    return ok(store);
  }
}
