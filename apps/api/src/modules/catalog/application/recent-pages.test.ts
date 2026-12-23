import { describe, expect, it } from 'vitest';
import { listingFrom, RecentPages } from './recent-pages.js';

const title = { value: ' Kindle 16 GB ', source: 'open_graph' as const };
const price = { value: 49_900, source: 'json_ld' as const };

describe('listingFrom', () => {
  it('accepts a page with a title and a price or a valid GTIN', () => {
    expect(listingFrom({ title, priceCents: price })?.title).toBe('Kindle 16 GB');
    const gtin = { value: '7891234567895', source: 'json_ld' as const };
    expect(listingFrom({ title, gtin })).not.toBeNull();
  });

  it('refuses pages that do not look like a product (a shared document, a home page)', () => {
    expect(listingFrom({ title: { value: 'Exames da mãe', source: 'open_graph' } })).toBeNull();
    expect(listingFrom({ title, gtin: { value: '123', source: 'json_ld' } })).toBeNull();
    expect(listingFrom({ priceCents: price })).toBeNull();
    expect(
      listingFrom({ title: { ...title, value: 'x'.repeat(201) }, priceCents: price }),
    ).toBeNull();
  });
});

describe('RecentPages', () => {
  it('remembers a reading by normalized URL, for 30 minutes', () => {
    let now = new Date('2026-12-23T12:00:00Z');
    const pages = new RecentPages({ now: () => now });
    pages.remember('https://loja.com.br/kindle?utm_source=x', { title, priceCents: price });
    expect(pages.listingOf('https://loja.com.br/kindle')?.title).toBe('Kindle 16 GB');
    expect(pages.listingOf('https://loja.com.br/outro')).toBeNull();
    now = new Date(now.getTime() + 31 * 60_000);
    expect(pages.listingOf('https://loja.com.br/kindle')).toBeNull();
  });

  it('drops the oldest reading when full', () => {
    const pages = new RecentPages({ now: () => new Date() }, 2);
    for (const n of [1, 2, 3]) {
      pages.remember(`https://loja.com.br/${n}`, { title, priceCents: price });
    }
    expect(pages.listingOf('https://loja.com.br/1')).toBeNull();
    expect(pages.listingOf('https://loja.com.br/3')).not.toBeNull();
  });
});
