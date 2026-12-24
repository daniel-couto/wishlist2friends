import type { NestFastifyApplication } from '@nestjs/platform-fastify';
import {
  FriendInviteSchema,
  GiftIdeaListSchema,
  GiftNoticesSchema,
  PriceDropListSchema,
  WishlistItemSchema,
  WeeklyWishSchema,
  WishlistSchema,
} from '@w2f/contracts';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { GiftNotices } from '../../src/modules/giving/giving.public.js';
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

const drops = async (who: TestSession) =>
  PriceDropListSchema.parse((await who.request('GET', '/v1/price-drops')).json()).items;

const turnOn = (who: TestSession, priceDrops = true, weeklyWish = false) =>
  who.request('PUT', '/v1/gift-notices', { priceDrops, weeklyWish });

const weekly = async (who: TestSession) =>
  WeeklyWishSchema.parse((await who.request('GET', '/v1/weekly-wish')).json()).item;

const productOf = async (itemId: string): Promise<{ offerId: string; productId: string }> => {
  const { rows } = await tdb.pool.query<{ offerId: string; productId: string }>(
    `select o.id as "offerId", o.product_id as "productId"
     from wishlist_items i join offers o on o.id = i.offer_id where i.id = $1`,
    [itemId],
  );
  return rows[0]!;
};

/** A store item whose offer cost `before` ten days ago and costs `now` since an hour ago. */
const droppedItem = async (
  owner: TestSession,
  listId: string,
  title: string,
  before: number,
  now: number,
) => {
  const item = await addItem(owner, listId, title, before, {
    url: `https://loja${++seq}.com.br/${seq}`,
    priceSource: 'json_ld',
  });
  const { offerId, productId } = await productOf(item.id);
  await tdb.pool.query('delete from price_points where offer_id = $1', [offerId]);
  await tdb.pool.query(
    `insert into price_points (id, offer_id, price_cents, currency, availability, source, captured_at)
     values (gen_random_uuid(), $1, $2, 'BRL', 'in_stock', 'json_ld', now() - interval '10 days'),
            (gen_random_uuid(), $1, $3, 'BRL', 'in_stock', 'json_ld', now() - interval '1 hour')`,
    [offerId, before, now],
  );
  await tdb.pool.query(
    `update offers set price_cents = $2, currency = 'BRL', availability = 'in_stock',
       last_checked_at = now() where id = $1`,
    [offerId, now],
  );
  return { ...item, productId };
};

const mailsTo = async (who: { id: string }) => {
  const { rows } = await tdb.pool.query<{ email: string }>(
    'select email from users where id = $1',
    [who.id],
  );
  return mailer.sent.filter((m) => m.to === rows[0]!.email && /baixou de preço/.test(m.subject));
};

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

