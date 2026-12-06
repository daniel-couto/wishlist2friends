import { expect, test } from '@playwright/test';
import { expectNoA11yViolations, newUser, signIn, signUp } from './support';

test('privacy policy, terms and deletion page are public, linked and accessible', async ({
  page,
}) => {
  await page.goto('/');
  const footer = page.getByRole('navigation', { name: 'Rodapé' });

  await footer.getByRole('link', { name: 'Privacidade' }).click();
  await expect(
    page.getByRole('heading', { level: 1, name: 'Política de privacidade' }),
  ).toBeVisible();
  // Operator and contact come from the server's environment, not from the bundle.
  await expect(page.getByText('mantido por Pessoa de Teste').first()).toBeVisible();
  await expect(page.getByText('privacidade@example.com').first()).toBeVisible();
  await expectNoA11yViolations(page);

  await footer.getByRole('link', { name: 'Termos de uso' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Termos de uso' })).toBeVisible();
  await expectNoA11yViolations(page);

  await footer.getByRole('link', { name: 'Excluir conta' }).click();
  await expect(
    page.getByRole('heading', { level: 1, name: 'Excluir sua conta do Wishlist2Friends' }),
  ).toBeVisible();
  await expect(page.getByRole('link', { name: 'Entrar para excluir a conta' })).toBeVisible();
  await expectNoA11yViolations(page);

  await page.goto('/criar-conta');
  await expect(page.getByRole('link', { name: 'termos de uso', exact: true })).toHaveAttribute(
    'href',
    '/termos',
  );
});

test('a signed-in person can request deletion from the public deletion page', async ({ page }) => {
  const user = newUser('Duda');
  await signUp(page, user);
  await signIn(page, user);
  await page.goto('/excluir-conta');
  await expect(page.getByRole('link', { name: 'Baixar meus dados (JSON)' })).toHaveCount(0);
  page.once('dialog', (dialog) => void dialog.accept());
  await page.getByRole('button', { name: 'Excluir minha conta' }).click();
  await expect(page.getByText('Enviamos o link de confirmação para o seu e-mail.')).toBeVisible();
});
