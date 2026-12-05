import { beforeEach, describe, expect, it } from 'vitest';
import {
  DuplicateStoreError,
  type StoreRepository,
} from '../../src/modules/catalog/application/ports/store-repository.js';
import type { StoreDomain } from '../../src/modules/catalog/domain/store-domain.js';
import { Store } from '../../src/modules/catalog/domain/store.js';

const makeStore = (id: string, domain: string) =>
  Store.register({
    id,
    domain: domain as StoreDomain,
    name: domain,
    collectionPolicy: 'structured_data',
    now: new Date('2026-01-01T00:00:00Z'),
  });

/**
 * Behaviour every StoreRepository adapter must share. Run against the in-memory double
 * (unit) and the Drizzle adapter (integration), so the double can't drift from reality.
 */
export function storeRepositoryContract(name: string, factory: () => Promise<StoreRepository>) {
  describe(`StoreRepository contract: ${name}`, () => {
    let repo: StoreRepository;
    beforeEach(async () => {
      repo = await factory();
    });

    it('finds an inserted store by domain', async () => {
      await repo.insert(makeStore('00000000-0000-4000-8000-000000000001', 'a.com'));
      const found = await repo.findByDomain('a.com' as StoreDomain);
      expect(found?.id).toBe('00000000-0000-4000-8000-000000000001');
      expect(found?.createdAt.toISOString()).toBe('2026-01-01T00:00:00.000Z');
    });

    it('returns null for unknown domains', async () => {
      expect(await repo.findByDomain('nope.com' as StoreDomain)).toBeNull();
    });

    it('lists stores ordered by domain', async () => {
      await repo.insert(makeStore('00000000-0000-4000-8000-000000000002', 'b.com'));
      await repo.insert(makeStore('00000000-0000-4000-8000-000000000003', 'a.com'));
      expect((await repo.list()).map((s) => s.domain)).toEqual(['a.com', 'b.com']);
    });

    it('rejects a duplicate domain with DuplicateStoreError', async () => {
      await repo.insert(makeStore('00000000-0000-4000-8000-000000000004', 'dup.com'));
      await expect(
        repo.insert(makeStore('00000000-0000-4000-8000-000000000005', 'dup.com')),
      ).rejects.toBeInstanceOf(DuplicateStoreError);
    });
  });
}
