import type { NestFastifyApplication } from '@nestjs/platform-fastify';
import {
  FriendInviteSchema,
  MyReservationListSchema,
  WishlistDetailSchema,
  WishlistItemSchema,
  WishlistSchema,
} from '@w2f/contracts';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { PurgeExpiredData } from '../../src/modules/privacy/privacy.public.js';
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

const listWith = async (
  owner: TestSession,
  visibility: 'friends' | 'link',
  titles: string[] = ['Fone'],
) => {
  const list = WishlistSchema.parse(
    (await owner.request('POST', '/v1/wishlists', { title: 'Desejos', visibility })).json(),
  );
  const items = [];
  for (const title of titles) {
    items.push(
      WishlistItemSchema.parse(
        (await owner.request('POST', `/v1/wishlists/${list.id}/items`, { title })).json(),
      ),
    );
  }
  return { list, items, first: items[0]! };
};

const reserve = async (who: TestSession, listId: string, itemId: string) =>
  expect(
    (
      await who.request('PUT', `/v1/friend-wishlists/${listId}/items/${itemId}/reservation`, {
        quantity: 1,
      })
    ).statusCode,
  ).toBe(204);

const mine = async (who: TestSession) =>
  MyReservationListSchema.parse((await who.request('GET', '/v1/reservations')).json());

beforeAll(async () => {
  tdb = await startDatabase();
  app = await createTestApp({ env: testEnv({ DATABASE_URL: tdb.url }), mailer });
});
afterAll(async () => {
  await app?.close();
  await tdb?.stop();
});