describe('Baixaram de preço', () => {
  it("shows friends' items at least 5% cheaper than a week ago", async () => {
    const [ana, bia, davi] = [await newUser('Ana'), await newUser('Bia'), await newUser('Davi')];
    await befriend(ana, bia);
    const list = await newList(ana, 'friends');
    const hidden = await newList(ana, 'private');
    const book = await droppedItem(ana, list.id, 'Livro', 10_000, 8000);
    await droppedItem(ana, list.id, 'Quase igual', 10_000, 9600);
    await droppedItem(ana, list.id, 'Subiu', 5000, 6000);
    await droppedItem(ana, hidden.id, 'Segredo', 10_000, 1000);
    await addItem(ana, list.id, 'Digitado', 1000);

    expect(await drops(bia)).toMatchObject([
      { title: 'Livro', fromCents: 10_000, price: { cents: 8000 }, mine: false },
    ]);
    expect(await drops(davi)).toEqual([]);
    expect(await drops(ana)).toEqual([]);

    // Another store that was already cheaper last week: the best price did not fall.
    await cheaperOffer(book.id, `https://barata.com.br/${++seq}`, 7900, 'in_stock');
    await tdb.pool.query(
      `insert into price_points (id, offer_id, price_cents, currency, availability, source, captured_at)
       select gen_random_uuid(), id, 7900, 'BRL', 'in_stock', 'json_ld', now() - interval '1 day'
       from offers where product_id = $1 and store_domain = 'barata.com.br'`,
      [book.productId],
    );
    expect(await drops(bia)).toEqual([]);
  });

  it('keeps showing what the viewer reserved until it is bought, but not what others took', async () => {
    const [ana, bia, caio] = [await newUser('Ana'), await newUser('Bia'), await newUser('Caio')];
    await befriend(ana, bia);
    await befriend(ana, caio);
    const list = await newList(ana, 'friends');
    const item = await droppedItem(ana, list.id, 'Jogo', 10_000, 7000);
    await reserve(bia, list.id, item.id);
    expect(await drops(bia)).toMatchObject([{ title: 'Jogo', mine: true }]);
    expect(await drops(caio)).toEqual([]);
    await bia.request('PUT', `/v1/reservations/${item.id}/purchased`, { purchased: true });
    expect(await drops(bia)).toEqual([]);
  });

  it('e-mails only people who asked, once a day, without saying what or whose', async () => {
    const [ana, bia, caio, davi] = [
      await newUser('Ana'),
      await newUser('Bia'),
      await newUser('Caio'),
      await newUser('Davi'),
    ];
    await befriend(ana, bia);
    await befriend(ana, caio);
    expect(GiftNoticesSchema.parse((await bia.request('GET', '/v1/gift-notices')).json())).toEqual({
      priceDrops: false,
      weeklyWish: false,
    });
    for (const who of [ana, bia, davi]) expect((await turnOn(who)).statusCode).toBe(204);
    const list = await newList(ana, 'friends');
    const item = await droppedItem(ana, list.id, 'Violão azul', 10_000, 7000);

    const notices = app.get(GiftNotices);
    expect(await notices.priceDropped(item.productId)).toBe(1);
    expect(await notices.priceDropped(item.productId)).toBe(0);
    const [mail] = await mailsTo(bia);
    expect(mail?.text).toContain('/presentear');
    expect(`${mail?.subject}${mail?.text}${mail?.html}`).not.toMatch(/Violão|Ana|Bia|70,00/);
    // Not the owner, not a friend with the notice off, not a stranger.
    for (const who of [ana, caio, davi]) expect(await mailsTo(who)).toEqual([]);

    const dayBefore = `update gift_notices set price_drop_sent_at = now() - interval '25 hours'`;
    await tdb.pool.query(dayBefore);
    await turnOn(bia, false);
    expect(await notices.priceDropped(item.productId)).toBe(0);
    await turnOn(bia);
    expect(await notices.priceDropped(item.productId)).toBe(1);

    // Fully reserved by someone else: no use telling Bia.
    await tdb.pool.query(dayBefore);
    await reserve(caio, list.id, item.id);
    expect(await notices.priceDropped(item.productId)).toBe(0);

    const exported = (await bia.request('GET', '/v1/me/export')).json<{
      data: { giftNotices: { priceDrops: boolean } };
    }>();
    expect(exported.data.giftNotices.priceDrops).toBe(true);
  });

  it('tries again when the e-mail could not be sent', async () => {
    const [ana, bia] = [await newUser('Ana'), await newUser('Bia')];
    await befriend(ana, bia);
    await turnOn(bia);
    const item = await droppedItem(ana, (await newList(ana, 'friends')).id, 'Vaso', 10_000, 7000);
    const notices = app.get(GiftNotices);
    const failing = vi.spyOn(mailer, 'send').mockRejectedValueOnce(new Error('smtp down'));
    await expect(notices.priceDropped(item.productId)).rejects.toThrow('smtp down');
    failing.mockRestore();
    expect(await notices.priceDropped(item.productId)).toBe(1);
  });
});

describe('Desejo da semana', () => {
  it('stays the same all week and moves on when someone reserves it', async () => {
    const [ana, bia, caio] = [await newUser('Ana'), await newUser('Bia'), await newUser('Caio')];
    await befriend(ana, bia);
    await befriend(ana, caio);
    expect(await weekly(bia)).toBeNull();
    await addItem(ana, (await newList(ana, 'private')).id, 'Segredo', 1000);
    expect(await weekly(bia)).toBeNull();

    const list = await newList(ana, 'friends');
    for (const title of ['Um', 'Dois', 'Sem preço']) {
      await addItem(ana, list.id, title, title === 'Sem preço' ? null : 1000);
    }
    const first = await weekly(bia);
    expect(first).toMatchObject({ friendName: 'Ana', wishlistId: list.id });
    expect(await weekly(bia)).toEqual(first);
    await reserve(caio, list.id, first!.itemId);
    const second = await weekly(bia);
    expect(second).not.toBeNull();
    expect(second!.itemId).not.toBe(first!.itemId);
  });

  it('e-mails once a week, only people who asked and have something to see', async () => {
    const [ana, bia, caio, lonely] = [
      await newUser('Ana'),
      await newUser('Bia'),
      await newUser('Caio'),
      await newUser('Davi'),
    ];
    await befriend(ana, bia);
    await befriend(ana, caio);
    await addItem(ana, (await newList(ana, 'friends')).id, 'Violão azul', 1000);
    for (const who of [bia, lonely]) await turnOn(who, false, true);

    const notices = app.get(GiftNotices);
    expect(await notices.weeklyWishes()).toBe(1);
    expect(await notices.weeklyWishes()).toBe(0);
    const weeklyMails = mailer.sent.filter((m) => /desejo da semana/.test(m.subject));
    expect(weeklyMails).toHaveLength(1);
    expect(weeklyMails[0]!.text + weeklyMails[0]!.html).not.toMatch(/Violão|Ana|Bia/);

    await tdb.pool.query(`update gift_notices set weekly_wish_sent_at = now() - interval '7 days'`);
    expect(await notices.weeklyWishes()).toBe(1);
  });
});
