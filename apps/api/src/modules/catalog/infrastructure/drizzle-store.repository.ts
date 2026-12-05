import { asc, eq } from 'drizzle-orm';
import type { StoreDomain } from '../domain/store-domain.js';
import { Store } from '../domain/store.js';
import {
  DuplicateStoreError,
  type StoreRepository,
} from '../application/ports/store-repository.js';
import type { Database } from '../../../shared/db/database.js';
import { isUniqueViolation } from '../../../shared/db/pg-errors.js';
import { stores } from './catalog.schema.js';

type StoreRow = typeof stores.$inferSelect;

const toDomain = (row: StoreRow): Store =>
  Store.restore({
    id: row.id,
    domain: row.domain as StoreDomain,
    name: row.name,
    collectionPolicy: row.collectionPolicy,
    createdAt: row.createdAt,
  });

export class DrizzleStoreRepository implements StoreRepository {
  constructor(private readonly db: Database) {}

  async findByDomain(domain: StoreDomain): Promise<Store | null> {
    const rows = await this.db.select().from(stores).where(eq(stores.domain, domain)).limit(1);
    const row = rows[0];
    return row ? toDomain(row) : null;
  }

  async list(): Promise<Store[]> {
    const rows = await this.db.select().from(stores).orderBy(asc(stores.domain));
    return rows.map(toDomain);
  }

  async insert(store: Store): Promise<void> {
    try {
      await this.db.insert(stores).values({
        id: store.id,
        domain: store.domain,
        name: store.name,
        collectionPolicy: store.collectionPolicy,
        createdAt: store.createdAt,
      });
    } catch (e) {
      if (isUniqueViolation(e, 'stores_domain_unique')) throw new DuplicateStoreError(store.domain);
      throw e;
    }
  }
}
