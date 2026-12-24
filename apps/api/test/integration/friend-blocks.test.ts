import type { NestFastifyApplication } from '@nestjs/platform-fastify';
import {
  BlockedPersonListSchema,
  FriendInviteSchema,
  FriendListSchema,
  FriendRequestLinkPreviewSchema,
  FriendRequestLinkSchema,
  FriendRequestListSchema,
  InvitePreviewSchema,
} from '@w2f/contracts';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { ConsoleMailer } from '../../src/shared/mail/mailers.js';
import { TestSession } from '../support/auth-client.js';
import { startDatabase, type TestDatabase } from '../support/database.js';
import { createTestApp } from '../support/http.js';
import { testEnv } from '../support/test-env.js';

/** ADR-0052: blocking ends the friendship and keeps the person from becoming a friend again. */
let tdb: TestDatabase;
let app: NestFastifyApplication;
const mailer = new ConsoleMailer();
let seq = 0;

const newUser = async (name: string) => {
  const session = new TestSession(app);
  const email = `${name.toLowerCase()}${++seq}@example.com`;
  const { id } = await session.signUpVerified(mailer, email, name);
  return { session, email, id };
};
type User = Awaited<ReturnType<typeof newUser>>;

const createLink = async (u: User) =>
  FriendRequestLinkSchema.parse(
    (await u.session.request('POST', '/v1/friends/request-link')).json(),
  ).token;
const createInvite = async (u: User) =>
  FriendInviteSchema.parse((await u.session.request('POST', '/v1/friends/invites')).json()).token;
const accept = (u: User, token: string) =>
  u.session.request('POST', `/v1/friends/invites/${token}/accept`);
const befriend = async (a: User, b: User) => {
  expect((await accept(b, await createInvite(a))).statusCode).toBe(200);
};
const ask = (u: User, token: string) =>
  u.session.request('POST', `/v1/friends/request-links/${token}/requests`);
const linkState = async (u: User, token: string) =>
  FriendRequestLinkPreviewSchema.parse(
    (await u.session.request('GET', `/v1/friends/request-links/${token}`)).json(),
  ).state;
const inbox = async (u: User) =>
  FriendRequestListSchema.parse((await u.session.request('GET', '/v1/friends/requests')).json())
    .items;
const friendIds = async (u: User) =>
  FriendListSchema.parse((await u.session.request('GET', '/v1/friends')).json()).items.map(
    (f) => f.userId,
  );
const block = (u: User, other: User) => u.session.request('POST', `/v1/friends/${other.id}/block`);
const unblock = (u: User, other: User) =>
  u.session.request('DELETE', `/v1/friends/blocks/${other.id}`);
const blocked = async (u: User) =>
  BlockedPersonListSchema.parse((await u.session.request('GET', '/v1/friends/blocks')).json())
    .items;

beforeAll(async () => {
  tdb = await startDatabase();
  app = await createTestApp({ env: testEnv({ DATABASE_URL: tdb.url }), mailer });
});
afterAll(async () => {
  await app?.close();
  await tdb?.stop();
});

