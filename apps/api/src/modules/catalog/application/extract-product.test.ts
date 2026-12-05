import { err, ok } from '@w2f/domain';
import { describe, expect, it } from 'vitest';
import { InMemoryStoreRepository } from '../infrastructure/in-memory-store.repository.js';
import type { StoreDomain } from '../domain/store-domain.js';
import { Store } from '../domain/store.js';
import { ExtractProductFromUrl } from './extract-product.js';
import type { ProductPageFetcher } from './ports/product-page-fetcher.js';

const clock = { now: () => new Date('2026-12-05T10:00:00Z') };
const html = `<script type="application/ld+json">{"@type":"Product","name":"Panela","offers":{"price":"199.90","priceCurrency":"BRL"}}</script>`;

const fetcherReturning = (finalUrl: string, calls: string[] = []): ProductPageFetcher => ({
  fetch: (url) => {
    calls.push(url);
    return Promise.resolve(ok({ finalUrl, html }));
  },
});

describe('ExtractProductFromUrl', () => {
  it('normalizes the URL before fetching and returns the preview', async () => {
    const calls: string[] = [];
    const useCase = new ExtractProductFromUrl(
      fetcherReturning('https://loja.com.br/panela', calls),
      new InMemoryStoreRepository(),
      clock,
    );
    const r = await useCase.execute('https://loja.com.br/panela?utm_source=x#top');
    expect(calls).toEqual(['https://loja.com.br/panela']);
    expect(r.ok && r.value.product.title?.value).toBe('Panela');
    expect(r.ok && r.value.storeDomain).toBe('loja.com.br');
  });

  it('does not fetch stores whose collection is disabled', async () => {
    const stores = new InMemoryStoreRepository();
    const store = Store.register({
      id: 's1',
      domain: 'bloqueada.com.br' as StoreDomain,
      name: 'B',
      collectionPolicy: 'disabled',
      now: new Date(),
    });
    await stores.insert(store);
    const calls: string[] = [];
    const r = await new ExtractProductFromUrl(fetcherReturning('x', calls), stores, clock).execute(
      'https://www.bloqueada.com.br/p/1',
    );
    expect(r).toEqual(err({ kind: 'collection_disabled', storeDomain: 'bloqueada.com.br' }));
    expect(calls).toHaveLength(0);
  });

  it.each(['javascript:alert(1)', 'https://localhost/x', 'nada'])('rejects %s', async (raw) => {
    const r = await new ExtractProductFromUrl(
      fetcherReturning('x'),
      new InMemoryStoreRepository(),
      clock,
    ).execute(raw);
    expect(r).toEqual(err({ kind: 'invalid_url' }));
  });

  it('passes fetch failures through', async () => {
    const failing: ProductPageFetcher = {
      fetch: () => Promise.resolve(err({ kind: 'robots_disallowed' as const })),
    };
    const r = await new ExtractProductFromUrl(
      failing,
      new InMemoryStoreRepository(),
      clock,
    ).execute('https://loja.com.br/p');
    expect(r).toEqual(err({ kind: 'robots_disallowed' }));
  });
});
