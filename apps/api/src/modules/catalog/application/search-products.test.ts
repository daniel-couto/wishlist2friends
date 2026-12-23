import { describe, expect, it } from 'vitest';
import { Offer } from '../domain/offer.js';
import { Product } from '../domain/product.js';
import {
  InMemoryOfferRepository,
  InMemoryProductRepository,
} from '../infrastructure/in-memory-catalog.repositories.js';
import { SearchProducts } from './search-products.js';

const now = new Date('2026-12-23T12:00:00Z');
const facts = { title: 'Kindle 16 GB', brand: null, gtin: null, mpn: null, imageUrl: null };

async function setup(prices: Record<string, number | null>, unmonitorable: string[] = []) {
  const products = new InMemoryProductRepository();
  const offers = new InMemoryOfferRepository();
  const product = Product.create('p1', facts, now);
  product.list(facts, now);
  await products.save(product);
  for (const [id, priceCents] of Object.entries(prices)) {
    const offer = Offer.create(
      { id, productId: 'p1', storeDomain: `${id}.com`, url: `https://${id}.com/1` },
      priceCents === null
        ? null
        : { priceCents, currency: 'BRL', availability: 'in_stock', source: 'json_ld' },
      now,
    );
    if (unmonitorable.includes(id)) offer.recordFailure('robots_disallowed', true, now);
    await offers.save(offer);
  }
  return new SearchProducts(products, offers);
}

describe('SearchProducts', () => {
  it('suggests the cheapest store we can still read', async () => {
    const search = await setup({ blocked: 100, unread: null, dear: 900, cheap: 500 }, ['blocked']);
    expect((await search.execute('kindle')).map((s) => s.offer.id)).toEqual(['cheap']);
  });

  it('leaves out products without a store and queries with nothing to search for', async () => {
    expect(await (await setup({})).execute('kindle')).toEqual([]);
    expect(await (await setup({ a: 1 })).execute('!')).toEqual([]);
  });
});
