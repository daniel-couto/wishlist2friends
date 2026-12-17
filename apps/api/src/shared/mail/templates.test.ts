import { describe, expect, it } from 'vitest';
import { escapeHtml, renderEmail } from './templates.js';

const siteUrl = 'https://wish2friends.com.br';
const base = {
  to: 'ana@example.com',
  subject: 'Redefinir sua senha no Wish2Friends',
  preview: 'Use o botão para criar uma nova senha.',
  greeting: 'Olá!',
  intro: ['Recebemos um pedido.'],
  action: {
    label: 'Criar nova senha',
    url: 'https://wish2friends.com.br/api/auth/reset?token=a&b=<x>',
  },
  outro: ['Se não foi você, ignore.'],
  reason: 'Você recebeu este e-mail porque pediu.',
};

describe('renderEmail', () => {
  it('sends the same words in both parts and keeps the action as the first URL of the text', () => {
    const mail = renderEmail(base, siteUrl);
    expect(mail.text.match(/https?:\/\/\S+/)?.[0]).toBe(base.action.url);
    for (const words of ['Recebemos um pedido.', 'Se não foi você, ignore.', base.reason]) {
      expect(mail.text).toContain(words);
      expect(mail.html).toContain(escapeHtml(words));
    }
    expect(mail.text.indexOf('Recebemos')).toBeLessThan(mail.text.indexOf(base.action.url));
    expect(mail.text.indexOf(base.action.url)).toBeLessThan(mail.text.indexOf('Se não foi'));
  });

  it('shows the visible link equal to its target and escapes it', () => {
    const html = renderEmail(base, siteUrl).html;
    const escaped = escapeHtml(base.action.url);
    expect(html).toContain(`href="${escaped}"`);
    expect(html).toContain(`>${escaped}</a>`);
    expect(html).not.toContain('<x>');
  });

  it('loads nothing remote and carries no tracking', () => {
    const html = renderEmail(base, siteUrl).html;
    expect(html).not.toMatch(/<img|<link|url\(|@import|<script/i);
    const hrefs = [...html.matchAll(/href="([^"]+)"/g)].map((m) => m[1]);
    expect(new Set(hrefs)).toEqual(new Set([escapeHtml(base.action.url), siteUrl]));
  });

  it('works without an action', () => {
    const mail = renderEmail({ ...base, action: undefined }, siteUrl);
    expect(mail.text).not.toContain('Criar nova senha');
    expect(mail.html).not.toContain('Se o botão não funcionar');
  });
});
