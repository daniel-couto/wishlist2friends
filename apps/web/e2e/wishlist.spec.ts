import { expect, test, type Browser } from '@playwright/test';
import { expectNoA11yViolations, newUser, signIn, signUp, type TestUser } from './support';

async function freshPage(browser: Browser) {
  const context = await browser.newContext({ locale: 'pt-BR' });
  return context.newPage();
}

test('landing page is accessible and invites to sign up', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Criar minha lista' })).toBeVisible();
  await expectNoA11yViolations(page);
});

test('wrong password shows a clear error', async ({ page }) => {
  await page.goto('/entrar');
  await page.getByLabel('E-mail').fill('ninguem@example.test');
  await page.getByLabel('Senha').fill('senha-errada-123');
  await page.getByRole('button', { name: 'Entrar' }).click();
  await expect(
    page.getByRole('alert').filter({ hasText: 'E-mail ou senha incorretos' }),
  ).toBeVisible();
});

test('owner shares a list, friends reserve in secret', async ({ browser }) => {
  const owner: TestUser = newUser('Ana');
  const friend: TestUser = newUser('Bia');

  // Owner: create a list and an item by hand, then publish it with a link.
  const ownerPage = await freshPage(browser);
  await signUp(ownerPage, owner);
  await signIn(ownerPage, owner);
  await ownerPage.getByLabel('Nome da lista').fill('Aniversário da Ana');
  await ownerPage.getByRole('button', { name: 'Criar lista' }).click();
  await expect(ownerPage.getByRole('heading', { name: 'Aniversário da Ana' })).toBeVisible();

  await ownerPage.getByRole('button', { name: 'Usar descrição pessoal' }).click();
  await ownerPage.getByLabel('Nome', { exact: true }).fill('Livro de receitas');
  await ownerPage.getByLabel('Preço').fill('89,90');
  await ownerPage.getByRole('button', { name: 'Adicionar à lista' }).click();
  const items = ownerPage.getByRole('list', { name: 'Itens da lista' });
  await expect(items).toContainText('Livro de receitas');
  await expect(items).toContainText('R$ 89,90');
  await expectNoA11yViolations(ownerPage);

  await ownerPage.getByLabel('Quem pode ver').selectOption('link');
  await ownerPage.getByRole('button', { name: 'Salvar', exact: true }).click();
  const shareField = ownerPage.getByLabel('Link para compartilhar');
  await expect(shareField).toBeVisible();
  const shareUrl = await shareField.inputValue();
  expect(shareUrl).toMatch(/\/l\/[A-Za-z0-9_-]{16,}$/);

  // Anonymous visitor: sees the list, cannot reserve, page is not indexable.
  const anonPage = await freshPage(browser);
  await anonPage.goto(shareUrl);
  await expect(anonPage.getByRole('heading', { name: 'Aniversário da Ana' })).toBeVisible();
  await expect(anonPage.getByRole('link', { name: 'Entre para reservar' })).toBeVisible();
  await expect(anonPage.locator('meta[name="robots"]')).toHaveAttribute('content', /noindex/);
  await expectNoA11yViolations(anonPage);

  // Friend: signs up, comes back to the list and reserves the item.
  const friendPage = await freshPage(browser);
  await signUp(friendPage, friend);
  await signIn(friendPage, friend, new URL(shareUrl).pathname);
  await expect(friendPage.getByRole('heading', { name: 'Aniversário da Ana' })).toBeVisible();
  await friendPage.getByRole('button', { name: 'Vou dar este' }).click();
  await expect(friendPage.getByText('Você reservou')).toBeVisible();

  // Anonymous view now shows it as taken.
  await anonPage.reload();
  await expect(anonPage.getByText('Já reservado')).toBeVisible();

  // Owner: the shared page hides reservations; the owner view shows none by default.
  await ownerPage.goto(shareUrl);
  await expect(ownerPage.getByText('Esta é a sua lista vista por um amigo')).toBeVisible();
  await expect(ownerPage.getByText('Já reservado')).toHaveCount(0);
  await expect(ownerPage.getByRole('button', { name: 'Vou dar este' })).toHaveCount(0);
  await ownerPage.goBack();
  await expect(ownerPage.getByText(/reservado/)).toHaveCount(0);

  // Friend changes their mind.
  await friendPage.getByRole('button', { name: 'Desistir da reserva' }).click();
  await expect(friendPage.getByRole('button', { name: 'Vou dar este' })).toBeVisible();

  // Rotating the link revokes the old one.
  await ownerPage.reload();
  ownerPage.once('dialog', (d) => void d.accept());
  await ownerPage.getByRole('button', { name: 'Gerar novo link' }).click();
  await expect(ownerPage.getByLabel('Link para compartilhar')).not.toHaveValue(shareUrl);
  await anonPage.goto(shareUrl);
  await expect(anonPage.getByRole('heading', { name: 'Página não encontrada' })).toBeVisible();
});

