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

  it('refuses the console mail transport in production (it logs e-mails)', () => {
    expect(() => loadEnv({ ...base, NODE_ENV: 'production' })).toThrow(/MAIL_TRANSPORT/);
  });

  it('treats empty values as unset', () => {
    const env = loadEnv({ ...base, HEALTHCHECK_PING_URL: '', GOOGLE_CLIENT_ID: '' });
    expect(env.HEALTHCHECK_PING_URL).toBeUndefined();
  });

  it('keeps Google sign-in in the app off by default and refuses it without a Google client', () => {
    expect(loadEnv(base).GOOGLE_ANDROID_SIGN_IN).toBe('off');
    expect(() => loadEnv({ ...base, GOOGLE_ANDROID_SIGN_IN: 'on' })).toThrow(/GOOGLE_CLIENT_ID/);
  });

  it('accepts only https heartbeat urls', () => {
    expect(() => loadEnv({ ...base, HEALTHCHECK_PING_URL: 'http://hc-ping.com/x' })).toThrow(
      /HEALTHCHECK_PING_URL/,
    );
  });
});
