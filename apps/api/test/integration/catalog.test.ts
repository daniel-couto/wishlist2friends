import type { NestFastifyApplication } from '@nestjs/platform-fastify';
import {
  PriceHistorySchema,
  ProductSearchResultSchema,
  SharedWishlistSchema,
  WishlistDetailSchema,
  WishlistItemSchema,
  WishlistSchema,
} from '@w2f/contracts';
import { err, ok } from '@w2f/domain';
import { sql } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { ExtractProductFromUrl } from '../../src/modules/catalog/application/extract-product.js';
import { MatchProduct } from '../../src/modules/catalog/application/match-product.js';
import {
  OFFER_REPOSITORY,
  PRODUCT_REPOSITORY,
  type OfferRepository,
  type ProductRepository,
} from '../../src/modules/catalog/application/ports/catalog-repositories.js';
import { RecentPages } from '../../src/modules/catalog/application/recent-pages.js';
import { RefreshOfferPrices } from '../../src/modules/catalog/application/refresh-offer-prices.js';
import { PriceAlerts } from '../../src/modules/wishlist/wishlist.public.js';
import { DATABASE, type Database } from '../../src/shared/db/database.js';
import { ConsoleMailer } from '../../src/shared/mail/mailers.js';
import { relayOutbox } from '../../src/shared/outbox/outbox-relay.js';
import { TestSession } from '../support/auth-client.js';
import { startDatabase, type TestDatabase } from '../support/database.js';
import { createTestApp } from '../support/http.js';
import { ADMIN_TOKEN, testEnv } from '../support/test-env.js';

let tdb: TestDatabase;
let app: NestFastifyApplication;
let db: Database;
const mailer = new ConsoleMailer();
let ana: TestSession;
let bia: TestSession;
let seq = 0;

const GTIN = '7891234567895';

const newUser = async (name: string) => {
  const s = new TestSession(app);
  await s.signUpVerified(mailer, `${name.toLowerCase()}${++seq}@example.com`, name);
  return s;
};

const createList = async (s: TestSession) => {
  const res = await s.request('POST', '/v1/wishlists', { title: 'Natal', visibility: 'link' });
  return WishlistSchema.parse(res.json());
};

const addItem = async (s: TestSession, listId: string, body: Record<string, unknown>) => {
  const res = await s.request('POST', `/v1/wishlists/${listId}/items`, {
    priceSource: 'json_ld',
    currency: 'BRL',
    ...body,
  });
  expect(res.statusCode).toBe(201);
  return WishlistItemSchema.parse(res.json());
};

/** What POST /v1/extract does after reading a store page. */
const readPage = (url: string, title: string, priceCents: number) =>
  app.get(RecentPages).remember(url, {
    title: { value: title, source: 'json_ld' },
    priceCents: { value: priceCents, source: 'json_ld' },
  });

const search = async (s: TestSession, query: string) => {
  const res = await s.request('POST', '/v1/products/search', { query });
  expect(res.statusCode).toBe(200);
  return ProductSearchResultSchema.parse(res.json()).items;
};

const detail = async (s: TestSession, listId: string) =>
  WishlistDetailSchema.parse((await s.request('GET', `/v1/wishlists/${listId}`)).json());

beforeAll(async () => {
  tdb = await startDatabase();
  app = await createTestApp({ env: testEnv({ DATABASE_URL: tdb.url }), mailer });
  db = app.get<Database>(DATABASE);
  ana = await newUser('Ana');
  bia = await newUser('Bia');
});
afterAll(async () => {
  await app?.close();
  await tdb?.stop();
});

