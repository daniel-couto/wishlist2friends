import { describe, expect, it } from 'vitest';
import { loadEnv } from '../../src/config/env.js';

describe('loadEnv', () => {
  const base = {
    DATABASE_URL: 'postgres://u:p@localhost:5432/db',
    ADMIN_TOKEN: 'x'.repeat(32),
    BETTER_AUTH_SECRET: 'y'.repeat(32),
    IMAGE_SIGNING_SECRET: 'z'.repeat(32),
  };

  it('applies defaults', () => {
    const env = loadEnv(base);
    expect(env).toMatchObject({ ROLE: 'api', PORT: 3001, NODE_ENV: 'development' });
  });

  it('refuses a short admin token', () => {
    expect(() => loadEnv({ ...base, ADMIN_TOKEN: 'short' })).toThrow(/ADMIN_TOKEN/);
  });

  it('refuses a non-postgres database url', () => {
    expect(() => loadEnv({ ...base, DATABASE_URL: 'mysql://u:p@h/db' })).toThrow(/DATABASE_URL/);
  });

  it('requires SMTP_URL with the smtp transport', () => {
    expect(() => loadEnv({ ...base, MAIL_TRANSPORT: 'smtp' })).toThrow(/SMTP_URL/);
  });
});
