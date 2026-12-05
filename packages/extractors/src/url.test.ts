import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { normalizeProductUrl, storeDomainOf } from './url.js';

describe('normalizeProductUrl', () => {
  it.each([
    [
      'https://www.amazon.com.br/dp/B0TEST1234/ref=sr_1_1?tag=afiliado-20&th=1&psc=1&qid=123',
      'https://www.amazon.com.br/dp/B0TEST1234/ref=sr_1_1',
    ],
    [
      'https://loja.com.br/p/1?utm_source=g&utm_medium=cpc&cor=azul#reviews',
      'https://loja.com.br/p/1?cor=azul',
    ],
    ['HTTPS://Loja.COM.br:443/p/1/?b=2&a=1&gclid=x', 'https://loja.com.br/p/1?a=1&b=2'],
    ['http://loja.com.br:80/', 'http://loja.com.br/'],
  ])('%s', (raw, expected) => {
    expect(normalizeProductUrl(raw)).toBe(expected);
  });

  it.each([
    'ftp://loja.com.br/x',
    'javascript:alert(1)',
    'not a url',
    'https://user:pw@loja.com.br/',
  ])('rejects %s', (raw) => {
    expect(normalizeProductUrl(raw)).toBeNull();
  });

  it('is idempotent (property)', () => {
    fc.assert(
      fc.property(fc.webUrl({ withQueryParameters: true, withFragments: true }), (url) => {
        const once = normalizeProductUrl(url);
        return once === null || normalizeProductUrl(once) === once;
      }),
    );
  });

  it('never keeps utm_* parameters (property)', () => {
    fc.assert(
      fc.property(fc.webUrl(), fc.string({ minLength: 1, maxLength: 8 }), (url, value) => {
        const u = new URL(url);
        u.searchParams.set('utm_campaign', value);
        return !normalizeProductUrl(u.toString())?.includes('utm_');
      }),
    );
  });
});

describe('storeDomainOf', () => {
  it('drops www and lower-cases', () => {
    expect(storeDomainOf('https://WWW.Loja.com.br/x')).toBe('loja.com.br');
  });
});
