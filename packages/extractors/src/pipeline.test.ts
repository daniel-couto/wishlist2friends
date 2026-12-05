import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { extractProduct } from './pipeline.js';

const fixture = (name: string) =>
  readFileSync(new URL(`../fixtures/${name}`, import.meta.url), 'utf8');
const values = (r: ReturnType<typeof extractProduct>) =>
  Object.fromEntries(Object.entries(r).map(([k, v]) => [k, (v as { value: unknown }).value]));

describe('extractProduct', () => {
  it('reads Product from a JSON-LD @graph and prefers it over Open Graph', () => {
    const r = extractProduct(
      fixture('json-ld-graph.html'),
      'https://www.loja-exemplo.com.br/fone-xyz-preto/p/123',
    );
    expect(values(r)).toMatchObject({
      title: 'Fone de Ouvido Bluetooth XYZ & Cia Preto',
      imageUrl: 'https://www.loja-exemplo.com.br/img/fone-1.jpg',
      brand: 'XYZ',
      gtin: '07891000100202',
      mpn: 'XYZ-BT-01',
      sku: '123',
      priceCents: 129990,
      currency: 'BRL',
      availability: 'in_stock',
      canonicalUrl: 'https://www.loja-exemplo.com.br/fone-xyz-preto/p/123',
    });
    expect(r.title?.source).toBe('json_ld');
  });

  it('handles AggregateOffer, @type arrays, ImageObject and comma decimals', () => {
    const r = extractProduct(
      fixture('aggregate-offer.html'),
      'https://www.marketplace.com.br/p/cafeteira',
    );
    expect(values(r)).toMatchObject({
      title: 'Cafeteira Expresso 220V',
      imageUrl: 'https://img.marketplace.com.br/cafeteira.webp',
      brand: 'Marca Café',
      gtin: '00036000291452',
      priceCents: 49990,
      currency: 'BRL',
      availability: 'out_of_stock',
    });
  });

  it('uses the first variant of a ProductGroup', () => {
    const r = extractProduct(fixture('product-group.html'), 'https://malhaboa.com.br/camiseta');
    expect(values(r)).toMatchObject({
      title: 'Camiseta Básica - Azul - M',
      brand: 'Malha Boa',
      sku: 'CB-AZ-M',
      priceCents: 5990,
      availability: 'preorder',
    });
  });

  it('falls back to Open Graph when JSON-LD is broken', () => {
    const r = extractProduct(
      fixture('open-graph-only.html'),
      'https://www.livraria.com.br/livro/o-exemplo',
    );
    expect(values(r)).toMatchObject({
      title: 'Livro: O Exemplo',
      imageUrl: 'https://static.livraria.com.br/capa.jpg',
      priceCents: 8990,
      currency: 'BRL',
      availability: 'in_stock',
      brand: 'Editora Teste',
      canonicalUrl: 'https://www.livraria.com.br/livro/o-exemplo',
    });
    expect(r.title?.source).toBe('open_graph');
  });

  it('neutralizes hostile markup', () => {
    const r = extractProduct(fixture('hostile.html'), 'https://loja.com.br/produto');
    const v = values(r);
    expect(v.title).toBe('Produto Seguro');
    expect(v.imageUrl).toBeUndefined(); // data: and javascript: URLs rejected
    expect(v.gtin).toBeUndefined(); // invalid check digit
    expect(v.priceCents).toBeUndefined(); // negative price
    expect(v.currency).toBeUndefined();
    expect(v.canonicalUrl).toBe('https://loja.com.br/produto'); // cross-domain canonical ignored
  });

  it('returns only the normalized page URL for a page without product data', () => {
    const r = extractProduct(
      '<html><body>oi</body></html>',
      'https://x.com.br/a/?utm_source=z#top',
    );
    expect(values(r)).toEqual({ canonicalUrl: 'https://x.com.br/a' });
  });
});