describe('global catalog', () => {
  it('links the same product from two stores by GTIN and shows the best offers', async () => {
    const list = await createList(ana);
    const a = await addItem(ana, list.id, {
      title: 'Air Fryer Mondial 4L 110V',
      url: 'https://www.loja-a.com.br/airfryer',
      priceCents: 39_990,
      gtin: GTIN,
    });
    const otherList = await createList(bia);
    const b = await addItem(bia, otherList.id, {
      title: 'Fritadeira Mondial AF-44',
      url: 'https://www.loja-b.com.br/p/123',
      priceCents: 35_990,
      gtin: `0${GTIN}`,
    });
    expect(a.matchMethod).toBe('new_product');
    expect(b.matchMethod).toBe('gtin');

    const [item] = (await detail(ana, list.id)).items;
    expect(item?.offers.map((o) => [o.storeDomain, o.priceCents])).toEqual([
      ['loja-b.com.br', 35_990],
      ['loja-a.com.br', 39_990],
    ]);

    const shared = SharedWishlistSchema.parse(
      (await new TestSession(app).request('GET', `/v1/shared/${list.shareToken}`)).json(),
    );
    expect(shared.items[0]?.offers).toHaveLength(2);
    // The owner's alert threshold and matching details are private.
    const raw = (await new TestSession(app).request('GET', `/v1/shared/${list.shareToken}`)).json<{
      items: Record<string, unknown>[];
    }>();
    expect(raw.items[0]).not.toHaveProperty('priceAlertBelowCents');
    expect(raw.items[0]).not.toHaveProperty('matchMethod');
  });

  it('suggests a similar title for confirmation, but never a different variant', async () => {
    const readUrl = 'https://www.loja-d.com.br/airfryer';
    readPage(readUrl, 'Air Fryer Mondial 4L 110V', 39_990);
    await addItem(ana, (await createList(ana)).id, {
      title: 'Air Fryer',
      brand: 'Mondial',
      url: readUrl,
      priceCents: 39_990,
    });
    const match = app.get(MatchProduct);
    const facts = (title: string) => ({
      title,
      brand: 'Mondial',
      gtin: null,
      mpn: null,
      imageUrl: null,
    });
    const similar = await match.execute(
      'https://loja-c.com.br/1',
      facts('Fritadeira Air Fryer Mondial 4L 110V Frete Grátis'),
      37_000,
    );
    expect(similar).toMatchObject({ method: 'title_similarity', needsConfirmation: true });
    expect(similar!.confidence).toBeGreaterThanOrEqual(0.55);
    expect(
      await match.execute('https://loja-c.com.br/2', facts('Air Fryer Mondial 4L 220V'), 37_000),
    ).toBeNull();
  });

  it('adds with a confirmed suggestion', async () => {
    const list = await createList(ana);
    const first = await addItem(ana, list.id, {
      title: 'Cafeteira Expresso Oster Prima Latte',
      url: 'https://loja-a.com.br/cafe',
      priceCents: 89_900,
    });
    const productRows = await db.execute<{ product_id: string }>(
      sql`select product_id from offers where id = ${first.offerId}`,
    );
    const productId = productRows.rows[0]!.product_id;
    const second = await addItem(ana, list.id, {
      title: 'Cafeteira Oster Prima Latte Expresso',
      url: 'https://loja-b.com.br/cafe',
      priceCents: 85_000,
      confirmedProductId: productId,
    });
    expect(second.matchMethod).toBe('user_confirmed');
  });
});

describe('product search', () => {
  it('finds products by the start of each word, without accents, and with a typo', async () => {
    const list = await createList(ana);
    const url = 'https://www.loja-a.com.br/liquidificador';
    readPage(url, 'Liquidificador Philips Walita Preto 220V', 25_000);
    await addItem(ana, list.id, { title: 'Meu liquidificador', url, priceCents: 25_000 });

    for (const query of ['liquidif', 'PRÉTO walita', 'liquidificador 220 v', 'liquidifcador']) {
      const [hit] = await search(bia, query);
      expect(hit, query).toMatchObject({
        title: 'Liquidificador Philips Walita Preto 220V',
        url,
        storeDomain: 'loja-a.com.br',
      });
      expect(Object.keys(hit!).sort()).toEqual([
        'brand',
        'imageProxyUrl',
        'imageUrl',
        'productId',
        'storeDomain',
        'title',
        'url',
      ]);
    }
    expect(await search(bia, 'geladeira')).toEqual([]);
    expect(await search(bia, '%% ..')).toEqual([]);
  });

  it('never suggests a personal description, nor text typed over an unread link', async () => {
    const list = await createList(ana);
    await addItem(ana, list.id, { title: 'Remédio da minha mãe' });
    await addItem(ana, list.id, {
      title: 'Remédio controlado do meu pai',
      url: 'https://www.farmacia.com.br/p/9',
      priceCents: 5_000,
    });
    expect(await search(bia, 'remédio')).toEqual([]);
    expect(await search(ana, 'remédio')).toEqual([]);
    const match = await app
      .get(MatchProduct)
      .execute(
        'https://www.outra.com.br/9',
        { title: 'Remédio controlado do pai', brand: null, gtin: null, mpn: null, imageUrl: null },
        5_000,
      );
    expect(match).toBeNull();
  });

  it('adding a suggested product reuses its offer', async () => {
    const url = 'https://www.loja-a.com.br/kindle';
    readPage(url, 'Kindle Paperwhite 16 GB', 79_900);
    const first = await addItem(ana, (await createList(ana)).id, {
      title: 'Kindle Paperwhite 16 GB',
      url,
      priceCents: 79_900,
    });
    const [hit] = await search(bia, 'kindle');
    const second = await addItem(bia, (await createList(bia)).id, {
      title: hit!.title,
      url: hit!.url,
      confirmedProductId: hit!.productId,
    });
    expect(second).toMatchObject({ offerId: first.offerId, matchMethod: 'same_url' });
  });

  it('is for signed-in users and validates the query', async () => {
    const anon = await new TestSession(app).request('POST', '/v1/products/search', {
      query: 'kindle',
    });
    expect(anon.statusCode).toBe(401);
    expect((await ana.request('POST', '/v1/products/search', { query: 'k' })).statusCode).toBe(400);
  });
});

