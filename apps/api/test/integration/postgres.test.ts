import { PostgreSqlContainer, type StartedPostgreSqlContainer } from '@testcontainers/postgresql';
import { sql } from 'drizzle-orm';
import type { Pool } from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { DrizzleStoreRepository } from '../../src/modules/catalog/infrastructure/drizzle-store.repository.js';
import { stores } from '../../src/shared/db/schema.js';
import { createDatabase, createPool, type Database } from '../../src/shared/db/database.js';
import { runMigrations } from '../../src/shared/db/migrate.js';
import { createTestApp } from '../support/http.js';
import { storeRepositoryContract } from '../support/store-repository.contract.js';
import { ADMIN_TOKEN, testEnv } from '../support/test-env.js';

// Same major version as infra/docker-compose.yml.
const POSTGRES_IMAGE = 'postgres:19-alpine';

let container: StartedPostgreSqlContainer;
let pool: Pool;
let db: Database;

beforeAll(async () => {
  container = await new PostgreSqlContainer(POSTGRES_IMAGE).start();
  await runMigrations(container.getConnectionUri());
  pool = createPool(container.getConnectionUri());
  db = createDatabase(pool);
});

afterAll(async () => {
  await pool?.end();
  await container?.stop();
});

describe('migrations', () => {
  it('enable pg_trgm and unaccent', async () => {
    const result = await db.execute<{ extname: string }>(
      sql`select extname from pg_extension order by extname`,
    );
    expect(result.rows.map((r) => r.extname)).toEqual(
      expect.arrayContaining(['pg_trgm', 'unaccent']),
    );
  });

  it('are idempotent', async () => {
    await expect(runMigrations(container.getConnectionUri())).resolves.toBeUndefined();
  });
});

storeRepositoryContract('drizzle/postgres', async () => {
  await db.delete(stores);
  return new DrizzleStoreRepository(db);
});

describe('HTTP api against real Postgres', () => {
  it('health is up and a store round-trips', async () => {
    await db.delete(stores);
    const app = await createTestApp({
      env: testEnv({ DATABASE_URL: container.getConnectionUri() }),
    });
    const f = app.getHttpAdapter().getInstance();
    expect((await f.inject({ method: 'GET', url: '/health' })).statusCode).toBe(200);
    const created = await f.inject({
      method: 'POST',
      url: '/v1/stores',
      headers: { 'x-admin-token': ADMIN_TOKEN },
      payload: { domain: 'magazineluiza.com.br', name: 'Magalu', collectionPolicy: 'disabled' },
    });
    expect(created.statusCode).toBe(201);
    const list = await f.inject({ method: 'GET', url: '/v1/stores' });
    expect(list.json()).toMatchObject({
      items: [{ domain: 'magazineluiza.com.br', collectionPolicy: 'disabled' }],
    });
    await app.close();
  });
});
