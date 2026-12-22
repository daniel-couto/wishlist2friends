import { expect, test, type Browser } from '@playwright/test';
import { expectNoA11yViolations, newUser, signIn, signUp } from './support';

async function signedIn(browser: Browser, name: string, next?: string) {
  const context = await browser.newContext({ locale: 'pt-BR' });
  const page = await context.newPage();
  const user = newUser(name);
  await signUp(page, user);
  await signIn(page, user, next);
  return { page, user };
}

test('one link, several requests: the owner checks with each person before approving', async ({
  browser,
}) => {
  const { page: ana } = await signedIn(browser, 'Ana');
  await ana.goto('/amigos');
  await ana.getByRole('button', { name: 'Gerar link de pedido' }).click();
  const linkField = ana.getByLabel('Link de pedido de amizade');
  await expect(linkField).toHaveValue(/\/pedido\/[A-Za-z0-9_-]{16,}$/);
  const path = new URL(await linkField.inputValue()).pathname;
  // Unlike an invite, the same link is still there after a reload.
  await ana.reload();
  await expect(linkField).toHaveValue(new RegExp(`${path}$`));

  const { page: bia, user: biaUser } = await signedIn(browser, 'Bia', path);
  await expect(bia.getByText('pedir a amizade de Ana')).toBeVisible();
  await expect(bia.getByText('Confira de quem é o link')).toBeVisible();
  await expectNoA11yViolations(bia);
  await bia.getByRole('button', { name: 'Pedir amizade' }).click();
  await expect(bia.getByText('Avise Ana que foi você quem pediu')).toBeVisible();
  await bia.goto('/amigos');
  await expect(bia.getByText('Você ainda não tem amigos no app.')).toBeVisible();

  const { page: caio } = await signedIn(browser, 'Caio', path);
  await caio.getByRole('button', { name: 'Pedir amizade' }).click();
  await expect(caio.getByText('Pedido enviado.')).toBeVisible();

  await ana.reload();
  await expect(ana.getByRole('link', { name: 'Amigos 2 pedidos esperando' })).toBeVisible();
  const inbox = ana.getByRole('list', { name: 'Pedidos de amizade' });
  await inbox.getByRole('button', { name: 'Aprovar pedido de Bia' }).click();
  await expect(inbox.getByText('Antes de aprovar, fale com Bia')).toBeVisible();
  await expect(inbox.getByRole('status')).toContainText(biaUser.email);
  await expectNoA11yViolations(ana);
  await inbox.getByRole('button', { name: 'Já confirmei, aprovar' }).click();
  await expect(
    ana.getByRole('list', { name: 'Amigos', exact: true }).getByText('Bia', { exact: true }),
  ).toBeVisible();
  await inbox.getByRole('button', { name: 'Recusar pedido de Caio' }).click();
  await expect(inbox).toBeHidden();

  await bia.goto('/amigos');
  await expect(bia.getByRole('link', { name: /Ver listas.*Ana/ })).toBeVisible();
  // Caio is not told about the refusal.
  await caio.reload();
  await expect(caio.getByText('Pedido enviado.')).toBeVisible();

  ana.on('dialog', (dialog) => dialog.accept());
  await ana.getByRole('button', { name: 'Desligar o link' }).click();
  await expect(ana.getByRole('button', { name: 'Gerar link de pedido' })).toBeVisible();
  const { page: davi } = await signedIn(browser, 'Davi', path);
  await expect(davi.getByRole('heading', { name: 'Este link não vale mais' })).toBeVisible();
});
