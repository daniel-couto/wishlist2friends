import { expect, test, type Browser } from '@playwright/test';
import { expectNoA11yViolations, newUser, signIn, signUp } from './support';

async function freshPage(browser: Browser) {
  const context = await browser.newContext({ locale: 'pt-BR' });
  return context.newPage();
}

test('outras lojas: a friend suggests a link, the leaving warning shows it, the owner removes it', async ({
  browser,
}) => {
  const ana = newUser('Ana');
  const bia = newUser('Bia');

  const anaPage = await freshPage(browser);
  await signUp(anaPage, ana);
  await signIn(anaPage, ana);
  await anaPage.goto('/listas');
  await anaPage.getByLabel('Nome da lista').fill('Aniversário');
  await anaPage.getByRole('button', { name: 'Criar lista' }).click();
  await expect(anaPage.getByRole('heading', { name: 'Aniversário' })).toBeVisible();
  await anaPage.getByLabel('Quem pode ver').selectOption('friends');
  await anaPage.getByRole('button', { name: 'Salvar', exact: true }).click();
  await expect(anaPage.getByText('Amigos · ')).toBeVisible();
  await anaPage.getByRole('button', { name: 'Usar descrição pessoal' }).click();
  await anaPage.getByLabel('Nome', { exact: true }).fill('Fone de ouvido');
  await anaPage.getByRole('button', { name: 'Adicionar à lista' }).click();
  await expect(anaPage.getByRole('heading', { name: 'Fone de ouvido' })).toBeVisible();

  await anaPage.goto('/amigos');
  await anaPage.getByRole('button', { name: 'Gerar link de convite' }).click();
  const inviteUrl = await anaPage.getByLabel('Link de convite').inputValue();

  // Bia sees who is inviting, by e-mail, with the advice to check it.
  const biaPage = await freshPage(browser);
  await signUp(biaPage, bia);
  await signIn(biaPage, bia, new URL(inviteUrl).pathname);
  await expect(biaPage.getByText(ana.email)).toBeVisible();
  await expect(biaPage.getByText('Confira quem está convidando')).toBeVisible();
  await expectNoA11yViolations(biaPage);
  await biaPage.getByRole('button', { name: 'Aceitar convite' }).click();
  await expect(biaPage.getByText('Pronto, agora vocês são amigos.')).toBeVisible();

  await biaPage.getByRole('link', { name: 'Amigos', exact: true }).first().click();
  await biaPage.getByRole('link', { name: /Ver listas/ }).click();
  await biaPage.getByRole('link', { name: /Aniversário/ }).click();
  await biaPage.getByText('Outras lojas', { exact: true }).click();
  await expect(biaPage.getByText('Ninguém sugeriu outra loja ainda.')).toBeVisible();
  await expect(biaPage.getByText(/ninguém confere a loja nem o preço/)).toBeVisible();
  await biaPage.getByRole('button', { name: 'Sugerir outra loja' }).click();
  await biaPage.getByLabel('Link do produto').fill('https://www.outraloja.com.br/fone-123');
  await biaPage.getByLabel('Preço que você viu (opcional)').fill('199,90');
  await biaPage.getByRole('button', { name: 'Sugerir link' }).click();

  // The section stays open after sending, now with the count.
  await expect(biaPage.getByText('Outras lojas (1)')).toBeVisible();
  const suggestions = biaPage.getByRole('list', { name: 'Outras lojas' });
  await expect(suggestions.getByRole('strong')).toHaveText('outraloja.com.br');
  await expect(suggestions).toContainText(/R\$\s199,90/);
  await expect(suggestions).toContainText('Sugerido por você');
  await expectNoA11yViolations(biaPage);

  await suggestions.getByRole('button', { name: /Abrir link/ }).click();
  const dialog = biaPage.getByRole('dialog', { name: 'Você vai sair do Wish2Friends' });
  await expect(dialog).toBeVisible();
  await expect(dialog).toContainText('outraloja.com.br');
  await expect(dialog.getByRole('link', { name: /Abrir a loja/ })).toHaveAttribute(
    'href',
    'https://www.outraloja.com.br/fone-123',
  );
  await expectNoA11yViolations(biaPage);
  await dialog.getByRole('button', { name: 'Voltar' }).click();
  await expect(dialog).toBeHidden();

  // Ana sees Bia's suggestion on her own list and removes it.
  await anaPage.goto('/listas');
  await anaPage.getByRole('link', { name: /Aniversário/ }).click();
  await anaPage.getByText('Outras lojas (1)').click();
  const ownerList = anaPage.getByRole('list', { name: 'Outras lojas' });
  await expect(ownerList).toContainText('Sugerido por Bia');
  anaPage.once('dialog', (d) => void d.accept());
  await ownerList.getByRole('button', { name: 'Remover' }).click();
  await expect(anaPage.getByText('Outras lojas', { exact: true })).toBeVisible();
});
