import { expect, test, type Browser, type Page } from '@playwright/test';
import { expectNoA11yViolations, newUser, signIn, signUp } from './support';

async function freshPage(browser: Browser) {
  const context = await browser.newContext({ locale: 'pt-BR' });
  return context.newPage();
}

async function addItem(page: Page, name: string, price: string) {
  await page.getByRole('button', { name: 'Usar descrição pessoal' }).click();
  await page.getByLabel('Nome', { exact: true }).fill(name);
  await page.getByLabel('Preço', { exact: true }).fill(price);
  await page.getByRole('button', { name: 'Adicionar à lista' }).click();
  await expect(page.getByRole('heading', { name })).toBeVisible();
}

test('presentear: pick a budget, reserve a small gift from a friend’s list', async ({
  browser,
}) => {
  const ana = newUser('Ana');
  const bia = newUser('Bia');

  const anaPage = await freshPage(browser);
  await signUp(anaPage, ana);
  await signIn(anaPage, ana);
  await anaPage.goto('/listas');
  await anaPage.getByLabel('Nome da lista').fill('Desejos');
  await anaPage.getByRole('button', { name: 'Criar lista' }).click();
  await anaPage.getByLabel('Quem pode ver').selectOption('friends');
  await anaPage.getByRole('button', { name: 'Salvar', exact: true }).click();
  await expect(anaPage.getByText('Amigos · ')).toBeVisible();
  await addItem(anaPage, 'Meia colorida', '25,00');
  await addItem(anaPage, 'Livro de receitas', '80,00');
  await anaPage.goto('/amigos');
  await anaPage.getByRole('button', { name: 'Gerar link de convite' }).click();
  const inviteUrl = await anaPage.getByLabel('Link de convite').inputValue();

  const biaPage = await freshPage(browser);
  await signUp(biaPage, bia);
  await signIn(biaPage, bia, new URL(inviteUrl).pathname);
  await biaPage.getByRole('button', { name: 'Aceitar convite' }).click();
  await expect(biaPage.getByText('Pronto, agora vocês são amigos.')).toBeVisible();

  await biaPage.getByRole('link', { name: 'Presentear', exact: true }).click();
  await expect(biaPage.getByRole('region', { name: 'Desejo da semana' })).toContainText('Para Ana');
  const upTo50 = biaPage.getByRole('list', { name: /Mimos até R\$\s50/ });
  await expect(upTo50).toContainText('Meia colorida');
  await expect(upTo50).not.toContainText('Livro de receitas');
  await expectNoA11yViolations(biaPage);

  await biaPage.getByLabel('Outro valor (R$)').fill('90');
  await biaPage.getByRole('button', { name: 'Procurar' }).click();
  const upTo90 = biaPage.getByRole('list', { name: /Mimos até R\$\s90/ });
  await expect(upTo90.getByRole('listitem')).toHaveCount(2);

  await upTo90
    .getByRole('listitem')
    .filter({ hasText: 'Livro de receitas' })
    .getByRole('button', { name: 'Vou dar este' })
    .click();
  await expect(biaPage.getByRole('list', { name: 'Falta comprar' })).toContainText(
    'Livro de receitas',
  );

  // Reserved items leave the ideas.
  await biaPage.getByRole('link', { name: 'Voltar para Presentear' }).click();
  await biaPage.getByRole('link', { name: /Até R\$\s100/ }).click();
  const upTo100 = biaPage.getByRole('list', { name: /Mimos até R\$\s100/ });
  await expect(upTo100).toContainText('Meia colorida');
  await expect(upTo100).not.toContainText('Livro de receitas');
  await expectNoA11yViolations(biaPage);

  // Notices are off until the person turns them on, and stay on after a reload.
  await expect(biaPage.getByText('Nenhum item dos seus amigos baixou de preço')).toBeVisible();
  await biaPage.getByRole('link', { name: 'Receber aviso por e-mail' }).click();
  const notice = biaPage.getByRole('checkbox', { name: /baixar de preço/ });
  await expect(notice).not.toBeChecked();
  await notice.check();
  await expect(biaPage.getByText('Aviso salvo.')).toBeVisible();
  await expectNoA11yViolations(biaPage);
  await biaPage.reload();
  await expect(notice).toBeChecked();
});
