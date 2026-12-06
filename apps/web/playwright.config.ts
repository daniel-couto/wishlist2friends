import { defineConfig, devices } from '@playwright/test';

/**
 * End-to-end tests run the real api and the production web build against a real Postgres
 * (DATABASE_URL, migrated). Locally: `pnpm db:up`, build api and web, then `pnpm test:e2e`.
 * PW_CHANNEL=chrome uses an installed Chrome instead of Playwright's bundled Chromium.
 */
const DATABASE_URL = process.env.DATABASE_URL ?? 'postgres://w2f:w2f@localhost:5432/w2f';
// Same ports as local dev: the web build compiles its /v1 rewrite to API_INTERNAL_URL (default :3001).
const WEB = 'http://localhost:3000';
const API = 'http://localhost:3001';

export default defineConfig({
  testDir: './e2e',
  fullyParallel: false,
  workers: 1,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL: WEB,
    locale: 'pt-BR',
    trace: 'retain-on-failure',
    ...(process.env.PW_CHANNEL ? { channel: process.env.PW_CHANNEL } : {}),
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: [
    {
      command: 'node dist/main.js',
      cwd: '../api',
      url: `${API}/health`,
      reuseExistingServer: false,
      env: {
        NODE_ENV: 'test',
        ROLE: 'api',
        PORT: '3001',
        LOG_LEVEL: 'warn',
        DATABASE_URL,
        ADMIN_TOKEN: 'e2e-admin-token-e2e-admin-token-e2e',
        PUBLIC_BASE_URL: WEB,
        BETTER_AUTH_SECRET: 'e2e-better-auth-secret-e2e-better-auth',
        IMAGE_SIGNING_SECRET: 'e2e-image-signing-secret-e2e-image-sign',
        MAIL_TRANSPORT: 'console',
        // Each test browser sends its own client IP here (e2e/support.ts), so per-IP auth rate
        // limits apply per simulated person instead of to the whole suite.
        CLIENT_IP_HEADER: 'x-e2e-client-ip',
      },
    },
    {
      command: 'node .next/standalone/apps/web/server.js',
      url: WEB,
      reuseExistingServer: false,
      env: {
        PORT: '3000',
        HOSTNAME: '127.0.0.1',
        PUBLIC_BASE_URL: WEB,
        LEGAL_OPERATOR_NAME: 'Pessoa de Teste',
        CONTACT_EMAIL: 'privacidade@example.com',
      },
    },
  ],
});

export { API, DATABASE_URL };
