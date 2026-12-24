import { expect, test, type Page } from '@playwright/test';
import { expectNoA11yViolations, newUser, signIn, signUp } from './support';

/**
 * Accessibility sweep (Phase 5): every page a signed-out and a signed-in person can reach, in
 * light and dark mode and at phone width. Flows with state (lists, pools) are covered by the
 * other specs, which also run axe.
 */
const publicPages = ['/', '/entrar', '/criar-conta', '/esqueci-senha', '/seguranca'];
const privatePages = [
  '/listas',
  '/amigos',
  '/conta',
  '/conta/pix',
  '/presentear',
  '/presentear/reservas',
];

async function sweep(page: Page, paths: string[]) {
  for (const scheme of ['light', 'dark'] as const) {
    await page.emulateMedia({ colorScheme: scheme });
    for (const path of paths) {
      await page.goto(path);
      await expect(page.locator('h1').first()).toBeVisible();
      await test.step(`${scheme} ${path}`, () => expectNoA11yViolations(page));
    }
  }
}

test('public pages pass axe in light and dark mode', async ({ page }) => {
  await sweep(page, publicPages);
});

test('signed-in pages pass axe at phone width', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const user = newUser('Clara');
  await signUp(page, user);
  await signIn(page, user);
  await sweep(page, privatePages);
});

test('the site is installable: manifest, icons and service worker', async ({ page, request }) => {
  const manifest = (await (await request.get('/manifest.webmanifest')).json()) as {
    icons: { src: string }[];
  };
  expect(manifest).toMatchObject({ display: 'standalone', start_url: '/listas', lang: 'pt-BR' });
  for (const icon of manifest.icons) {
    expect((await request.get(icon.src)).ok()).toBe(true);
  }

  const sw = await request.get('/sw.js');
  expect(sw.headers()['cache-control']).toContain('no-store');

  await page.goto('/');
  const registered = await page.evaluate(async () => {
    const registration = await navigator.serviceWorker.ready;
    return registration.active?.scriptURL ?? null;
  });
  expect(registered).toMatch(/\/sw\.js$/);

  // Offline navigation shows the offline page instead of the browser's error.
  await page.context().setOffline(true);
  await page.goto('/listas').catch(() => undefined);
  await expect(page.getByRole('heading', { name: 'Você está sem conexão' })).toBeVisible();
  await page.context().setOffline(false);
});