describe('price monitoring and alerts', () => {
  it('refreshes due offers, keeps history, and e-mails an alert once', async () => {
    const list = await createList(ana);
    const item = await addItem(ana, list.id, {
      title: 'Bicicleta Aro 29',
      url: 'https://www.bikes.com.br/aro29',
      priceCents: 200_000,
    });
    const patched = await ana.request('PATCH', `/v1/wishlists/${list.id}/items/${item.id}`, {
      priceAlertBelowCents: 180_000,
    });
    expect(WishlistItemSchema.parse(patched.json()).priceAlertBelowCents).toBe(180_000);

    await db.execute(
      sql`update offers set next_check_at = now() - interval '1 minute' where id = ${item.offerId}`,
    );
    const extract = {
      execute: (url: string) =>
        Promise.resolve(
          url === 'https://www.bikes.com.br/aro29'
            ? ok({
                url,
                storeDomain: 'bikes.com.br',
                extractedAt: new Date(),
                product: {
                  priceCents: { value: 175_000, source: 'json_ld' as const },
                  currency: { value: 'BRL', source: 'json_ld' as const },
                },
              })
            : err({ kind: 'unreachable' as const, detail: 'test' }),
        ),
    } as unknown as ExtractProductFromUrl;
    const job = new RefreshOfferPrices(
      app.get<OfferRepository>(OFFER_REPOSITORY),
      app.get<ProductRepository>(PRODUCT_REPOSITORY),
      extract,
      { now: () => new Date() },
      { next: () => crypto.randomUUID() },
    );
    expect(await job.execute(100)).toMatchObject({ drops: 1 });

    const published: { type: string; payload: unknown }[] = [];
    await relayOutbox(
      db,
      { publish: (type, _id, payload) => Promise.resolve(void published.push({ type, payload })) },
      () => new Date(),
    );
    // Relaying again publishes nothing: rows are marked.
    await relayOutbox(
      db,
      { publish: () => Promise.reject(new Error('should not publish')) },
      () => new Date(),
    );
    const event = published.find((p) => p.type === 'catalog.price_dropped');
    expect(event?.payload).toMatchObject({ fromCents: 200_000, toCents: 175_000, currency: 'BRL' });

    const alerts = app.get(PriceAlerts);
    const before = mailer.sent.length;
    expect(await alerts.handle(event!.payload as never)).toBe(1);
    // Minimal content (ADR-0036): no item name or price in the e-mail.
    expect(mailer.sent.at(-1)?.subject).toBe('Um item da sua lista baixou de preço');
    expect(mailer.sent.at(-1)?.text).not.toMatch(/Bicicleta|R\$/);
    expect(await alerts.handle(event!.payload as never)).toBe(0);
    expect(mailer.sent.length).toBe(before + 1);

    const history = PriceHistorySchema.parse(
      (
        await new TestSession(app).request('GET', `/v1/offers/${item.offerId}/price-history`)
      ).json(),
    );
    expect(history.points.map((p) => p.priceCents)).toEqual([200_000, 175_000]);
  });
});

describe('catalog admin', () => {
  it('requires the admin token', async () => {
    const res = await new TestSession(app).request(
      'POST',
      `/v1/admin/offers/${crypto.randomUUID()}/split`,
    );
    expect(res.statusCode).toBe(401);
  });

  it('merges duplicates and splits a wrong link, keeping items attached to their offers', async () => {
    const list = await createList(ana);
    const x = await addItem(ana, list.id, {
      title: 'Mochila Trilha 40L Azul',
      url: 'https://loja-a.com.br/mochila',
      priceCents: 30_000,
    });
    const y = await addItem(ana, list.id, {
      title: 'Mochila de Trilha 40 L',
      url: 'https://loja-b.com.br/mochila',
      priceCents: 28_000,
    });
    const productOf = async (offerId: string | null) =>
      (
        await db.execute<{ product_id: string }>(
          sql`select product_id from offers where id = ${offerId}`,
        )
      ).rows[0]!.product_id;
    const [px, py] = [await productOf(x.offerId), await productOf(y.offerId)];
    expect(px).not.toBe(py);

    const admin = { 'x-admin-token': ADMIN_TOKEN };
    const merged = await app.inject({
      method: 'POST',
      url: `/v1/admin/products/${py}/merge`,
      headers: admin,
      payload: { intoProductId: px },
    });
    expect(merged.statusCode).toBe(200);
    expect((await detail(ana, list.id)).items.every((i) => i.offers.length === 2)).toBe(true);

    const split = await app.inject({
      method: 'POST',
      url: `/v1/admin/offers/${y.offerId}/split`,
      headers: admin,
    });
    expect(split.statusCode).toBe(200);
    expect((await detail(ana, list.id)).items.every((i) => i.offers.length === 1)).toBe(true);
  });
});
