import { expect, test, type Browser, type Page } from '@playwright/test';
import { expectNoA11yViolations, newUser, signIn, signUp } from './support';

async function freshPage(browser: Browser) {
  const context = await browser.newContext({ locale: 'pt-BR' });
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  return context.newPage();
}

/** Walks the safety briefing dialog: the screens, one wrong answer, then the right one. */
async function finishBriefing(page: Page, title: RegExp, wrong: string, right: string) {
  const dialog = page.getByRole('dialog', { name: title });
  await expect(dialog).toBeVisible();
  await expect(dialog).toContainText('Etapa 1 de 5');
  await expectNoA11yViolations(page);
  for (let i = 0; i < 4; i++) await dialog.getByRole('button', { name: 'Continuar' }).click();
  await dialog.getByLabel(wrong).check();
  await dialog.getByRole('button', { name: 'Responder' }).click();
  await expect(dialog.getByText('Não é bem assim.')).toBeVisible();
  await dialog.getByLabel(right).check();
  await dialog.getByRole('button', { name: 'Responder' }).click();
  await expect(dialog.getByText('Isso mesmo.')).toBeVisible();
  await expect(dialog).toContainText('não movimenta dinheiro');
  await dialog.getByRole('button', { name: 'Entendi e concordo' }).click();
  await expect(dialog).toBeHidden();
}

test('friends: invite, see a friends-only list, pay a pool by Pix and get it confirmed', async ({
  browser,
}) => {
  const ana = newUser('Ana');
  const bia = newUser('Bia');

  // Ana: Pix details (random key), a friends-only list, an item and a pool.
  const anaPage = await freshPage(browser);
  await signUp(anaPage, ana);
  await signIn(anaPage, ana);
  await anaPage.goto('/conta/pix');
  await anaPage.getByLabel('Chave Pix aleatória').fill('123e4567-e12b-12d1-a456-426655440000');
  await anaPage.getByLabel('Nome do favorecido (para conferência)').fill('Ana Souza');
  await anaPage.getByLabel('Cidade').fill('São Paulo');
  await anaPage.getByRole('button', { name: 'Salvar dados de Pix' }).click();
  await expect(
    anaPage.getByRole('status').filter({ hasText: 'Dados de Pix salvos' }),
  ).toBeVisible();
  await expect(anaPage.getByText('Cadastrada 123***00')).toBeVisible();
  await expectNoA11yViolations(anaPage);

  await anaPage.goto('/listas');
  await anaPage.getByLabel('Nome da lista').fill('Casamento');
  await anaPage.getByRole('button', { name: 'Criar lista' }).click();
  await expect(anaPage.getByRole('heading', { name: 'Casamento' })).toBeVisible();
  await anaPage.getByLabel('Quem pode ver').selectOption('friends');
  await anaPage.getByRole('button', { name: 'Salvar', exact: true }).click();
  await expect(anaPage.getByText('Amigos · ')).toBeVisible();
  await anaPage.getByRole('button', { name: 'Usar descrição pessoal' }).click();
  await anaPage.getByLabel('Nome', { exact: true }).fill('Geladeira');
  await anaPage.getByLabel('Preço').fill('3.000,00');
  await anaPage.getByRole('button', { name: 'Adicionar à lista' }).click();
  await anaPage.getByRole('button', { name: 'Criar vaquinha para este item' }).click();
  await expect(anaPage.getByLabel('Valor da meta (R$)')).toHaveValue('3000,00');
  await anaPage.getByRole('button', { name: 'Criar vaquinha', exact: true }).click();
  await finishBriefing(
    anaPage,
    /Antes de criar a vaquinha/,
    'Aceito, o nome e a foto batem.',
    'Antes de aceitar, confirmo com ela por um contato que eu já tinha.',
  );
  await expect(anaPage.getByText('Ninguém declarou contribuição ainda.')).toBeVisible();

  // Ana invites Bia.
  await anaPage.goto('/amigos');
  await anaPage.getByRole('button', { name: 'Gerar link de convite' }).click();
  const inviteUrl = await anaPage.getByLabel('Link de convite').inputValue();
  expect(inviteUrl).toMatch(/\/convite\/[A-Za-z0-9_-]{16,}$/);
  await expectNoA11yViolations(anaPage);

  // Bia: signs up, accepts, opens Ana's list through friendship.
  const biaPage = await freshPage(browser);
  await signUp(biaPage, bia);
  await signIn(biaPage, bia, new URL(inviteUrl).pathname);
  await expect(biaPage.getByText('Ana convidou você')).toBeVisible();
  await biaPage.getByRole('button', { name: 'Aceitar convite' }).click();
  await expect(biaPage.getByText('Pronto, agora vocês são amigos.')).toBeVisible();
  await biaPage.getByRole('link', { name: 'Amigos', exact: true }).first().click();
  await biaPage.getByRole('link', { name: /Ver listas/ }).click();
  await expect(biaPage.getByRole('heading', { name: 'Listas de Ana' })).toBeVisible();
  await biaPage.getByRole('link', { name: /Casamento/ }).click();
  await expect(biaPage.getByRole('heading', { name: 'Casamento' })).toBeVisible();

  // The Pix key shows only after Bia goes through the contributor briefing.
  const pool = biaPage.getByRole('region', { name: 'Vaquinha' });
  await expect(pool).not.toContainText('123e4567-e12b-12d1-a456-426655440000');
  await pool.getByRole('button', { name: 'Ver cuidados e contribuir' }).click();
  await finishBriefing(
    biaPage,
    /Antes de contribuir/,
    'Pago assim mesmo, o app já conferiu tudo.',
    'Paro e confirmo com o amigo por ligação ou pessoalmente.',
  );

  // The pool shows Ana's Pix, a QR code and the no-intermediation notice.
  await expect(pool.getByRole('img', { name: 'QR Code Pix da vaquinha' })).toBeVisible();
  await expect(pool).toContainText('123e4567-e12b-12d1-a456-426655440000');
  await expect(pool).toContainText('O Wish2Friends não processa nem garante pagamentos');
  await pool.getByRole('button', { name: 'Copiar código Pix (copia e cola)' }).click();
  const copied = await biaPage.evaluate(() => navigator.clipboard.readText());
  expect(copied).toMatch(/^000201.*0014br\.gov\.bcb\.pix.*6304[0-9A-F]{4}$/);
  await expectNoA11yViolations(biaPage);

  await pool.getByRole('button', { name: 'Já paguei: declarar contribuição' }).click();
  await pool.getByLabel('Valor que você pagou (R$)').fill('150,00');
  await pool.getByLabel('Mensagem (opcional)').fill('Felicidades!');
  await pool.getByRole('button', { name: 'Declarar contribuição' }).click();
  await expect(pool.getByText('R$ 150,00 · A confirmar')).toBeVisible();

  // Ana confirms; Bia sees the confirmation.
  await anaPage.goto('/listas');
  await anaPage.getByRole('link', { name: /Casamento/ }).click();
  const ownerPool = anaPage.getByRole('region', { name: 'Vaquinha' });
  await expect(ownerPool).toContainText('Bia');
  await expect(ownerPool).toContainText('Felicidades!');
  await ownerPool.getByRole('button', { name: 'Confirmar recebimento' }).click();
  await expect(ownerPool).toContainText('Confirmada');
  await expect(ownerPool).toContainText(/confirmado R\$\s150,00/);

  await biaPage.reload();
  await expect(
    biaPage.getByRole('region', { name: 'Vaquinha' }).getByText('R$ 150,00 · Confirmada'),
  ).toBeVisible();
});
