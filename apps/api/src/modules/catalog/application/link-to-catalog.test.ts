import { describe, expect, it } from 'vitest';
import {
  InMemoryOfferRepository,
  InMemoryProductRepository,
} from '../infrastructure/in-memory-catalog.repositories.js';
import { LinkToCatalog, type LinkInput } from './link-to-catalog.js';
import { RecentPages } from './recent-pages.js';

let n = 0;
const ids = { next: () => `00000000-0000-4000-8000-${String(++n).padStart(12, '0')}` };
let now = new Date('2026-12-05T12:00:00Z');
const clock = { now: () => now };

function setup() {
  const products = new InMemoryProductRepository();
  const offers = new InMemoryOfferRepository();
  const pages = new RecentPages(clock);
  return { products, offers, pages, link: new LinkToCatalog(products, offers, clock, ids, pages) };
}

const input = (
  over: Omit<Partial<LinkInput>, 'facts'> & { facts?: Partial<LinkInput['facts']> } = {},
): LinkInput => ({
  url: 'https://www.loja-a.com.br/p/1',
  storeDomain: 'loja-a.com.br',
  observed: { priceCents: 39_990, currency: 'BRL', availability: 'in_stock', source: 'json_ld' },
  ...over,
  facts: {
    title: 'Air Fryer Mondial 4L 110V',
    brand: 'Mondial',
    gtin: null,
    mpn: null,
    imageUrl: null,
    ...over.facts,
  },
});

describe('LinkToCatalog', () => {
  it('creates a product, an offer and the first price point', async () => {
    const { link, products, offers } = setup();
    const r = await link.execute(input());
    expect(r.method).toBe('new_product');
    expect(products.rows.size).toBe(1);
    expect(offers.rows.get(r.offerId)?.snapshot()).toMatchObject({
      priceCents: 39_990,
      status: 'active',
    });
    expect(offers.pricePointRows).toHaveLength(1);
  });

  it('links another store to the same product by GTIN', async () => {
    const { link, products } = setup();
    const a = await link.execute(input({ facts: { gtin: '7891234567895' } }));
    const b = await link.execute(
      input({
        url: 'https://www.loja-b.com.br/x',
        storeDomain: 'loja-b.com.br',
        facts: { title: 'Fritadeira', gtin: '07891234567895' },
      }),
    );
    expect(b).toMatchObject({ productId: a.productId, method: 'gtin' });
    expect(products.rows.size).toBe(1);
  });

  it('reuses the offer of a URL already known', async () => {
    const { link, offers } = setup();
    const a = await link.execute(input());
    const b = await link.execute(input());
    expect(b).toMatchObject({ offerId: a.offerId, method: 'same_url' });
    expect(offers.rows.size).toBe(1);
  });

  it('records a drop seen when the same URL is added again', async () => {
    const { link, offers } = setup();
    await link.execute(input());
    now = new Date(now.getTime() + 3_600_000);
    await link.execute(
      input({
        observed: {
          priceCents: 34_990,
          currency: 'BRL',
          availability: 'in_stock',
          source: 'json_ld',
        },
      }),
    );
    expect(offers.events).toHaveLength(1);
    expect(offers.events[0]).toMatchObject({
      type: 'catalog.price_dropped',
      payload: { fromCents: 39_990, toCents: 34_990 },
    });
    expect(offers.pricePointRows).toHaveLength(2);
  });

  it('uses a product the user confirmed, and never a variant by itself', async () => {
    const { link } = setup();
    const a = await link.execute(input());
    const confirmed = await link.execute(
      input({
        url: 'https://loja-b.com.br/1',
        storeDomain: 'loja-b.com.br',
        confirmedProductId: a.productId,
      }),
    );
    expect(confirmed).toMatchObject({ productId: a.productId, method: 'user_confirmed' });
    const variant = await link.execute(
      input({
        url: 'https://loja-b.com.br/2',
        storeDomain: 'loja-b.com.br',
        facts: { title: 'Air Fryer Mondial 4L 220V' },
      }),
    );
    expect(variant.productId).not.toBe(a.productId);
  });

  it('lists the product with the store page title, not the text the user typed', async () => {
    const { link, products, pages } = setup();
    pages.remember('https://www.loja-a.com.br/p/1', {
      title: { value: 'Air Fryer Mondial 4L 110V', source: 'json_ld' },
      priceCents: { value: 39_990, source: 'json_ld' },
    });
    const r = await link.execute(input({ facts: { title: 'Fritadeira da minha mãe' } }));
    expect(products.rows.get(r.productId)?.isListed).toBe(true);
    expect(products.rows.get(r.productId)?.snapshot().title).toBe('Air Fryer Mondial 4L 110V');
  });

  it('keeps a product unlisted while no store page was read for it', async () => {
    const { link, products, pages } = setup();
    const r = await link.execute(input({ facts: { title: 'Remédio da minha mãe' } }));
    expect(products.rows.get(r.productId)?.isListed).toBe(false);
    // Someone else pastes the same link and this time the page is read.
    pages.remember('https://www.loja-a.com.br/p/1', {
      title: { value: 'Air Fryer Mondial 4L 110V', source: 'json_ld' },
      gtin: { value: '7891234567895', source: 'json_ld' },
    });
    await link.execute(input());
    expect(products.rows.get(r.productId)?.snapshot().title).toBe('Air Fryer Mondial 4L 110V');
  });

  it('does not treat a price typed by hand as a store observation', async () => {
    const { link, offers } = setup();
    const r = await link.execute(input({ observed: null }));
    expect(offers.rows.get(r.offerId)?.snapshot()).toMatchObject({
      priceCents: null,
      nextCheckAt: now,
    });
    expect(offers.pricePointRows).toHaveLength(0);
  });
});
