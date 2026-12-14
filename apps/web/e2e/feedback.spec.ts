import { expect, test } from '@playwright/test';
import { asDistinctClient, expectNoA11yViolations, newUser, signIn, signUp } from './support';

const ADMIN_TOKEN = 'e2e-admin-token-e2e-admin-token-e2e';

test('anyone sends feedback from the footer and the maintainer triages it', async ({
  page,
  browser,
}) => {
  await asDistinctClient(page);
  await page.goto('/termos');
  await page
    .getByRole('navigation', { name: 'Rodapé' })
    .getByRole('link', { name: 'Enviar feedback' })
    .click();
  await expect(page.getByRole('heading', { level: 1, name: 'Enviar feedback' })).toBeVisible();
  await expect(page.getByText('não temos como responder')).toBeVisible();
  await expectNoA11yViolations(page);

  const text = `O botão some no celular ${Date.now()}`;
  await page.getByLabel('Sobre o quê?').selectOption('bug');
  await page.getByLabel('Sua mensagem').fill(text);
  await page.getByRole('button', { name: 'Enviar' }).click();
  await expect(page.getByRole('status')).toContainText('Recebido, obrigado!');

  const adminContext = await browser.newContext();
  const adminPage = await adminContext.newPage();
  await adminPage.goto('/admin/feedback');
  await adminPage.getByLabel('Token de administrador (ADMIN_TOKEN)').fill(ADMIN_TOKEN);
  await adminPage.getByRole('button', { name: 'Abrir caixa de entrada' }).click();
  const item = adminPage.getByRole('listitem').filter({ hasText: text });
  await expect(item).toContainText('/termos');
  await expect(item).toContainText('Sem conta');
  await expectNoA11yViolations(adminPage);
  await item.getByRole('button', { name: 'Planejado' }).click();
  // The default filter shows only new items: once planned, it leaves the inbox view.
  await expect(adminPage.getByRole('listitem').filter({ hasText: text })).toHaveCount(0);
  await adminPage.getByLabel('Situação').selectOption('planned');
  await expect(
    adminPage
      .getByRole('listitem')
      .filter({ hasText: text })
      .getByRole('button', { name: 'Planejado' }),
  ).toHaveAttribute('aria-pressed', 'true');
  await adminContext.close();
});

test('signed-in feedback can allow a reply by e-mail', async ({ page, browser }) => {
  const user = newUser('Feedbacker');
  await signUp(page, user);
  await signIn(page, user);
  await page.goto('/conta');
  await page.getByRole('link', { name: 'Enviar feedback sobre o app' }).click();
  const text = `Queria lista de casamento ${Date.now()}`;
  await page.getByLabel('Sobre o quê?').selectOption('idea');
  await page.getByLabel('Sua mensagem').fill(text);
  await page.getByLabel('Pode me responder por e-mail').check();
  await page.getByRole('button', { name: 'Enviar' }).click();
  await expect(page.getByRole('status')).toContainText('Recebido, obrigado!');

  const adminContext = await browser.newContext();
  const adminPage = await adminContext.newPage();
  await adminPage.goto('/admin/feedback');
  await adminPage.getByLabel('Token de administrador (ADMIN_TOKEN)').fill(ADMIN_TOKEN);
  await adminPage.getByRole('button', { name: 'Abrir caixa de entrada' }).click();
  const item = adminPage.getByRole('listitem').filter({ hasText: text });
  await expect(item).toContainText(user.email);
  await expect(item.getByRole('link', { name: 'Responder' })).toHaveAttribute(
    'href',
    new RegExp(`^mailto:${user.email.replace(/[.+]/g, '\\$&')}`),
  );
  await adminContext.close();
});

test('a wrong admin token is refused', async ({ page }) => {
  await page.goto('/admin/feedback');
  await page.getByLabel('Token de administrador (ADMIN_TOKEN)').fill('nope');
  await page.getByRole('button', { name: 'Abrir caixa de entrada' }).click();
  await expect(page.getByRole('alert').filter({ hasText: 'Token inválido.' })).toBeVisible();
});
