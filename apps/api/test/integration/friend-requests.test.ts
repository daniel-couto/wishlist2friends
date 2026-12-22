import type { NestFastifyApplication } from '@nestjs/platform-fastify';
import {
  FriendInviteSchema,
  FriendListSchema,
  FriendRequestLinkPreviewSchema,
  FriendRequestLinkSchema,
  FriendRequestListSchema,
  MyFriendRequestLinkSchema,
} from '@w2f/contracts';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { PurgeExpiredData } from '../../src/modules/privacy/privacy.public.js';
import { MAX_PENDING_REQUESTS } from '../../src/modules/social/domain/friend-request.js';
import { ConsoleMailer } from '../../src/shared/mail/mailers.js';
import { TestSession } from '../support/auth-client.js';
import { startDatabase, type TestDatabase } from '../support/database.js';
import { createTestApp } from '../support/http.js';
import { testEnv } from '../support/test-env.js';

/** ADR-0040: a reusable link that only asks for friendship; its owner approves each person. */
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

const createLink = async (u: User) => {
  const res = await u.session.request('POST', '/v1/friends/request-link');
  expect(res.statusCode).toBe(201);
  return FriendRequestLinkSchema.parse(res.json()).token;
};
const ask = (u: User, token: string) =>
  u.session.request('POST', `/v1/friends/request-links/${token}/requests`);
const preview = async (u: User, token: string) =>
  FriendRequestLinkPreviewSchema.parse(
    (await u.session.request('GET', `/v1/friends/request-links/${token}`)).json(),
  );
const inbox = async (u: User) =>
  FriendRequestListSchema.parse((await u.session.request('GET', '/v1/friends/requests')).json())
    .items;
const friendsOf = async (u: User) =>
  FriendListSchema.parse((await u.session.request('GET', '/v1/friends')).json()).items.map(
    (f) => f.name,
  );
const decide = (u: User, id: string, action: 'approve' | 'decline') =>
  u.session.request('POST', `/v1/friends/requests/${id}/${action}`);

beforeAll(async () => {
  tdb = await startDatabase();
  app = await createTestApp({ env: testEnv({ DATABASE_URL: tdb.url }), mailer });
});
afterAll(async () => {
  await app?.close();
  await tdb?.stop();
});

