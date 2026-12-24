import { expect, test, type Browser } from '@playwright/test';
import { expectNoA11yViolations, newUser, signIn, signUp } from './support';

async function freshPage(browser: Browser) {
  const context = await browser.newContext({ locale: 'pt-BR' });
  return context.newPage();
}

test('bilhete: written in secret, shown to the owner only after delivery', async ({ browser }) => {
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
  await anaPage.goto('/amigos');
  await anaPage.getByRole('button', { name: 'Gerar link de convite' }).click();
  const inviteUrl = await anaPage.getByLabel('Link de convite').inputValue();

  const biaPage = await freshPage(browser);
  await signUp(biaPage, bia);
  await signIn(biaPage, bia, new URL(inviteUrl).pathname);
  await biaPage.getByRole('button', { name: 'Aceitar convite' }).click();
  await expect(biaPage.getByText('Pronto, agora vocês são amigos.')).toBeVisible();
  await biaPage.goto('/amigos');
  await biaPage.getByRole('link', { name: /Ver listas/ }).click();
  await biaPage.getByRole('link', { name: /Desejos/ }).click();
  await biaPage.getByRole('button', { name: 'Vou dar este' }).click();
  await expect(biaPage.getByText('Você reservou')).toBeVisible();

  await biaPage.goto('/presentear/reservas');
  await biaPage.getByRole('button', { name: /Escrever um bilhete/ }).click();
  await biaPage.getByLabel(/Bilhete para Ana/).fill('Veja www.exemplo.com');
  await biaPage.getByRole('button', { name: 'Guardar bilhete' }).click();
  await expect(biaPage.getByText('O bilhete não pode ter links.')).toBeVisible();
  await expectNoA11yViolations(biaPage);
  await biaPage.getByLabel(/Bilhete para Ana/).fill('Vi e lembrei de você.');
  await biaPage.getByRole('button', { name: 'Guardar bilhete' }).click();
  await expect(biaPage.getByText('Vi e lembrei de você.')).toBeVisible();
  await expect(biaPage.getByRole('button', { name: /Já entreguei/ })).toBeHidden();

  await anaPage.goto('/listas');
  await expect(anaPage.getByRole('link', { name: /Desejos/ })).toBeVisible();
  await expect(anaPage.getByText('Vi e lembrei de você.')).toBeHidden();

  await biaPage.getByRole('button', { name: /Já comprei/ }).click();
  await expect(biaPage.getByRole('list', { name: 'Já comprei' })).toBeVisible();
  await expectNoA11yViolations(biaPage);
  biaPage.once('dialog', (d) => void d.accept());
  await biaPage.getByRole('button', { name: /Já entreguei/ }).click();
  await expect(biaPage.getByText(/Presente e bilhete entregues em/)).toBeVisible();

  await anaPage.reload();
  const received = anaPage.getByRole('list', { name: 'Bilhetes que vieram com presentes' });
  await expect(received).toContainText('Vi e lembrei de você.');
  await expect(received).toContainText('Bia, com “Caneca azul”');
  await expectNoA11yViolations(anaPage);
  await received.getByRole('button', { name: 'Denunciar bilhete' }).click();
  await received.getByRole('button', { name: 'Enviar denúncia' }).click();
  await expect(received).toContainText('Obrigado. Vamos analisar a denúncia.');
  anaPage.once('dialog', (d) => void d.accept());
  await received.getByRole('button', { name: /Apagar/ }).click();
  await expect(received).toBeHidden();
});
