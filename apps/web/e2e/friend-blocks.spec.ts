import { expect, test, type Browser } from '@playwright/test';
import { expectNoA11yViolations, newUser, signIn, signUp } from './support';

async function signedIn(browser: Browser, name: string, next?: string) {
  const page = await (await browser.newContext({ locale: 'pt-BR' })).newPage();
  const user = newUser(name);
  await signUp(page, user);
  await signIn(page, user, next);
  return page;
}

test('blocking who asked for friendship: they are not told, and unblocking lets them ask again', async ({
  browser,
}) => {
  const ana = await signedIn(browser, 'Ana');
  ana.on('dialog', (dialog) => dialog.accept());
  await ana.goto('/amigos');
  await expect(ana.getByText('Pessoas bloqueadas')).toBeHidden();
  await ana.getByRole('button', { name: 'Gerar link de pedido' }).click();
  const linkField = ana.getByLabel('Link de pedido de amizade');
  await expect(linkField).toHaveValue(/\/pedido\//);
  const path = new URL(await linkField.inputValue()).pathname;

  const bia = await signedIn(browser, 'Bia', path);
  await bia.getByRole('button', { name: 'Pedir amizade' }).click();
  await expect(bia.getByText('Pedido enviado.')).toBeVisible();

  await ana.reload();
  const inbox = ana.getByRole('list', { name: 'Pedidos de amizade' });
  await inbox.getByRole('button', { name: /^Bloquear.*Bia/ }).click();
  await expect(inbox).toBeHidden();
  const blocked = ana.getByRole('list', { name: 'Pessoas bloqueadas' });
  await expect(blocked.getByText('Bia', { exact: true })).toBeVisible();
  await expectNoA11yViolations(ana);

  await bia.reload();
  await expect(bia.getByText('Pedido enviado.')).toBeVisible();

  await blocked.getByRole('button', { name: 'Desbloquear' }).click();
  await expect(blocked).toBeHidden();
  await bia.reload();
  await bia.getByRole('button', { name: 'Pedir amizade' }).click();
  await expect(bia.getByText('Pedido enviado.')).toBeVisible();

  // Now as friends: the same button sits next to each friend.
  await ana.reload();
  await inbox.getByRole('button', { name: 'Aprovar pedido de Bia' }).click();
  await inbox.getByRole('button', { name: 'Já confirmei, aprovar' }).click();
  const friends = ana.getByRole('list', { name: 'Amigos', exact: true });
  await friends.getByRole('button', { name: /^Bloquear/ }).click();
  await expect(blocked.getByText('Bia', { exact: true })).toBeVisible();
  await expect(friends).toBeHidden();

  // Who blocked is reminded of it when opening a link of the blocked person.
  await bia.goto('/amigos');
  await expect(bia.getByText('Você ainda não tem amigos no app.')).toBeVisible();
  await bia.getByRole('button', { name: 'Gerar link de pedido' }).click();
  const biaLink = bia.getByLabel('Link de pedido de amizade');
  await expect(biaLink).toHaveValue(/\/pedido\//);
  await ana.goto(new URL(await biaLink.inputValue()).pathname);
  await expect(ana.getByText('Você bloqueou esta pessoa.')).toBeVisible();
});
