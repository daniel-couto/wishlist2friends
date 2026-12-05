import { describe, expect, it } from 'vitest';
import { parseStoreDomain } from './store-domain.js';

describe('parseStoreDomain', () => {
  it.each([
    ['loja.com.br', 'loja.com.br'],
    ['  WWW.Loja.com.br ', 'loja.com.br'],
    ['https://www.mercadolivre.com.br/produto/123?x=1', 'mercadolivre.com.br'],
    ['http://Amazon.com.br.', 'amazon.com.br'],
  ])('normalizes %s', (raw, expected) => {
    const r = parseStoreDomain(raw);
    expect(r.ok && r.value).toBe(expected);
  });

  it.each(['localhost', '127.0.0.1', '', 'http://', '-bad-.com', 'a..com'])('rejects %s', (raw) => {
    expect(parseStoreDomain(raw).ok).toBe(false);
  });
});
