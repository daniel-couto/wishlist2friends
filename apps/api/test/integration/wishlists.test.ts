import type { NestFastifyApplication } from '@nestjs/platform-fastify';
import {
  SharedWishlistSchema,
  WishlistDetailSchema,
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
let owner: TestSession;
let friend: TestSession;
let stranger: TestSession;
let seq = 0;

const newUser = async (name: string) => {
  const s = new TestSession(app);
  await s.signUpVerified(mailer, `${name.toLowerCase()}${++seq}@example.com`, name);
  return s;
};

const createList = async (s: TestSession, visibility: 'private' | 'link' = 'link') => {
  const res = await s.request('POST', '/v1/wishlists', { title: 'Aniversário', visibility });
  expect(res.statusCode).toBe(201);
  return WishlistSchema.parse(res.json());
};

const addItem = async (s: TestSession, listId: string, extra: Record<string, unknown> = {}) => {
  const res = await s.request('POST', `/v1/wishlists/${listId}/items`, {
    title: 'Fone Bluetooth',
    url: 'https://www.loja.com.br/fone?utm_source=x',
    imageUrl: 'https://img.loja.com.br/fone.jpg',
    priceCents: 19990,
    currency: 'BRL',
    priceSource: 'json_ld',
    ...extra,
  });
  expect(res.statusCode).toBe(201);
  return WishlistItemSchema.parse(res.json());
};

beforeAll(async () => {
  tdb = await startDatabase();
  app = await createTestApp({ env: testEnv({ DATABASE_URL: tdb.url }), mailer });
  owner = await newUser('Olga');
  friend = await newUser('Fabio');
  stranger = await newUser('Sara');
});
afterAll(async () => {
  await app?.close();
  await tdb?.stop();
});

describe('wishlists (owner)', () => {
  it('requires a session', async () => {
    expect((await new TestSession(app).request('GET', '/v1/wishlists')).statusCode).toBe(401);
  });

  it('creates, lists, edits and deletes a list with items', async () => {
    const list = await createList(owner, 'private');
    expect(list).toMatchObject({
      visibility: 'private',
      shareToken: null,
      allowIndexing: false,
      revealReservationsToOwner: false,
    });

    const item = await addItem(owner, list.id);
    expect(item.url).toBe('https://www.loja.com.br/fone'); // tracking removed
    expect(item.storeDomain).toBe('loja.com.br');
    expect(item.priceSource).toBe('json_ld');
    expect(item.imageProxyUrl).toMatch(/^\/v1\/images\?u=.+&s=.+/);

    const edited = await owner.request('PATCH', `/v1/wishlists/${list.id}/items/${item.id}`, {
      priceCents: 17990,
      note: 'Cor preta',
    });
    expect(WishlistItemSchema.parse(edited.json())).toMatchObject({
      priceCents: 17990,
      priceSource: 'manual',
      note: 'Cor preta',
    });

    const mine = await owner.request('GET', '/v1/wishlists');
    expect(
      mine
        .json<{ items: { id: string; itemCount: number }[] }>()
        .items.find((l) => l.id === list.id)?.itemCount,
    ).toBe(1);

    expect(
      (await owner.request('DELETE', `/v1/wishlists/${list.id}/items/${item.id}`)).statusCode,
    ).toBe(204);
    expect((await owner.request('DELETE', `/v1/wishlists/${list.id}`)).statusCode).toBe(204);
    expect((await owner.request('GET', `/v1/wishlists/${list.id}`)).statusCode).toBe(404);
  });

  it('rejects a price without currency', async () => {
    const list = await createList(owner);
    const res = await owner.request('POST', `/v1/wishlists/${list.id}/items`, {
      title: 'x',
      priceCents: 100,
    });
    expect(res.statusCode).toBe(400);
  });
});

describe('authorization (IDOR)', () => {
  it("never lets another user read or change someone else's list or items", async () => {
    const list = await createList(owner);
    const item = await addItem(owner, list.id);
    const attempts = [
      stranger.request('GET', `/v1/wishlists/${list.id}`),
      stranger.request('PATCH', `/v1/wishlists/${list.id}`, { title: 'hacked' }),
      stranger.request('DELETE', `/v1/wishlists/${list.id}`),
      stranger.request('POST', `/v1/wishlists/${list.id}/items`, { title: 'x' }),
      stranger.request('PATCH', `/v1/wishlists/${list.id}/items/${item.id}`, { title: 'x' }),
      stranger.request('DELETE', `/v1/wishlists/${list.id}/items/${item.id}`),
      stranger.request('POST', `/v1/wishlists/${list.id}/share-link`),
    ];
    for (const res of await Promise.all(attempts)) expect(res.statusCode).toBe(404);
    const still = WishlistDetailSchema.parse(
      (await owner.request('GET', `/v1/wishlists/${list.id}`)).json(),
    );
    expect(still.wishlist.title).toBe('Aniversário');
    expect(still.items).toHaveLength(1);
  });

  it('does not let an owner move an item through another list id', async () => {
    const a = await createList(owner);
    const itemOfA = await addItem(owner, a.id);
    const b = await createList(stranger);
    const res = await stranger.request('PATCH', `/v1/wishlists/${b.id}/items/${itemOfA.id}`, {
      title: 'x',
    });
    expect(res.statusCode).toBe(404);
  });
});

describe('sharing and reservations', () => {
  it('shows a shared list to anonymous visitors with noindex, and hides private lists', async () => {
    const list = await createList(owner);
    await addItem(owner, list.id);
    const anon = await new TestSession(app).request('GET', `/v1/shared/${list.shareToken}`);
    expect(anon.statusCode).toBe(200);
    expect(anon.headers['x-robots-tag']).toBe('noindex, nofollow');
    expect(anon.headers['cache-control']).toBe('private, no-store');
    expect(SharedWishlistSchema.parse(anon.json())).toMatchObject({
      ownerName: 'Olga',
      viewerIsOwner: false,
    });

    await owner.request('PATCH', `/v1/wishlists/${list.id}`, { visibility: 'private' });
    expect(
      (await new TestSession(app).request('GET', `/v1/shared/${list.shareToken}`)).statusCode,
    ).toBe(404);
  });

  it('keeps reservations secret from the owner by default', async () => {
    const list = await createList(owner);
    const item = await addItem(owner, list.id);
    const reserve = await friend.request(
      'PUT',
      `/v1/shared/${list.shareToken}/items/${item.id}/reservation`,
      { quantity: 1 },
    );
    expect(reserve.statusCode).toBe(204);

    const friendView = SharedWishlistSchema.parse(
      (await friend.request('GET', `/v1/shared/${list.shareToken}`)).json(),
    );
    expect(friendView.items[0]).toMatchObject({ reservedQuantity: 1, myReservedQuantity: 1 });

    const ownerDetail = WishlistDetailSchema.parse(
      (await owner.request('GET', `/v1/wishlists/${list.id}`)).json(),
    );
    expect(ownerDetail.items[0]?.reservedQuantity).toBeNull();

    const ownerShared = SharedWishlistSchema.parse(
      (await owner.request('GET', `/v1/shared/${list.shareToken}`)).json(),
    );
    expect(ownerShared.viewerIsOwner).toBe(true);
    expect(ownerShared.items[0]).toMatchObject({ reservedQuantity: 0, myReservedQuantity: 0 });

    // Nothing in any owner response names the friend.
    const raw =
      (await owner.request('GET', `/v1/wishlists/${list.id}`)).body +
      (await owner.request('GET', `/v1/shared/${list.shareToken}`)).body;
    expect(raw).not.toContain('Fabio');

    await owner.request('PATCH', `/v1/wishlists/${list.id}`, { revealReservationsToOwner: true });
    const revealed = WishlistDetailSchema.parse(
      (await owner.request('GET', `/v1/wishlists/${list.id}`)).json(),
    );
    expect(revealed.items[0]?.reservedQuantity).toBe(1);
  });

  it('prevents duplicate gifts and owner self-reservation', async () => {
    const list = await createList(owner);
    const item = await addItem(owner, list.id);
    const path = `/v1/shared/${list.shareToken}/items/${item.id}/reservation`;
    expect((await friend.request('PUT', path, { quantity: 1 })).statusCode).toBe(204);
    expect((await stranger.request('PUT', path, { quantity: 1 })).statusCode).toBe(409);
    expect((await owner.request('PUT', path, { quantity: 1 })).statusCode).toBe(409);
    expect((await new TestSession(app).request('PUT', path, { quantity: 1 })).statusCode).toBe(401);
    expect((await friend.request('DELETE', path)).statusCode).toBe(204);
    expect((await stranger.request('PUT', path, { quantity: 1 })).statusCode).toBe(204);
  });

  it('never over-reserves under concurrency', async () => {
    const list = await createList(owner);
    const item = await addItem(owner, list.id, { desiredQuantity: 2 });
    const friends = await Promise.all(['A', 'B', 'C', 'D', 'E'].map((n) => newUser(`Amigo${n}`)));
    const results = await Promise.all(
      friends.map((f) =>
        f.request('PUT', `/v1/shared/${list.shareToken}/items/${item.id}/reservation`, {
          quantity: 1,
        }),
      ),
    );
    expect(results.filter((r) => r.statusCode === 204)).toHaveLength(2);
    expect(results.filter((r) => r.statusCode === 409)).toHaveLength(3);
  });

  it('invalidates the old link when it is rotated', async () => {
    const list = await createList(owner);
    const rotated = WishlistSchema.parse(
      (await owner.request('POST', `/v1/wishlists/${list.id}/share-link`)).json(),
    );
    expect(rotated.shareToken).not.toBe(list.shareToken);
    expect((await friend.request('GET', `/v1/shared/${list.shareToken}`)).statusCode).toBe(404);
    expect((await friend.request('GET', `/v1/shared/${rotated.shareToken}`)).statusCode).toBe(200);
  });
});

describe('LGPD', () => {
  it('exports personal data without secrets', async () => {
    const user = await newUser('Exporta');
    const list = await createList(user);
    await addItem(user, list.id);
    const shared = await createList(owner);
    const item = await addItem(owner, shared.id);
    await user.request('PUT', `/v1/shared/${shared.shareToken}/items/${item.id}/reservation`, {
      quantity: 1,
    });

    const res = await user.request('GET', '/v1/me/export');
    expect(res.statusCode).toBe(200);
    expect(res.headers['content-disposition']).toContain('attachment');
    const body = res.json<{
      data: { wishlists: { items: unknown[] }[]; reservationsMade: unknown[] };
    }>();
    expect(body.data.wishlists[0]?.items).toHaveLength(1);
    expect(body.data.reservationsMade).toHaveLength(1);
    expect(res.body).not.toMatch(/argon2|session_token|"token"|password/i);
  });

  it('deletes the account and everything it owns after e-mail confirmation', async () => {
    const user = await newUser('Apaga');
    const list = await createList(user);
    await addItem(user, list.id);
    const me = (await user.request('GET', '/v1/me')).json<{ id: string; email: string }>();

    const del = await user.request('POST', '/api/auth/delete-user', {});
    expect(del.statusCode).toBe(200);
    const mail = [...mailer.sent]
      .reverse()
      .find((m) => m.to === me.email && /exclus/i.test(m.subject));
    const link = new URL(mail!.text.match(/https?:\/\/\S+/)![0]);
    await user.request('GET', `${link.pathname}${link.search}`);

    const left = await tdb.pool.query(
      `select (select count(*) from users where id = $1) as users,
              (select count(*) from wishlists where owner_id = $1) as lists`,
      [me.id],
    );
    expect(left.rows[0]).toEqual({ users: '0', lists: '0' });
  });
});
