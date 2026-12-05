import { drizzle, type NodePgDatabase } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import * as schema from './schema.js';

export type Database = NodePgDatabase<typeof schema>;

export const DATABASE = Symbol('Database');
export const PG_POOL = Symbol('PgPool');

export function createPool(connectionString: string): Pool {
  // Small pool: free/low-cost Postgres plans cap connections, and api + worker share them.
  return new Pool({ connectionString, max: 5, idleTimeoutMillis: 30_000 });
}

export function createDatabase(pool: Pool): Database {
  return drizzle(pool, { schema, casing: 'snake_case' });
}
