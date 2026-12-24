import type { NestFastifyApplication } from '@nestjs/platform-fastify';
import {
  AdminGiftNoteReportListSchema,
  FriendInviteSchema,
  GiftNoteBoxSchema,
  WishlistItemSchema,
  WishlistSchema,
} from '@w2f/contracts';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { PurgeExpiredData } from '../../src/modules/privacy/privacy.public.js';
import { ConsoleMailer } from '../../src/shared/mail/mailers.js';
import { TestSession } from '../support/auth-client.js';
import { startDatabase, type TestDatabase } from '../support/database.js';
import { createTestApp } from '../support/http.js';
import { ADMIN_TOKEN, testEnv } from '../support/test-env.js';

let tdb: TestDatabase;
let app: NestFastifyApplication;
const mailer = new ConsoleMailer();
let seq = 0;
const ADMIN = { 'x-admin-token': ADMIN_TOKEN };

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

/** Ana's list with one item, reserved by her friend Bia. */
const scene = async () => {
  const [ana, bia] = [await newUser('Ana'), await newUser('Bia')];
  await befriend(ana, bia);
  const list = WishlistSchema.parse(
    (
      await ana.request('POST', '/v1/wishlists', { title: 'Desejos', visibility: 'friends' })
    ).json(),
  );
  const item = WishlistItemSchema.parse(
    (await ana.request('POST', `/v1/wishlists/${list.id}/items`, { title: 'Caneca' })).json(),
  );
  const reservation = `/v1/friend-wishlists/${list.id}/items/${item.id}/reservation`;
  await bia.request('PUT', reservation, { quantity: 1 });
  return { ana, bia, list, item, reservation };
};

const write = async (who: TestSession, itemId: string, message: string) =>
  (await who.request('PUT', `/v1/gift-notes/items/${itemId}`, { message })).statusCode;
const box = async (who: TestSession) =>
  GiftNoteBoxSchema.parse((await who.request('GET', '/v1/gift-notes')).json());
const deliver = async (who: TestSession, id: string) =>
  (await who.request('POST', `/v1/gift-notes/${id}/deliver`)).statusCode;
const remove = async (who: TestSession, id: string) =>
  (await who.request('DELETE', `/v1/gift-notes/${id}`)).statusCode;
const exportOf = async (who: TestSession) => (await who.request('GET', '/v1/me/export')).body;

beforeAll(async () => {
  tdb = await startDatabase();
  app = await createTestApp({ env: testEnv({ DATABASE_URL: tdb.url }), mailer });
});
afterAll(async () => {
  await app?.close();
  await tdb?.stop();
});