describe('blocking a person', () => {
  it('ends the friendship, closes the lists and shows up only for who blocked', async () => {
    const ana = await newUser('Ana');
    const bia = await newUser('Bia');
    await befriend(ana, bia);
    expect((await block(ana, bia)).statusCode).toBe(204);
    // A double click is not an error.
    expect((await block(ana, bia)).statusCode).toBe(204);

    expect(await friendIds(ana)).toEqual([]);
    expect(await friendIds(bia)).toEqual([]);
    const lists = await bia.session.request('GET', `/v1/friends/${ana.id}/wishlists`);
    expect(lists.statusCode).toBe(404);
    expect(await blocked(ana)).toMatchObject([{ userId: bia.id, name: 'Bia' }]);
    expect(await blocked(bia)).toEqual([]);
  });

  it('swallows new requests exactly like a declined one, so the person is not told', async () => {
    const ana = await newUser('Ana');
    const bia = await newUser('Bia');
    await befriend(ana, bia);
    await block(ana, bia);
    const token = await createLink(ana);

    expect(await linkState(bia, token)).toBe('can_request');
    expect((await ask(bia, token)).json()).toEqual({ state: 'requested' });
    expect(await linkState(bia, token)).toBe('requested');
    expect(await inbox(ana)).toEqual([]);
  });

  it('blocks someone straight from their request', async () => {
    const ana = await newUser('Ana');
    const bia = await newUser('Bia');
    const eva = await newUser('Eva');
    const token = await createLink(ana);
    await ask(bia, token);
    const id = (await inbox(ana))[0]!.id;
    const path = `/v1/friends/requests/${id}/block`;
    expect((await eva.session.request('POST', path)).statusCode).toBe(404);
    expect((await bia.session.request('POST', path)).statusCode).toBe(404);

    expect((await ana.session.request('POST', path)).statusCode).toBe(204);
    expect(await inbox(ana)).toEqual([]);
    expect((await blocked(ana)).map((b) => b.userId)).toEqual([bia.id]);
    const approve = await ana.session.request('POST', `/v1/friends/requests/${id}/approve`);
    expect(approve.statusCode).toBe(404);
    expect(await linkState(bia, token)).toBe('requested');
  });

  it('does not let the blocked person use an invite of who blocked them', async () => {
    const ana = await newUser('Ana');
    const bia = await newUser('Bia');
    const caio = await newUser('Caio');
    await befriend(ana, bia);
    const token = await createInvite(ana);
    await block(ana, bia);

    const preview = await bia.session.request('GET', `/v1/friends/invites/${token}`);
    expect(preview.statusCode).toBe(404);
    expect((await accept(bia, token)).statusCode).toBe(404);
    // The attempt does not use up the invite.
    expect((await accept(caio, token)).statusCode).toBe(200);
    expect(await friendIds(ana)).toEqual([caio.id]);
  });

  it('tells who blocked to unblock first when they try to become friends again', async () => {
    const ana = await newUser('Ana');
    const bia = await newUser('Bia');
    await befriend(ana, bia);
    await block(ana, bia);
    const invite = await createInvite(bia);
    const link = await createLink(bia);

    const preview = InvitePreviewSchema.parse(
      (await ana.session.request('GET', `/v1/friends/invites/${invite}`)).json(),
    );
    expect(preview).toMatchObject({ refusal: 'you_blocked', inviterEmail: null });
    expect(await linkState(ana, link)).toBe('you_blocked');
    for (const res of [await accept(ana, invite), await ask(ana, link)]) {
      expect(res.statusCode).toBe(409);
      expect(res.json<{ type: string }>().type).toBe('you_blocked');
    }
    expect(await inbox(bia)).toEqual([]);
  });

  it('unblocking lets them ask again but does not bring the friendship back', async () => {
    const ana = await newUser('Ana');
    const bia = await newUser('Bia');
    await befriend(ana, bia);
    await block(ana, bia);
    const token = await createLink(ana);
    await ask(bia, token);

    expect((await unblock(ana, bia)).statusCode).toBe(204);
    expect((await unblock(ana, bia)).statusCode).toBe(204);
    expect(await blocked(ana)).toEqual([]);
    expect(await friendIds(ana)).toEqual([]);
    // What they asked while blocked is not dug up.
    expect(await inbox(ana)).toEqual([]);
    expect(await linkState(bia, token)).toBe('can_request');
    await ask(bia, token);
    expect((await inbox(ana)).map((r) => r.name)).toEqual(['Bia']);
  });

  it('the blocked person can neither lift the block nor learn about it by blocking back', async () => {
    const ana = await newUser('Ana');
    const bia = await newUser('Bia');
    await befriend(ana, bia);
    await block(ana, bia);
    const link = await createLink(ana);
    // The same answer as for anyone who is not a friend anymore.
    expect((await block(bia, ana)).statusCode).toBe(404);
    expect((await unblock(bia, ana)).statusCode).toBe(204);
    expect((await blocked(ana)).map((b) => b.userId)).toEqual([bia.id]);
    expect((await ask(bia, link)).statusCode).toBe(200);
    expect(await inbox(ana)).toEqual([]);
  });

  it('only friends and people who asked can be blocked, so ids cannot be probed', async () => {
    const ana = await newUser('Ana');
    const eva = await newUser('Eva');
    expect((await block(ana, eva)).statusCode).toBe(404);
    expect((await block(ana, ana)).statusCode).toBe(404);
    const unknown = '00000000-0000-4000-8000-000000000000';
    const res = await ana.session.request('POST', `/v1/friends/${unknown}/block`);
    expect(res.statusCode).toBe(404);
    expect(await blocked(ana)).toEqual([]);
  });

  it('never leaves a friendship next to a block when both happen at once', async () => {
    const ana = await newUser('Ana');
    for (let i = 0; i < 5; i++) {
      const bia = await newUser('Bia');
      await befriend(ana, bia);
      await ana.session.request('DELETE', `/v1/friends/${bia.id}`);
      const [link, invite] = [await createLink(ana), await createInvite(ana)];
      await ask(bia, link);
      const id = (await inbox(ana))[0]!.id;
      const [blockRes] = await Promise.all([
        ana.session.request('POST', `/v1/friends/requests/${id}/block`),
        accept(bia, invite),
      ]);
      const isBlocked = (await blocked(ana)).some((b) => b.userId === bia.id);
      expect(isBlocked).toBe(blockRes.statusCode === 204);
      expect((await friendIds(ana)).includes(bia.id)).toBe(!isBlocked);
    }
  });

  it('exports who the person blocked, and tells the blocked person nothing', async () => {
    const ana = await newUser('Ana');
    const bia = await newUser('Bia');
    await befriend(ana, bia);
    await block(ana, bia);
    const exportOf = async (u: User) =>
      (await u.session.request('GET', '/v1/me/export')).json<{ data: { peopleBlocked: unknown } }>()
        .data.peopleBlocked;
    expect(await exportOf(ana)).toMatchObject([{ name: 'Bia' }]);
    expect(await exportOf(bia)).toEqual([]);
  });

  it('needs a signed-in person', async () => {
    const anonymous = new TestSession(app);
    expect((await anonymous.request('GET', '/v1/friends/blocks')).statusCode).toBe(401);
  });
});
