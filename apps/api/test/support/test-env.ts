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
  PUBLIC_BASE_URL: 'http://localhost:3000',
  BETTER_AUTH_SECRET: 'test-better-auth-secret-0123456789abcdef',
  IMAGE_SIGNING_SECRET: 'test-image-signing-secret-0123456789abcd',
  GOOGLE_ANDROID_SIGN_IN: 'off',
  CLIENT_IP_HEADER: 'x-forwarded-for',
  MAIL_TRANSPORT: 'console',
  MAIL_FROM: 'W2F <no-reply@test>',
  BOT_INFO_URL: 'https://example.test/bot',
  ...overrides,
});