describe('bilhete "porque sim"', () => {
  it('stays unknown to the owner until the giver says it was delivered', async () => {
    const { ana, bia, list, item } = await scene();
    expect(await write(bia, item.id, '  Porque sim!  ')).toBe(204);
    expect(await write(bia, item.id, 'Porque você merece')).toBe(204);
    const [note] = (await box(bia)).written;
    expect(note).toMatchObject({ itemId: item.id, toName: 'Ana', message: 'Porque você merece' });

    // Nothing the owner can read hints at it, and neither side can force it open.
    expect(await box(ana)).toEqual({ written: [], received: [] });
    for (const path of ['/v1/me/export', `/v1/wishlists/${list.id}`, '/v1/wishlists']) {
      expect((await ana.request('GET', path)).body).not.toMatch(/merece/);
    }
    expect(JSON.parse(await exportOf(ana))).toMatchObject({ data: { giftNotesReceived: [] } });
    expect(await deliver(ana, note!.id)).toBe(404);
    expect(await remove(ana, note!.id)).toBe(404);
    expect(await exportOf(bia)).toContain('Porque você merece');

    expect(await deliver(bia, note!.id)).toBe(204);
    expect((await box(ana)).received).toMatchObject([
      { fromName: 'Bia', itemTitle: 'Caneca', message: 'Porque você merece' },
    ]);
    expect(await exportOf(ana)).toContain('Porque você merece');
    // No e-mail either.
    expect(mailer.sent.some((m) => /bilhete|merece/i.test(m.subject + m.text))).toBe(false);

    // Delivered once: no changes, no second note, not even after Ana erases it.
    expect(await deliver(bia, note!.id)).toBe(404);
    expect(await remove(bia, note!.id)).toBe(404);
    expect(await write(bia, item.id, 'Outra coisa')).toBe(409);
    expect(await remove(ana, note!.id)).toBe(204);
    expect((await box(ana)).received).toEqual([]);
    expect(await exportOf(ana)).not.toContain('Porque você merece');
    expect(await write(bia, item.id, 'De novo')).toBe(409);
  });

  it('needs a reservation, a friendship and a plain text', async () => {
    const { ana, bia, list, item } = await scene();
    const caio = await newUser('Caio');
    await befriend(ana, caio);
    expect(await write(caio, item.id, 'Oi')).toBe(404);
    expect(await write(ana, item.id, 'Oi')).toBe(404);
    for (const bad of ['', '   ', 'x'.repeat(301), 'veja https://golpe.com', 'www.golpe.com']) {
      expect(await write(bia, item.id, bad)).toBe(400);
    }
    expect((await new TestSession(app).request('GET', '/v1/gift-notes')).statusCode).toBe(401);

    // Reserved through the share link by someone who is not a friend.
    const shared = WishlistSchema.parse(
      (await ana.request('PATCH', `/v1/wishlists/${list.id}`, { visibility: 'link' })).json(),
    );
    expect(shared.visibility).toBe('link');
    const davi = await newUser('Davi');
    await tdb.pool.query(
      `insert into reservations (item_id, user_id, quantity, created_at, updated_at)
       values ($1, $2, 1, now(), now())`,
      [item.id, davi.id],
    );
    expect(await write(davi, item.id, 'Oi')).toBe(404);
  });

  it('cannot be delivered after the friendship ends', async () => {
    const { ana, bia, item } = await scene();
    await write(bia, item.id, 'Oi');
    const [note] = (await box(bia)).written;
    await ana.request('DELETE', `/v1/friends/${bia.id}`);
    expect(await deliver(bia, note!.id)).toBe(409);
    expect((await box(ana)).received).toEqual([]);
  });

  it('survives the deletion of the item, and goes away with a cancelled reservation', async () => {
    const kept = await scene();
    await write(kept.bia, kept.item.id, 'Ainda vale');
    await kept.ana.request('DELETE', `/v1/wishlists/${kept.list.id}/items/${kept.item.id}`);
    const [note] = (await box(kept.bia)).written;
    expect(note).toMatchObject({ itemId: null, itemTitle: 'Caneca' });
    expect(await deliver(kept.bia, note!.id)).toBe(204);
    expect((await box(kept.ana)).received).toHaveLength(1);

    const viaList = await scene();
    await write(viaList.bia, viaList.item.id, 'Oi');
    await viaList.bia.request('DELETE', viaList.reservation);
    expect((await box(viaList.bia)).written).toEqual([]);

    const viaMine = await scene();
    await write(viaMine.bia, viaMine.item.id, 'Oi');
    await viaMine.bia.request('DELETE', `/v1/reservations/${viaMine.item.id}`);
    expect((await box(viaMine.bia)).written).toEqual([]);
  });

  it('can be reported only by who received it, and the report outlives the note', async () => {
    const { ana, bia, item } = await scene();
    await write(bia, item.id, 'Texto ofensivo');
    const note = (await box(bia)).written[0]!.id;
    const report = async (who: TestSession, body: object = { reason: 'offensive', details: ' ' }) =>
      (await who.request('POST', `/v1/gift-notes/${note}/report`, body)).statusCode;
    const open = async () => {
      const res = await app.inject({ url: '/v1/admin/gift-note-reports', headers: ADMIN });
      return AdminGiftNoteReportListSchema.parse(res.json()).items;
    };

    // Before delivery the answer is the same as for a note that does not exist.
    expect(await report(ana)).toBe(404);
    await deliver(bia, note);
    expect(await report(bia)).toBe(404);
    expect(await report(await newUser('Caio'))).toBe(404);
    expect(await report(ana, { reason: 'feio' })).toBe(400);
    expect(await report(ana)).toBe(204);
    expect(await exportOf(ana)).toContain('giftNoteReportsMade');
    expect(await exportOf(bia)).not.toContain('offensive');

    await remove(ana, note);
    expect(await report(ana)).toBe(404);
    const mine = (await open()).filter((r) => r.authorId === bia.id);
    expect(mine).toMatchObject([
      { authorName: 'Bia', message: 'Texto ofensivo', reason: 'offensive', details: null },
    ]);
    expect((await app.inject({ url: '/v1/admin/gift-note-reports' })).statusCode).toBe(401);
    const resolve = () =>
      app.inject({
        method: 'POST',
        url: `/v1/admin/gift-note-reports/${mine[0]!.id}/resolve`,
        headers: ADMIN,
      });
    expect((await resolve()).statusCode).toBe(204);
    expect((await resolve()).statusCode).toBe(404);
    expect((await open()).filter((r) => r.authorId === bia.id)).toEqual([]);

    await tdb.pool.query(`update gift_note_reports set resolved_at = now() - interval '181 days'`);
    await app.get(PurgeExpiredData).execute();
    const left = await tdb.pool.query('select 1 from gift_note_reports');
    expect(left.rowCount).toBe(0);
  });

  it('is purged after a year if never delivered or already erased', async () => {
    const [idle, delivered] = [await scene(), await scene()];
    await write(idle.bia, idle.item.id, 'Esquecido');
    await write(delivered.bia, delivered.item.id, 'Entregue');
    await deliver(delivered.bia, (await box(delivered.bia)).written[0]!.id);
    await tdb.pool.query(`update gift_notes set updated_at = now() - interval '366 days'`);
    await app.get(PurgeExpiredData).execute();
    expect((await box(idle.bia)).written).toEqual([]);
    expect((await box(delivered.ana)).received).toHaveLength(1);
  });
});
