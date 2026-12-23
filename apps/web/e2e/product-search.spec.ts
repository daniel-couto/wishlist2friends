import { randomUUID } from 'node:crypto';
import { expect, test, type Page } from '@playwright/test';
import pg from 'pg';
import { DATABASE_URL } from '../playwright.config';
import { expectNoA11yViolations, newUser, signIn, signUp } from './support';

/** Products come from store pages, which tests cannot reach: put them in the catalog directly. */
async function addProduct(title: string, listed: boolean): Promise<void> {
  const client = new pg.Client({ connectionString: DATABASE_URL });
  await client.connect();
  const id = randomUUID();
  try {
    await client.query(
      `insert into products (id, title, normalized_title, brand, normalized_brand, listed_at, created_at, updated_at)
       values ($1, $2, lower($2), 'Oster', 'oster', $3, now(), now())`,
      [id, title, listed ? new Date() : null],
    );
    await client.query(
      `insert into offers (id, product_id, store_domain, url, price_cents, currency, availability, price_source, status, last_checked_at, next_check_at, created_at, updated_at)
       values ($1, $2, 'loja.invalid', $3, 59900, 'BRL', 'in_stock', 'json_ld', 'active', now(), now() + interval '1 day', now(), now())`,
      [randomUUID(), id, `https://loja.invalid/${id}`],
    );
  } finally {
    await client.end();
  }
}

// Not every option on the page: selects have them too.
const suggestions = (page: Page) =>
  page.getByRole('listbox', { name: 'Produtos sugeridos' }).getByRole('option');

async function openNewList(page: Page): Promise<void> {
  const user = newUser('Lia');
  await signUp(page, user);
  await signIn(page, user);
  await page.getByLabel('Nome da lista').fill('Cozinha');
  await page.getByRole('button', { name: 'Criar lista' }).click();
  await expect(page.getByRole('heading', { name: 'Cozinha' })).toBeVisible();
}

test('typing a product name suggests known products and adds the chosen one', async ({ page }) => {
  const code = randomUUID().slice(0, 8);
  await addProduct(`cafeteira ${code} vermelha 110v`, true);
  await addProduct(`cafeteira ${code} vermelha 220v`, true);
  await addProduct(`cafeteira ${code} da minha tia`, false);
  await openNewList(page);

  const field = page.getByRole('combobox', { name: 'Produto ou link da loja' });
  await field.fill(`cafet ${code}`);
  const options = suggestions(page);
  await expect(options).toHaveCount(2);
  await expect(options.first()).toContainText('Oster · loja.invalid');
  await expectNoA11yViolations(page);

  // Keyboard: down to the 220 V one, then Enter.
  const wanted = options.filter({ hasText: '220v' });
  await field.press('ArrowDown');
  if ((await wanted.getAttribute('aria-selected')) !== 'true') await field.press('ArrowDown');
  await expect(wanted).toHaveAttribute('aria-selected', 'true');
  await field.press('Enter');

  // The store cannot be read here: the known data is used and the price is left to the user.
  await expect(page.getByText('Não conseguimos ler a loja agora')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Confira antes de salvar' })).toBeFocused();
  await expect(page.getByLabel('Nome', { exact: true })).toHaveValue(
    `cafeteira ${code} vermelha 220v`,
  );
  await page.getByRole('button', { name: 'Adicionar à lista' }).click();
  const items = page.getByRole('list', { name: 'Itens da lista' });
  await expect(items).toContainText(`cafeteira ${code} vermelha 220v`);
  // Linked to the catalog: the known offer and its price show up.
  await expect(items).toContainText('R$ 599,00');
  await expect(field).toHaveValue('');
});

test('an unknown product offers the link or a personal description, which stays private', async ({
  page,
}) => {
  const secret = `presente secreto ${randomUUID().slice(0, 8)}`;
  await openNewList(page);
  const field = page.getByRole('combobox', { name: 'Produto ou link da loja' });
  await field.fill(secret);
  await expect(page.getByText('Ainda não conhecemos esse produto')).toBeVisible();
  await page.getByRole('button', { name: 'Usar descrição pessoal' }).click();

  await expect(page.getByRole('heading', { name: 'Descrição pessoal' })).toBeVisible();
  await expect(page.getByText('nunca vira sugestão para outras pessoas')).toBeVisible();
  await expect(page.getByLabel('Nome', { exact: true })).toHaveValue(secret);
  await expectNoA11yViolations(page);
  await page.getByRole('button', { name: 'Adicionar à lista' }).click();
  await expect(page.getByRole('list', { name: 'Itens da lista' })).toContainText(secret);

  await field.fill(secret);
  await expect(page.getByText('Ainda não conhecemos esse produto')).toBeVisible();
  await expect(suggestions(page)).toHaveCount(0);
});