test('signed-out visitors are sent to sign in and back', async ({ page }) => {
  await page.goto('/listas');
  await expect(page).toHaveURL(/\/entrar\?next=%2Flistas$/);
});

test('a link we cannot read falls back to the manual form, keeping the link', async ({ page }) => {
  const user = newUser('Caio');
  await signUp(page, user);
  await signIn(page, user);
  await page.getByLabel('Nome da lista').fill('Natal');
  await page.getByRole('button', { name: 'Criar lista' }).click();
  await expect(page.getByRole('heading', { name: 'Natal' })).toBeVisible();

  // Private addresses are refused by the SSRF guard before any request is made.
  await page.getByLabel('Produto ou link da loja').fill('http://127.0.0.1/produto');
  await page.getByRole('button', { name: 'Buscar dados' }).click();
  await expect(
    page.getByRole('alert').filter({ hasText: /Link inválido|não pode ser consultado/ }),
  ).toBeVisible();
  await expect(page.getByRole('button', { name: 'Adicionar à lista' })).toBeVisible();
  await expect(page.getByLabel('Endereço na loja')).toHaveValue('http://127.0.0.1/produto');
});

test('health check is reachable through the web origin', async ({ request }) => {
  const response = await request.get('/health');
  expect(response.status()).toBe(200);
  expect(await response.json()).toMatchObject({ status: 'ok' });
});

test('an item with a store link gets offers, a price alert and a history view', async ({
  page,
}) => {
  const user = newUser('Duda');
  await signUp(page, user);
  await signIn(page, user);
  await page.getByLabel('Nome da lista').fill('Casa nova');
  await page.getByRole('button', { name: 'Criar lista' }).click();
  await expect(page.getByRole('heading', { name: 'Casa nova' })).toBeVisible();

  await page.getByRole('button', { name: 'Usar descrição pessoal' }).click();
  await page.getByLabel('Nome', { exact: true }).fill('Aspirador robô');
  await page.getByLabel('Preço').fill('1.299,90');
  await page.getByLabel('Avise-me por e-mail quando custar até (opcional)').fill('999');
  await page.getByText('Mais detalhes').click();
  await page
    .getByLabel('Endereço na loja')
    .fill('https://www.exemplo-loja.com.br/aspirador?utm_source=x');
  await page.getByRole('button', { name: 'Adicionar à lista' }).click();

  const items = page.getByRole('list', { name: 'Itens da lista' });
  await expect(items).toContainText('Alerta de preço: até R$ 999,00');
  await expect(items.getByText('Onde encontrar')).toBeVisible();
  await expect(items.getByRole('link', { name: /exemplo-loja\.com\.br/ })).toBeVisible();
  await items.getByRole('button', { name: 'Ver histórico de preço' }).click();
  await expect(items.getByText('Ainda não há histórico suficiente.')).toBeVisible();
  await expectNoA11yViolations(page);
});
