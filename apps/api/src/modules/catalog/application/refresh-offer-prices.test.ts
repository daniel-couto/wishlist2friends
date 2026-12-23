import { err, ok } from '@w2f/domain';
import { describe, expect, it } from 'vitest';
import { Offer } from '../domain/offer.js';
import { Product } from '../domain/product.js';
import {
  InMemoryOfferRepository,
  InMemoryProductRepository,
} from '../infrastructure/in-memory-catalog.repositories.js';
import type { ExtractProductFromUrl } from './extract-product.js';
import { RefreshOfferPrices } from './refresh-offer-prices.js';

const t0 = new Date('2026-12-05T12:00:00Z');
const tomorrow = new Date(t0.getTime() + 25 * 3_600_000);
let n = 0;
const ids = { next: () => `id-${++n}` };

function offer(id: string, url: string, priceCents: number) {
  return Offer.create(
    { id, productId: 'p1', storeDomain: new URL(url).hostname, url },
    { priceCents, currency: 'BRL', availability: 'in_stock', source: 'json_ld' },
    t0,
    0.5,
  );
}

function extractor(byUrl: Record<string, Awaited<ReturnType<ExtractProductFromUrl['execute']>>>) {
  return {
    execute: (url: string) => Promise.resolve(byUrl[url]!),
  } as unknown as ExtractProductFromUrl;
}

const page = (url: string, priceCents: number) =>
  ok({
    url,
    storeDomain: new URL(url).hostname,
    extractedAt: tomorrow,
    product: {
      priceCents: { value: priceCents, source: 'json_ld' as const },
      currency: { value: 'BRL', source: 'json_ld' as const },
    },
  });

describe('RefreshOfferPrices', () => {
  it('updates due offers, records changes and publishes drops through the outbox', async () => {
    const offers = new InMemoryOfferRepository();
    await offers.save(offer('a', 'https://a.com.br/1', 10_000));
    await offers.save(offer('b', 'https://b.com.br/1', 5_000));
    await offers.save(offer('c', 'https://c.com.br/1', 7_000));
    const job = new RefreshOfferPrices(
      offers,
      new InMemoryProductRepository(),
      extractor({
        'https://a.com.br/1': page('https://a.com.br/1', 8_000),
        'https://b.com.br/1': page('https://b.com.br/1', 5_000),
        'https://c.com.br/1': err({ kind: 'robots_disallowed' }),
      }),
      { now: () => tomorrow },
      ids,
    );

    const report = await job.execute(10);

    expect(report).toMatchObject({ checked: 3, updated: 2, failed: 1, drops: 1 });
    expect(report.byDomain['c.com.br']).toEqual({ ok: 0, failed: 1 });
    expect(offers.events.map((e) => e.payload)).toEqual([
      { offerId: 'a', productId: 'p1', fromCents: 10_000, toCents: 8_000, currency: 'BRL' },
    ]);
    // Unchanged price: no new point; changed price: one new point.
    expect(offers.pricePointRows.map((p) => p.offerId)).toEqual(['a']);
    expect((await offers.findById('c'))?.snapshot().status).toBe('unmonitorable');
  });

  it('lists a product known only by typed text once its store page is read', async () => {
    const offers = new InMemoryOfferRepository();
    const products = new InMemoryProductRepository();
    await offers.save(offer('a', 'https://a.com.br/1', 10_000));
    await products.save(
      Product.create(
        'p1',
        { title: 'Texto pessoal', brand: null, gtin: null, mpn: null, imageUrl: null },
        t0,
      ),
    );
    const read = page('https://a.com.br/1', 10_000);
    const job = new RefreshOfferPrices(
      offers,
      products,
      extractor({
        'https://a.com.br/1': ok({
          ...read.value,
          product: {
            ...read.value.product,
            title: { value: 'Kindle 16 GB', source: 'json_ld' as const },
          },
        }),
      }),
      { now: () => tomorrow },
      ids,
    );
    await job.execute(10);
    const saved = await products.findById('p1');
    expect(saved?.isListed).toBe(true);
    expect(saved?.snapshot().title).toBe('Kindle 16 GB');
  });

  it('leaves offers due when our own per-domain limiter says "not now"', async () => {
    const offers = new InMemoryOfferRepository();
    await offers.save(offer('a', 'https://a.com.br/1', 10_000));
    const job = new RefreshOfferPrices(
      offers,
      new InMemoryProductRepository(),
      extractor({ 'https://a.com.br/1': err({ kind: 'rate_limited' }) }),
      { now: () => tomorrow },
      ids,
    );
    expect(await job.execute(10)).toMatchObject({ skipped: 1, failed: 0 });
    expect((await offers.listDue(tomorrow, 10)).map((o) => o.id)).toEqual(['a']);
  });
});
