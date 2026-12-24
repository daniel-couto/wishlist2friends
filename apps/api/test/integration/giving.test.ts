import type { NestFastifyApplication } from '@nestjs/platform-fastify';
import {
  FriendInviteSchema,
  GiftIdeaListSchema,
  WishlistItemSchema,
  WishlistSchema,
} from '@w2f/contracts';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { ConsoleMailer } from '../../src/shared/mail/mailers.js';
import { TestSession } from '../support/auth-client.js';
import { startDatabase, type TestDatabase } from '../support/database.js';
import { createTestApp } from '../support/http.js';
import { testEnv } from '../support/test-env.js';

let tdb: TestDatabase;
let app: NestFastifyApplication;
const mailer = new ConsoleMailer();
let seq = 0;

const newUser = async (name: string) => {
  const session = new TestSession(app);
  const { id } = await session.signUpVerified(
    mailer,
    `${name.toLowerCase()}${++seq}@example.com`,
    name,
  );
  return Object.assign(session, { id });
};

const befriend = async (a: TestSession, b: TestSession) => {
  const invite = FriendInviteSchema.parse((await a.request('POST', '/v1/friends/invites')).json());
  await b.request('POST', `/v1/friends/invites/${invite.token}/accept`);
};

const newList = async (owner: TestSession, visibility: 'private' | 'friends' | 'link') =>
  WishlistSchema.parse(
    (await owner.request('POST', '/v1/wishlists', { title: 'Desejos', visibility })).json(),
  );

const addItem = async (
  owner: TestSession,
  listId: string,
  title: string,
  priceCents: number | null,
  extra: Record<string, unknown> = {},
) =>
  WishlistItemSchema.parse(
    (
      await owner.request('POST', `/v1/wishlists/${listId}/items`, {
        title,
        ...(priceCents === null ? {} : { priceCents, currency: 'BRL' }),
        ...extra,
      })
    ).json(),
  );

const reserve = (who: TestSession, listId: string, itemId: string, quantity = 1) =>
  who.request('PUT', `/v1/friend-wishlists/${listId}/items/${itemId}/reservation`, { quantity });

const ideas = async (who: TestSession, maxCents: number) =>
  GiftIdeaListSchema.parse((await who.request('GET', `/v1/gift-ideas?maxCents=${maxCents}`)).json())
    .items;
const titles = (items: { title: string }[]) => items.map((i) => i.title).sort();

/** Another store selling the same product as the item, at this price. */
const cheaperOffer = (itemId: string, url: string, priceCents: number, availability: string) =>
  tdb.pool.query(
    `insert into offers (id, product_id, store_domain, url, price_cents, currency, availability,
       price_source, status, last_checked_at, next_check_at, created_at, updated_at)
     select gen_random_uuid(), o.product_id, 'barata.com.br', $2, $3, 'BRL', $4, 'json_ld', 'active',
       now(), now() + interval '1 day', now(), now()
     from wishlist_items i join offers o on o.id = i.offer_id where i.id = $1`,
    [itemId, url, priceCents, availability],
  );

beforeAll(async () => {
  tdb = await startDatabase();
  app = await createTestApp({ env: testEnv({ DATABASE_URL: tdb.url }), mailer });
});
afterAll(async () => {
  await app?.close();
  await tdb?.stop();
});

