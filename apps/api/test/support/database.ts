import { PostgreSqlContainer } from '@testcontainers/postgresql';
import { Pool } from 'pg';
import { createDatabase, type Database } from '../../src/shared/db/database.js';
import { runMigrations } from '../../src/shared/db/migrate.js';

// Same major version as infra/docker-compose.yml.
export const POSTGRES_IMAGE = 'postgres:19-alpine';

export interface TestDatabase {
  url: string;
  pool: Pool;
  db: Database;
  stop(): Promise<void>;
}

/** A throw-away migrated Postgres per test file. */
export async function startDatabase(): Promise<TestDatabase> {
  const container = await new PostgreSqlContainer(POSTGRES_IMAGE).start();
  const url = container.getConnectionUri();
  await runMigrations(url);
  const pool = new Pool({ connectionString: url, max: 3 });
  return {
    url,
    pool,
    db: createDatabase(pool),
    stop: async () => {
      await pool.end();
      await container.stop();
    },
  };
}
