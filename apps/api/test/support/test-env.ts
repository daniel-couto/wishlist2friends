import type { Env } from '../../src/config/env.js';

export const ADMIN_TOKEN = 'test-admin-token-0123456789abcdef0123';

export const testEnv = (overrides: Partial<Env> = {}): Env => ({
  NODE_ENV: 'test',
  ROLE: 'api',
  PORT: 0,
  HOST: '127.0.0.1',
  LOG_LEVEL: 'fatal',
  DATABASE_URL: 'postgres://unused:unused@127.0.0.1:1/unused',
  ADMIN_TOKEN,
  ...overrides,
});
