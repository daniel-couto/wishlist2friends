import { expect, test } from '@playwright/test';
import { newUser, signIn, signUp } from './support';

test('pages send a Content Security Policy that the app itself never trips', async ({ page }) => {
  const violations: string[] = [];
  page.on('console', (msg) => {
    if (msg.text().includes('Content Security Policy')) violations.push(msg.text());
  });

  const response = await page.goto('/');
  const headers = response?.headers() ?? {};
  expect(headers['content-security-policy']).toContain("frame-ancestors 'none'");
  expect(headers['content-security-policy']).toContain("object-src 'none'");
  expect(headers['strict-transport-security']).toContain('max-age=');
  expect(headers['x-content-type-options']).toBe('nosniff');

  // Sign-up, sign-in and a signed-in page exercise forms, client scripts and API calls.
  const user = newUser('Csp');
  await signUp(page, user);
  await signIn(page, user);
  await page.goto('/listas');
  await page.getByLabel('Nome da lista').fill('Natal');
  await page.getByRole('button', { name: 'Criar lista' }).click();
  await expect(page.getByRole('heading', { name: 'Natal' })).toBeVisible();

  expect(violations).toEqual([]);
});