describe('Mimos até R$ X', () => {
  it('needs a session and a sensible budget', async () => {
    expect(
      (await new TestSession(app).request('GET', '/v1/gift-ideas?maxCents=5000')).statusCode,
    ).toBe(401);
    const ana = await newUser('Ana');
    for (const query of ['', '?maxCents=0', '?maxCents=abc', '?maxCents=10.5']) {
      expect((await ana.request('GET', `/v1/gift-ideas${query}`)).statusCode).toBe(400);
    }
  });

  it("shows friends' visible items within the budget, and nobody else's", async () => {
    const [ana, bia, stranger] = [
      await newUser('Ana'),
      await newUser('Bia'),
      await newUser('Davi'),
    ];
    await befriend(ana, bia);
    const [shared, linked, hidden, theirs, own] = [
      await newList(ana, 'friends'),
      await newList(ana, 'link'),
      await newList(ana, 'private'),
      await newList(stranger, 'link'),
      await newList(bia, 'friends'),
    ];
    await addItem(ana, shared.id, 'Caneca', 5000);
    await addItem(ana, shared.id, 'Cara demais', 5001);
    await addItem(ana, shared.id, 'Sem preço', null);
    await addItem(ana, shared.id, 'Em dólar', 1000, { currency: 'USD' });
    await addItem(ana, linked.id, 'Meia', 2000);
    await addItem(ana, hidden.id, 'Segredo', 1000);
    await addItem(stranger, theirs.id, 'De estranho', 1000);
    await addItem(bia, own.id, 'Meu mesmo', 1000);

    const found = await ideas(bia, 5000);
    expect(titles(found)).toEqual(['Caneca', 'Meia']);
    expect(found.find((i) => i.title === 'Caneca')).toMatchObject({
      friendName: 'Ana',
      listTitle: 'Desejos',
      wishlistId: shared.id,
      price: { cents: 5000, currency: 'BRL', url: null, checkedAt: null },
    });
    // Same day, same order.
    expect(await ideas(bia, 5000)).toEqual(found);

    await bia.request('DELETE', `/v1/friends/${ana.id}`);
    expect(await ideas(bia, 5000)).toEqual([]);
  });

  it('leaves out what is fully reserved or already reserved by the viewer', async () => {
    const [ana, bia, caio] = [await newUser('Ana'), await newUser('Bia'), await newUser('Caio')];
    await befriend(ana, bia);
    await befriend(ana, caio);
    const list = await newList(ana, 'friends');
    const one = await addItem(ana, list.id, 'Um só', 1000);
    const pair = await addItem(ana, list.id, 'Dois', 1000, { desiredQuantity: 2 });
    expect((await reserve(caio, list.id, one.id)).statusCode).toBe(204);
    expect((await reserve(caio, list.id, pair.id)).statusCode).toBe(204);
    expect(await ideas(bia, 5000)).toMatchObject([
      { title: 'Dois', desiredQuantity: 2, reservedQuantity: 1 },
    ]);
    expect(await ideas(caio, 5000)).toEqual([]);
  });

  it('uses the cheapest offer in stock, and says where', async () => {
    const [ana, bia] = [await newUser('Ana'), await newUser('Bia')];
    await befriend(ana, bia);
    const list = await newList(ana, 'friends');
    const item = await addItem(ana, list.id, 'Livro', 9000, {
      url: 'https://cara.com.br/livro',
      priceSource: 'json_ld',
    });
    expect(await ideas(bia, 5000)).toEqual([]);
    await cheaperOffer(item.id, 'https://barata.com.br/esgotado', 3000, 'out_of_stock');
    expect(await ideas(bia, 5000)).toEqual([]);
    await cheaperOffer(item.id, 'https://barata.com.br/livro', 4500, 'in_stock');
    const [found] = await ideas(bia, 5000);
    expect(found?.price).toMatchObject({
      cents: 4500,
      url: 'https://barata.com.br/livro',
      storeDomain: 'barata.com.br',
    });
    expect(found?.price?.checkedAt).not.toBeNull();
  });

  it('does not let one long list take the whole page', async () => {
    const [ana, bia, caio] = [await newUser('Ana'), await newUser('Bia'), await newUser('Caio')];
    await befriend(ana, bia);
    await befriend(caio, bia);
    const long = await newList(ana, 'friends');
    for (let n = 0; n < 8; n++) await addItem(ana, long.id, `Item ${n}`, 1000);
    await addItem(caio, (await newList(caio, 'friends')).id, 'Único', 1000);
    const found = await ideas(bia, 5000);
    expect(found.filter((i) => i.friendName === 'Ana')).toHaveLength(5);
    expect(titles(found)).toContain('Único');
  });
});
