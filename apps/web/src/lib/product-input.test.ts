import { describe, expect, it } from 'vitest';
import { linkIn } from './product-input';

describe('linkIn', () => {
  it.each([
    ['https://www.loja.com.br/p/1', 'https://www.loja.com.br/p/1'],
    ['  http://loja.com/p?a=1&b=2 ', 'http://loja.com/p?a=1&b=2'],
    ['www.loja.com.br/p/1', 'https://www.loja.com.br/p/1'],
    ['loja.com.br/p/1', 'https://loja.com.br/p/1'],
    ['Olha que legal! https://loja.com/p/1 no app da Loja', 'https://loja.com/p/1'],
  ])('finds the link in %j', (text, link) => {
    expect(linkIn(text)).toBe(link);
  });

  it.each(['cafeteira', 'air fryer 1.5l', 'cabo usb-c 3.0/2.0', 'Sra. Ana', ''])(
    'reads %j as a product name',
    (text) => {
      expect(linkIn(text)).toBeNull();
    },
  );
});