describe('Minhas reservas', () => {
  it('needs a session', async () => {
    expect((await new TestSession(app).request('GET', '/v1/reservations')).statusCode).toBe(401);
  });

  it('gathers reservations and keeps "já comprei" to the person who marked it', async () => {
    const [ana, bia, caio] = [await newUser('Ana'), await newUser('Bia'), await newUser('Caio')];
    await befriend(ana, bia);
    await befriend(ana, caio);
    const { list, first } = await listWith(ana, 'friends');
    await reserve(bia, list.id, first.id);

    expect((await mine(bia)).items).toMatchObject([
      {
        itemId: first.id,
        ownerName: 'Ana',
        purchasedAt: null,
        gift: { title: 'Fone', friendWishlistId: list.id, shareToken: null },
      },
    ]);

    const before = (await caio.request('GET', `/v1/friend-wishlists/${list.id}`)).body;
    const path = `/v1/reservations/${first.id}/purchased`;
    expect((await bia.request('PUT', path, { purchased: true })).statusCode).toBe(204);
    expect((await mine(bia)).items[0]?.purchasedAt).not.toBeNull();
    // Nothing changes for other friends, and nobody can touch someone else's reservation.
    expect((await caio.request('GET', `/v1/friend-wishlists/${list.id}`)).body).toBe(before);
    expect((await caio.request('PUT', path, { purchased: true })).statusCode).toBe(404);
    expect((await ana.request('DELETE', `/v1/reservations/${first.id}`)).statusCode).toBe(404);
    // The owner's own page and view say nothing about it.
    expect(await mine(ana)).toEqual({ items: [], removed: [] });
    const ownerView = await ana.request('GET', `/v1/wishlists/${list.id}`);
    expect(ownerView.body).not.toContain('purchased');
    expect(WishlistDetailSchema.parse(ownerView.json()).items[0]?.reservedQuantity).toBeNull();

    // Changing the quantity again keeps the mark; undoing it clears it.
    await reserve(bia, list.id, first.id);
    expect((await mine(bia)).items[0]?.purchasedAt).not.toBeNull();
    await bia.request('PUT', path, { purchased: false });
    expect((await mine(bia)).items[0]?.purchasedAt).toBeNull();

    expect((await bia.request('DELETE', `/v1/reservations/${first.id}`)).statusCode).toBe(204);
    expect((await mine(bia)).items).toEqual([]);
  });

  it('points to the share link when the owner is not a friend', async () => {
    const [ana, bia] = [await newUser('Ana'), await newUser('Bia')];
    const { list, first } = await listWith(ana, 'link');
    await bia.request('PUT', `/v1/shared/${list.shareToken}/items/${first.id}/reservation`, {
      quantity: 1,
    });
    expect((await mine(bia)).items[0]?.gift).toMatchObject({
      friendWishlistId: null,
      shareToken: list.shareToken,
    });
  });

  it('hides the item once the list is hidden, and still lets the person give up', async () => {
    const [ana, bia] = [await newUser('Ana'), await newUser('Bia')];
    await befriend(ana, bia);
    const { list, first } = await listWith(ana, 'friends', ['Segredo']);
    await reserve(bia, list.id, first.id);
    await ana.request('PATCH', `/v1/wishlists/${list.id}`, { visibility: 'private' });

    const res = await bia.request('GET', '/v1/reservations');
    expect(res.body).not.toContain('Segredo');
    expect(MyReservationListSchema.parse(res.json()).items[0]).toMatchObject({
      ownerName: 'Ana',
      gift: null,
    });
    // Deleting it now says nothing: Bia no longer had access.
    await ana.request('DELETE', `/v1/wishlists/${list.id}/items/${first.id}`);
    expect(await mine(bia)).toEqual({ items: [], removed: [] });

    const other = await listWith(ana, 'friends');
    await reserve(bia, other.list.id, other.first.id);
    expect((await bia.request('DELETE', `/v1/friends/${ana.id}`)).statusCode).toBe(204);
    expect((await mine(bia)).items[0]?.gift).toBeNull();
    expect((await bia.request('DELETE', `/v1/reservations/${other.first.id}`)).statusCode).toBe(
      204,
    );
  });

  it('tells whoever reserved that the item or the whole list was deleted', async () => {
    const [ana, bia, caio] = [await newUser('Ana'), await newUser('Bia'), await newUser('Caio')];
    await befriend(ana, bia);
    await befriend(ana, caio);
    const { list, items } = await listWith(ana, 'friends', ['Fone', 'Livro', 'Caneca']);
    await reserve(bia, list.id, items[0]!.id);
    await reserve(bia, list.id, items[1]!.id);
    await bia.request('PUT', `/v1/reservations/${items[0]!.id}/purchased`, { purchased: true });

    expect(
      (await ana.request('DELETE', `/v1/wishlists/${list.id}/items/${items[0]!.id}`)).statusCode,
    ).toBe(204);
    let bias = await mine(bia);
    expect(bias.items).toHaveLength(1);
    expect(bias.removed).toMatchObject([{ ownerName: 'Ana', itemTitle: 'Fone', purchased: true }]);

    expect((await ana.request('DELETE', `/v1/wishlists/${list.id}`)).statusCode).toBe(204);
    bias = await mine(bia);
    expect(bias.items).toEqual([]);
    expect(bias.removed.map((r) => r.itemTitle).sort()).toEqual(['Fone', 'Livro']);
    expect((await mine(caio)).removed).toEqual([]);

    const notice = bias.removed.find((r) => r.itemTitle === 'Fone')!;
    const path = `/v1/reservations/removed/${notice.id}`;
    expect((await caio.request('DELETE', path)).statusCode).toBe(404);
    expect((await bia.request('DELETE', path)).statusCode).toBe(204);
    expect((await mine(bia)).removed.map((r) => r.itemTitle)).toEqual(['Livro']);

    const exported = await bia.request('GET', '/v1/me/export');
    expect(exported.body).toContain('reservationsRemovedByOwner');
    await tdb.pool.query(`update removed_reservations set removed_at = now() - interval '31 days'`);
    expect(await app.get(PurgeExpiredData).execute()).toMatchObject({ removedReservations: 1 });
    expect((await mine(bia)).removed).toEqual([]);
  });
});
