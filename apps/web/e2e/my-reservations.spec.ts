import { expect, test, type Browser } from '@playwright/test';
import { expectNoA11yViolations, newUser, signIn, signUp } from './support';

async function freshPage(browser: Browser) {
  const context = await browser.newContext({ locale: 'pt-BR' });
  return context.newPage();
}

test('minhas reservas: reserve, mark as bought, and learn that the owner deleted the item', async ({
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
  await anaPage.getByRole('button', { name: 'Usar descrição pessoal' }).click();
  await anaPage.getByLabel('Nome', { exact: true }).fill('Caneca azul');
  await anaPage.getByRole('button', { name: 'Adicionar à lista' }).click();
  await expect(anaPage.getByRole('heading', { name: 'Caneca azul' })).toBeVisible();
  const ownListUrl = anaPage.url();
  await anaPage.goto('/amigos');
  await anaPage.getByRole('button', { name: 'Gerar link de convite' }).click();
  const inviteUrl = await anaPage.getByLabel('Link de convite').inputValue();

  const biaPage = await freshPage(browser);
  await signUp(biaPage, bia);
  await signIn(biaPage, bia, new URL(inviteUrl).pathname);
  await biaPage.getByRole('button', { name: 'Aceitar convite' }).click();
  await expect(biaPage.getByText('Pronto, agora vocês são amigos.')).toBeVisible();

  await biaPage.getByRole('link', { name: 'Presentear', exact: true }).click();
  await biaPage.getByRole('link', { name: 'Minhas reservas' }).click();
  await expect(biaPage.getByText(/Você ainda não reservou nada/)).toBeVisible();
  await biaPage.getByRole('link', { name: 'Ver meus amigos' }).click();
  await biaPage.getByRole('link', { name: /Ver listas/ }).click();
  await biaPage.getByRole('link', { name: /Desejos/ }).click();
  await biaPage.getByRole('button', { name: 'Vou dar este' }).click();
  await expect(biaPage.getByText('Você reservou')).toBeVisible();

  await biaPage.getByRole('link', { name: 'Presentear', exact: true }).click();
  await biaPage.getByRole('link', { name: 'Minhas reservas' }).click();
  await expect(biaPage.getByRole('list', { name: 'Falta comprar' })).toContainText('Caneca azul');
  await expectNoA11yViolations(biaPage);
  await biaPage.getByRole('button', { name: /Já comprei.*Caneca azul/ }).click();
  await expect(biaPage.getByRole('list', { name: 'Já comprei' })).toContainText('Caneca azul');
  await expect(biaPage.getByRole('list', { name: 'Falta comprar' })).toBeHidden();

  // The owner deletes the item; Bia is told instead of losing track of it.
  await anaPage.goto(ownListUrl);
  anaPage.once('dialog', (d) => void d.accept());
  await anaPage.getByRole('button', { name: 'Remover', exact: true }).click();
  await expect(anaPage.getByRole('heading', { name: 'Caneca azul' })).toBeHidden();

  await biaPage.reload();
  const removed = biaPage.getByRole('list', { name: 'Saíram das listas' });
  await expect(removed).toContainText('Caneca azul');
  await expect(removed).toContainText('Ana apagou este item da lista.');
  await expect(removed).toContainText('Você tinha marcado que já comprou.');
  await expectNoA11yViolations(biaPage);
  await removed.getByRole('button', { name: /Entendi/ }).click();
  await expect(removed).toBeHidden();
});