describe('friend request links', () => {
  it('lets several people ask with one link, and only approval makes them friends', async () => {
    const ana = await newUser('Ana');
    const bia = await newUser('Bia');
    const caio = await newUser('Caio');
    const token = await createLink(ana);

    expect(await preview(bia, token)).toEqual({ ownerName: 'Ana', state: 'can_request' });
    expect((await ask(bia, token)).json()).toEqual({ state: 'requested' });
    expect((await ask(caio, token)).json()).toEqual({ state: 'requested' });
    // Asking twice (double click, two tabs) does not create a second request.
    expect((await ask(bia, token)).json()).toEqual({ state: 'requested' });
    expect((await preview(bia, token)).state).toBe('requested');

    expect(await friendsOf(bia)).toEqual([]);
    const pending = await inbox(ana);
    expect(pending.map(({ name, email }) => ({ name, email }))).toEqual([
      { name: 'Bia', email: bia.email },
      { name: 'Caio', email: caio.email },
    ]);
    // The people asking never see the inbox of the link's owner.
    expect(await inbox(bia)).toEqual([]);

    const approved = await decide(ana, pending[0]!.id, 'approve');
    expect(approved.json()).toEqual({ friendId: bia.id });
    expect(await friendsOf(ana)).toEqual(['Bia']);
    expect(await friendsOf(bia)).toEqual(['Ana']);
    expect(await friendsOf(caio)).toEqual([]);
    expect((await inbox(ana)).map((r) => r.name)).toEqual(['Caio']);
    expect((await preview(bia, token)).state).toBe('already_friends');
    expect((await ask(bia, token)).json()).toEqual({ state: 'already_friends' });
  });

  it('hides the e-mail of the link owner, because the link may circulate in groups', async () => {
    const ana = await newUser('Ana');
    const bia = await newUser('Bia');
    const token = await createLink(ana);
    const res = await bia.session.request('GET', `/v1/friends/request-links/${token}`);
    expect(res.body).not.toContain(ana.email);
  });

  it('only the person who was asked can approve or decline', async () => {
    const ana = await newUser('Ana');
    const bia = await newUser('Bia');
    const eva = await newUser('Eva');
    await ask(bia, await createLink(ana));
    const id = (await inbox(ana))[0]!.id;
    for (const intruder of [bia, eva]) {
      expect((await decide(intruder, id, 'approve')).statusCode).toBe(404);
      expect((await decide(intruder, id, 'decline')).statusCode).toBe(404);
    }
    expect(await friendsOf(ana)).toEqual([]);
    expect(await inbox(ana)).toHaveLength(1);
  });

  it('a declined request leaves the inbox, cannot be repeated and is not disclosed', async () => {
    const ana = await newUser('Ana');
    const bia = await newUser('Bia');
    const token = await createLink(ana);
    await ask(bia, token);
    const id = (await inbox(ana))[0]!.id;
    expect((await decide(ana, id, 'decline')).statusCode).toBe(204);
    expect(await inbox(ana)).toEqual([]);

    expect((await preview(bia, token)).state).toBe('requested');
    expect((await ask(bia, token)).json()).toEqual({ state: 'requested' });
    expect(await inbox(ana)).toEqual([]);
    expect((await decide(ana, id, 'approve')).statusCode).toBe(404);
  });

  it('refuses the own link, unknown tokens and expired links', async () => {
    const ana = await newUser('Ana');
    const bia = await newUser('Bia');
    const token = await createLink(ana);
    expect((await preview(ana, token)).state).toBe('own_link');
    const own = await ask(ana, token);
    expect(own.statusCode).toBe(409);
    expect(own.json<{ type: string }>().type).toBe('own_link');
    expect((await ask(bia, 'A'.repeat(22))).statusCode).toBe(404);

    await tdb.pool.query(
      `update friend_request_links set expires_at = now() - interval '1 second' where owner_id = $1`,
      [ana.id],
    );
    expect((await ask(bia, token)).statusCode).toBe(404);
    expect(
      (await bia.session.request('GET', `/v1/friends/request-links/${token}`)).statusCode,
    ).toBe(404);
    expect(
      MyFriendRequestLinkSchema.parse(
        (await ana.session.request('GET', '/v1/friends/request-link')).json(),
      ),
    ).toEqual({ link: null });
  });

  it('keeps one link per person: a new one or turning it off stops the old one', async () => {
    const ana = await newUser('Ana');
    const bia = await newUser('Bia');
    const caio = await newUser('Caio');
    const first = await createLink(ana);
    await ask(bia, first);
    const second = await createLink(ana);
    expect((await ask(caio, first)).statusCode).toBe(404);
    expect(
      MyFriendRequestLinkSchema.parse(
        (await ana.session.request('GET', '/v1/friends/request-link')).json(),
      ).link?.token,
    ).toBe(second);

    expect((await ana.session.request('DELETE', '/v1/friends/request-link')).statusCode).toBe(204);
    expect((await ask(caio, second)).statusCode).toBe(404);
    // Requests already received still wait for an answer.
    expect((await inbox(ana)).map((r) => r.name)).toEqual(['Bia']);
  });

  it('stops accepting requests when too many are waiting', async () => {
    const ana = await newUser('Ana');
    const bia = await newUser('Bia');
    const token = await createLink(ana);
    await tdb.pool.query(
      `with u as (
         insert into users (name, email, email_verified)
         select 'P' || n, 'fill' || n || '@example.com', true from generate_series(1, $2::int) n
         returning id)
       insert into friend_requests (id, recipient_id, requester_id, created_at, expires_at)
       select gen_random_uuid(), $1, id, now(), now() + interval '1 day' from u`,
      [ana.id, MAX_PENDING_REQUESTS],
    );
    const res = await ask(bia, token);
    expect(res.statusCode).toBe(409);
    expect(res.json<{ type: string }>().type).toBe('requests_full');

    await decide(ana, (await inbox(ana))[0]!.id, 'decline');
    expect((await ask(bia, token)).statusCode).toBe(200);
  });

  it('becoming friends another way clears the pending request', async () => {
    const ana = await newUser('Ana');
    const bia = await newUser('Bia');
    await ask(bia, await createLink(ana));
    await ask(ana, await createLink(bia));
    const invite = FriendInviteSchema.parse(
      (await ana.session.request('POST', '/v1/friends/invites')).json(),
    );
    await bia.session.request('POST', `/v1/friends/invites/${invite.token}/accept`);
    expect(await inbox(ana)).toEqual([]);
    expect(await inbox(bia)).toEqual([]);
    expect(await friendsOf(ana)).toEqual(['Bia']);
  });

  it('forgets expired requests and links, and exports the ones the person sent', async () => {
    const ana = await newUser('Ana');
    const bia = await newUser('Bia');
    const caio = await newUser('Caio');
    const token = await createLink(ana);
    await ask(bia, token);
    await ask(caio, token);
    // Leftovers of the tests above must not count below.
    await app.get(PurgeExpiredData).execute();

    const exported = await bia.session.request('GET', '/v1/me/export');
    expect(exported.json<{ data: { friendRequestsSent: unknown } }>().data).toMatchObject({
      friendRequestsSent: [{ to: 'Ana' }],
    });

    await tdb.pool.query(
      `update friend_requests set expires_at = now() - interval '1 second' where requester_id = $1`,
      [bia.id],
    );
    // Expired but not purged yet: already out of the inbox, cannot be approved, and may be repeated.
    expect((await inbox(ana)).map((r) => r.name)).toEqual(['Caio']);
    expect((await preview(bia, token)).state).toBe('can_request');

    await tdb.pool.query(
      `update friend_request_links set expires_at = now() - interval '1 second' where owner_id = $1`,
      [ana.id],
    );
    const report = await app.get(PurgeExpiredData).execute();
    expect(report).toMatchObject({ friendRequests: 1, friendRequestLinks: 1 });
    expect((await inbox(ana)).map((r) => r.name)).toEqual(['Caio']);
  });

  it('needs a signed-in person', async () => {
    const anonymous = new TestSession(app);
    for (const [method, path] of [
      ['GET', '/v1/friends/request-link'],
      ['POST', '/v1/friends/request-link'],
      ['GET', '/v1/friends/requests'],
      ['GET', `/v1/friends/request-links/${'A'.repeat(22)}`],
    ] as const) {
      expect((await anonymous.request(method, path)).statusCode).toBe(401);
    }
  });
});
