import { randomUUID } from 'node:crypto';
import { expect, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import pg from 'pg';
import { DATABASE_URL } from '../playwright.config';

export interface TestUser {
  name: string;
  email: string;
  password: string;
}

export function newUser(name: string): TestUser {
  return {
    name,
    email: `${name.toLowerCase()}-${randomUUID()}@example.test`,
    password: 'senha-forte-123',
  };
}

/** E-mail delivery is out of scope here (console mailer); confirm the address in the database. */
async function markVerified(email: string): Promise<void> {
  const client = new pg.Client({ connectionString: DATABASE_URL });
  await client.connect();
  try {
    await client.query('update users set email_verified = true where email = $1', [email]);
  } finally {
    await client.end();
  }
}

let clientCounter = 0;
const clientIps = new WeakMap<Page, string>();

/** Gives the page its own simulated client IP (see CLIENT_IP_HEADER in playwright.config.ts). */
export async function asDistinctClient(page: Page): Promise<void> {
  if (clientIps.has(page)) return;
  const ip = `198.51.100.${(clientCounter++ % 250) + 1}`;
  clientIps.set(page, ip);
  await page.setExtraHTTPHeaders({ 'x-e2e-client-ip': ip });
}

export async function signUp(page: Page, user: TestUser): Promise<void> {
  await asDistinctClient(page);
  await page.goto('/criar-conta');
  await page.getByLabel('Seu nome').fill(user.name);
  await page.getByLabel('E-mail').fill(user.email);
  await page.getByLabel('Senha').fill(user.password);
  await page.getByRole('button', { name: 'Criar conta' }).click();
  await expect(page.getByRole('status')).toContainText('Confira seu e-mail');
  await markVerified(user.email);
}

export async function signIn(page: Page, user: TestUser, next?: string): Promise<void> {
  await asDistinctClient(page);
  await page.goto(next ? `/entrar?next=${encodeURIComponent(next)}` : '/entrar');
  await page.getByLabel('E-mail').fill(user.email);
  await page.getByLabel('Senha').fill(user.password);
  await page.getByRole('button', { name: 'Entrar' }).click();
  await expect(page.getByRole('link', { name: 'Minhas listas' })).toBeVisible();
}

/** WCAG 2.x A/AA automated checks. Automated tools catch only part of the issues. */
export async function expectNoA11yViolations(page: Page): Promise<void> {
  const results = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'])
    .analyze();
  expect(results.violations.map((v) => `${v.id}: ${v.help}`)).toEqual([]);
}
