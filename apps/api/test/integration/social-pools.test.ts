import type { NestFastifyApplication } from '@nestjs/platform-fastify';
import {
  AcceptInviteResponseSchema,
  ContributionSchema,
  FriendInviteSchema,
  FriendListSchema,
  FriendWishlistsSchema,
  InvitePreviewSchema,
  MyPaymentDetailsSchema,
  OwnerPoolListSchema,
  OwnerPoolSchema,
  PoolViewListSchema,
  SafetyBriefingAcceptanceSchema,
  SafetyBriefingSchema,
  SharedWishlistSchema,
  WishlistItemSchema,
  WishlistSchema,
} from '@w2f/contracts';
import { crc16 } from '@w2f/domain';
import { sql } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { DATABASE, type Database } from '../../src/shared/db/database.js';
import { ConsoleMailer } from '../../src/shared/mail/mailers.js';
import { TestSession } from '../support/auth-client.js';
import { startDatabase, type TestDatabase } from '../support/database.js';
import { createTestApp } from '../support/http.js';
import { ADMIN_TOKEN, testEnv } from '../support/test-env.js';

let tdb: TestDatabase;
let app: NestFastifyApplication;
let db: Database;
const mailer = new ConsoleMailer();
let seq = 0;
const emails = new Map<TestSession, string>();

const newUser = async (name: string) => {
  const s = new TestSession(app);
  const email = `${name.toLowerCase()}${++seq}@example.com`;
  await s.signUpVerified(mailer, email, name);
  emails.set(s, email);
  return s;
};

const userId = async (s: TestSession) =>
  (await s.request('GET', '/v1/me')).json<{ id: string }>().id;

const befriend = async (a: TestSession, b: TestSession) => {
  const invite = FriendInviteSchema.parse((await a.request('POST', '/v1/friends/invites')).json());
  const res = await b.request('POST', `/v1/friends/invites/${invite.token}/accept`);
  expect(res.statusCode).toBe(200);
  return invite;
};

const createList = async (s: TestSession, visibility: 'private' | 'friends' | 'link') =>
  WishlistSchema.parse(
    (await s.request('POST', '/v1/wishlists', { title: `Lista ${visibility}`, visibility })).json(),
  );

const addItem = async (s: TestSession, listId: string, title = 'Bicicleta') => {
  const res = await s.request('POST', `/v1/wishlists/${listId}/items`, {
    title,
    priceCents: 150_000,
    currency: 'BRL',
    priceSource: 'manual',
  });
  expect(res.statusCode).toBe(201);
  return WishlistItemSchema.parse(res.json());
};

const acceptBriefing = async (s: TestSession, role: 'owner' | 'contributor') => {
  const b = SafetyBriefingSchema.parse(
    (await s.request('GET', `/v1/safety-briefings/${role}`)).json(),
  );
  const res = await s.request('POST', `/v1/safety-briefings/${role}/acceptance`, {
    version: b.version,
    answerId: b.quiz.correctOptionId,
  });
  expect(res.statusCode).toBe(200);
  return SafetyBriefingAcceptanceSchema.parse(res.json());
};

const PIX = {
  keyType: 'random',
  key: '123e4567-e12b-12d1-a456-426655440000',
  beneficiaryName: 'Ana Souza',
  city: 'São Paulo',
} as const;

beforeAll(async () => {
  tdb = await startDatabase();
  app = await createTestApp({ env: testEnv({ DATABASE_URL: tdb.url }), mailer });
  db = app.get<Database>(DATABASE);
});
afterAll(async () => {
  await app?.close();
  await tdb?.stop();
});

describe('friendships', () => {
  it('connects two people with a single-use invite and lets either remove it', async () => {
    const ana = await newUser('Ana');
    const bia = await newUser('Bia');
    const caio = await newUser('Caio');
    const invite = FriendInviteSchema.parse(
      (await ana.request('POST', '/v1/friends/invites')).json(),
    );

    const preview = InvitePreviewSchema.parse(
      (await bia.request('GET', `/v1/friends/invites/${invite.token}`)).json(),
    );
    expect(preview).toMatchObject({
      inviterName: 'Ana',
      inviterEmail: emails.get(ana),
      refusal: null,
      alreadyFriends: false,
    });
    expect(
      InvitePreviewSchema.parse(
        (await ana.request('GET', `/v1/friends/invites/${invite.token}`)).json(),
      ).refusal,
    ).toBe('own_invite');

    const accepted = AcceptInviteResponseSchema.parse(
      (await bia.request('POST', `/v1/friends/invites/${invite.token}/accept`)).json(),
    );
    expect(accepted.friendId).toBe(await userId(ana));
    // Accepting again is harmless; someone else cannot reuse the link.
    expect(
      (await bia.request('POST', `/v1/friends/invites/${invite.token}/accept`)).statusCode,
    ).toBe(200);
    // Once used, the link no longer shows the inviter's e-mail to someone else.
    expect(
      InvitePreviewSchema.parse(
        (await caio.request('GET', `/v1/friends/invites/${invite.token}`)).json(),
      ),
    ).toMatchObject({ refusal: 'invite_used', inviterEmail: null });
    const reuse = await caio.request('POST', `/v1/friends/invites/${invite.token}/accept`);
    expect(reuse.statusCode).toBe(409);
    expect(reuse.json<{ type: string }>().type).toBe('invite_used');

    const anaFriends = FriendListSchema.parse((await ana.request('GET', '/v1/friends')).json());
    expect(anaFriends.items.map((f) => f.name)).toEqual(['Bia']);

    const biaId = await userId(bia);
    expect((await ana.request('DELETE', `/v1/friends/${biaId}`)).statusCode).toBe(204);
    expect(FriendListSchema.parse((await bia.request('GET', '/v1/friends')).json()).items).toEqual(
      [],
    );
  });

  it('refuses expired and unknown invites', async () => {
    const ana = await newUser('Ana');
    const bia = await newUser('Bia');
    const invite = FriendInviteSchema.parse(
      (await ana.request('POST', '/v1/friends/invites')).json(),
    );
    await db.execute(sql`update friend_invites set expires_at = now() - interval '1 minute'`);
    const res = await bia.request('POST', `/v1/friends/invites/${invite.token}/accept`);
    expect(res.json<{ type: string }>().type).toBe('invite_expired');
    expect(
      (await bia.request('GET', '/v1/friends/invites/aaaaaaaaaaaaaaaaaaaaaa')).statusCode,
    ).toBe(404);
  });
});

describe('friend access to lists (IDOR)', () => {
  it('shows friends and link lists to friends only, and lets friends reserve', async () => {
    const ana = await newUser('Ana');
    const bia = await newUser('Bia');
    const eve = await newUser('Eve');
    await befriend(ana, bia);
    const priv = await createList(ana, 'private');
    const friendsOnly = await createList(ana, 'friends');
    await createList(ana, 'link');
    const item = await addItem(ana, friendsOnly.id);
    const anaId = await userId(ana);

    const lists = FriendWishlistsSchema.parse(
      (await bia.request('GET', `/v1/friends/${anaId}/wishlists`)).json(),
    );
    expect(lists.ownerName).toBe('Ana');
    expect(lists.items.map((l) => l.title).sort()).toEqual(['Lista friends', 'Lista link']);

    // A stranger gets "not found" for everything, and so does a friend for a private list.
    expect((await eve.request('GET', `/v1/friends/${anaId}/wishlists`)).statusCode).toBe(404);
    expect((await eve.request('GET', `/v1/friend-wishlists/${friendsOnly.id}`)).statusCode).toBe(
      404,
    );
    expect((await bia.request('GET', `/v1/friend-wishlists/${priv.id}`)).statusCode).toBe(404);
    expect(
      (
        await eve.request(
          'PUT',
          `/v1/friend-wishlists/${friendsOnly.id}/items/${item.id}/reservation`,
          {
            quantity: 1,
          },
        )
      ).statusCode,
    ).toBe(404);

    const view = SharedWishlistSchema.parse(
      (await bia.request('GET', `/v1/friend-wishlists/${friendsOnly.id}`)).json(),
    );
    expect(view.items).toHaveLength(1);
    const reserve = await bia.request(
      'PUT',
      `/v1/friend-wishlists/${friendsOnly.id}/items/${item.id}/reservation`,
      { quantity: 1 },
    );
    expect(reserve.statusCode).toBe(204);
    const after = SharedWishlistSchema.parse(
      (await bia.request('GET', `/v1/friend-wishlists/${friendsOnly.id}`)).json(),
    );
    expect(after.items[0]?.myReservedQuantity).toBe(1);
  });
});

describe('Pix details', () => {
  it('needs a recent sign-in, e-mails the owner, keeps a history and flags key changes', async () => {
    const ana = await newUser('Ana');
    const anaId = await userId(ana);
    await db.execute(
      sql`update sessions set created_at = now() - interval '1 hour' where user_id = ${anaId}`,
    );
    const stale = await ana.request('PUT', '/v1/me/payment-details', PIX);
    expect(stale.statusCode).toBe(403);
    expect(stale.json<{ type: string }>().type).toBe('reauth_required');

    await db.execute(sql`update sessions set created_at = now() where user_id = ${anaId}`);
    const first = MyPaymentDetailsSchema.parse(
      (await ana.request('PUT', '/v1/me/payment-details', PIX)).json(),
    );
    expect(first.details?.keyChangedAt).toBeNull(); // the first key is not a "change"
    const mail = mailer.sent.at(-1);
    expect(mail?.to).toBe(emails.get(ana));
    expect(mail?.text).toContain('cadastrados');
    // Minimal content (ADR-0036): neither the key (not even masked) nor the person's name.
    expect(mail?.text).not.toMatch(/123\*\*\*00|123e4567|Ana/);

    const bad = await ana.request('PUT', '/v1/me/payment-details', {
      ...PIX,
      key: '123',
    });
    expect(bad.statusCode).toBe(400);
    expect(bad.json<{ type: string }>().type).toBe('invalid_pix_key');

    // Data minimization (ADR-0034): keys that identify a person are refused, even when valid.
    for (const personal of [
      { keyType: 'email', key: 'ana@example.com' },
      { keyType: 'phone', key: '11987654321' },
      { keyType: 'cpf', key: '52998224725' },
      { keyType: 'cnpj', key: '11222333000181' },
    ]) {
      const refused = await ana.request('PUT', '/v1/me/payment-details', { ...PIX, ...personal });
      expect(refused.statusCode).toBe(400);
      expect(refused.json<{ type: string }>().type).toBe('pix_key_type_not_accepted');
    }

    const changed = MyPaymentDetailsSchema.parse(
      (
        await ana.request('PUT', '/v1/me/payment-details', {
          ...PIX,
          key: '0f9e8d7c-6b5a-4f3e-9d2c-1b0a99887766',
        })
      ).json(),
    );
    expect(changed.details?.keyChangedAt).not.toBeNull();
    expect(changed.history.map((h) => h.maskedKey)).toEqual(['0f9***66', '123***00']);

    expect((await ana.request('DELETE', '/v1/me/payment-details')).statusCode).toBe(204);
    const removed = MyPaymentDetailsSchema.parse(
      (await ana.request('GET', '/v1/me/payment-details')).json(),
    );
    expect(removed.details).toBeNull();
    expect(removed.history[0]?.action).toBe('removed');
  });
});

describe('pools', () => {
  it('runs a pool end to end: briefings, Pix shown to briefed friends only, declarations, owner confirmation, privacy', async () => {
    const ana = await newUser('Ana');
    const bia = await newUser('Bia');
    const caio = await newUser('Caio');
    const eve = await newUser('Eve');
    await befriend(ana, bia);
    await befriend(ana, caio);
    const list = await createList(ana, 'link');
    const item = await addItem(ana, list.id);

    const noPix = await ana.request('POST', `/v1/wishlists/${list.id}/items/${item.id}/pool`, {
      targetCents: 150_000,
    });
    expect(noPix.json<{ type: string }>().type).toBe('payment_details_missing');
    expect((await ana.request('PUT', '/v1/me/payment-details', PIX)).statusCode).toBe(200);

    // Only the owner can create it.
    expect(
      (
        await bia.request('POST', `/v1/wishlists/${list.id}/items/${item.id}/pool`, {
          targetCents: 1,
        })
      ).statusCode,
    ).toBe(404);
    // The owner briefing comes first; the server, not only the UI, enforces it.
    const createPool = () =>
      ana.request('POST', `/v1/wishlists/${list.id}/items/${item.id}/pool`, {
        targetCents: 150_000,
      });
    const due = await createPool();
    expect(due.statusCode).toBe(403);
    expect(due.json<{ type: string }>().type).toBe('safety_briefing_required');
    const briefing = SafetyBriefingSchema.parse(
      (await ana.request('GET', '/v1/safety-briefings/owner')).json(),
    );
    expect(briefing.acceptedAt).toBeNull();
    expect(briefing.steps.length).toBeGreaterThanOrEqual(3);
    const wrongOption = briefing.quiz.options.find((o) => o.id !== briefing.quiz.correctOptionId);
    const wrong = await ana.request('POST', '/v1/safety-briefings/owner/acceptance', {
      version: briefing.version,
      answerId: wrongOption?.id ?? 'x',
    });
    expect([wrong.statusCode, wrong.json<{ type: string }>().type]).toEqual([422, 'wrong_answer']);
    const stale = await ana.request('POST', '/v1/safety-briefings/owner/acceptance', {
      version: '2000-01-01',
      answerId: briefing.quiz.correctOptionId,
    });
    expect([stale.statusCode, stale.json<{ type: string }>().type]).toEqual([
      409,
      'briefing_outdated',
    ]);
    expect((await ana.request('GET', '/v1/safety-briefings/nobody')).statusCode).toBe(404);
    const first = await acceptBriefing(ana, 'owner');
    expect((await acceptBriefing(ana, 'owner')).acceptedAt).toBe(first.acceptedAt);
    expect(
      SafetyBriefingSchema.parse((await ana.request('GET', '/v1/safety-briefings/owner')).json())
        .acceptedAt,
    ).toBe(first.acceptedAt);
    const pool = OwnerPoolSchema.parse((await createPool()).json());
    expect(
      (
        await ana.request('POST', `/v1/wishlists/${list.id}/items/${item.id}/pool`, {
          targetCents: 1,
        })
      ).statusCode,
    ).toBe(409);

    // A share link alone shows the pool's progress but never the Pix key (ADR-0035).
    const sharedPools = async (s: TestSession) => {
      const res = await s.request('GET', `/v1/shared/${list.shareToken}/pools`);
      expect(res.headers['cache-control']).toBe('private, no-store');
      expect(res.headers['x-robots-tag']).toContain('noindex');
      return PoolViewListSchema.parse(res.json()).items[0];
    };
    const anon = new TestSession(app);
    const anonView = await sharedPools(anon);
    expect([anonView?.payment, anonView?.paymentLock]).toEqual([null, 'sign_in']);
    expect(anonView?.targetCents).toBe(150_000);
    const eveView = await sharedPools(eve);
    expect([eveView?.payment, eveView?.paymentLock]).toEqual([null, 'friends_only']);
    const eveDeclares = await eve.request(
      'POST',
      `/v1/shared/${list.shareToken}/pools/${pool.id}/contributions`,
      { amountCents: 100 },
    );
    expect([eveDeclares.statusCode, eveDeclares.json<{ type: string }>().type]).toEqual([
      403,
      'friends_only',
    ]);
    const ownerPreview = await sharedPools(ana);
    expect([ownerPreview?.payment?.key, ownerPreview?.paymentLock]).toEqual([PIX.key, null]);

    // A friend sees the key only after the contributor briefing, and cannot declare before it.
    const biaBefore = await sharedPools(bia);
    expect([biaBefore?.payment, biaBefore?.paymentLock]).toEqual([null, 'safety_briefing']);
    const early = await bia.request(
      'POST',
      `/v1/friend-wishlists/${list.id}/pools/${pool.id}/contributions`,
      { amountCents: 100 },
    );
    expect([early.statusCode, early.json<{ type: string }>().type]).toEqual([
      403,
      'safety_briefing_required',
    ]);
    await acceptBriefing(bia, 'contributor');
    await acceptBriefing(caio, 'contributor');
    await acceptBriefing(eve, 'contributor');
    expect((await sharedPools(eve))?.paymentLock).toBe('friends_only');

    // Then: the owner's Pix and a valid static BR Code.
    const shared = await sharedPools(bia);
    expect(shared?.paymentLock).toBeNull();
    expect(shared?.payment?.key).toBe(PIX.key);
    const brCode = shared?.payment?.brCode ?? '';
    expect(brCode).toContain('0014br.gov.bcb.pix');
    expect(brCode).toContain('5909Ana Souza6009Sao Paulo');
    expect(crc16(brCode.slice(0, -4))).toBe(brCode.slice(-4));
    expect(shared?.payment?.recentlyChanged).toBe(false);

    // Declarations through the link and through friendship.
    const viaLink = await bia.request(
      'POST',
      `/v1/shared/${list.shareToken}/pools/${pool.id}/contributions`,
      {
        amountCents: 5_000,
        message: 'Feliz aniversário!',
      },
    );
    expect(viaLink.statusCode).toBe(201);
    const biaContribution = ContributionSchema.parse(viaLink.json());
    const viaFriend = await caio.request(
      'POST',
      `/v1/friend-wishlists/${list.id}/pools/${pool.id}/contributions`,
      { amountCents: 7_000, anonymous: true },
    );
    expect(viaFriend.statusCode).toBe(201);
    const caioContribution = ContributionSchema.parse(viaFriend.json());

    // The owner cannot contribute; a stranger cannot reach the friend route.
    expect(
      (
        await ana.request('POST', `/v1/shared/${list.shareToken}/pools/${pool.id}/contributions`, {
          amountCents: 100,
        })
      ).json<{ type: string }>().type,
    ).toBe('own_pool');
    expect(
      (
        await eve.request(
          'POST',
          `/v1/friend-wishlists/${list.id}/pools/${pool.id}/contributions`,
          {
            amountCents: 100,
          },
        )
      ).statusCode,
    ).toBe(404);

    // Friends see only their own declarations; anonymous is anonymous to the owner too.
    const biaView = PoolViewListSchema.parse(
      (await bia.request('GET', `/v1/friend-wishlists/${list.id}/pools`)).json(),
    ).items[0];
    expect(biaView?.declaredCents).toBe(12_000);
    expect(biaView?.myContributions.map((c) => c.amountCents)).toEqual([5_000]);
    const owner = OwnerPoolListSchema.parse(
      (await ana.request('GET', `/v1/wishlists/${list.id}/pools`)).json(),
    ).items[0];
    expect(owner?.contributions.map((c) => [c.contributorName, c.amountCents])).toEqual([
      ['Bia', 5_000],
      [null, 7_000],
    ]);
    expect((await bia.request('GET', `/v1/wishlists/${list.id}/pools`)).statusCode).toBe(404);

    // Owner confirms one and rejects the other; progress separates declared and confirmed.
    const confirmed = OwnerPoolSchema.parse(
      (
        await ana.request(
          'POST',
          `/v1/pools/${pool.id}/contributions/${biaContribution.id}/confirm`,
        )
      ).json(),
    );
    expect([confirmed.declaredCents, confirmed.confirmedCents]).toEqual([12_000, 5_000]);
    const rejected = OwnerPoolSchema.parse(
      (
        await ana.request(
          'POST',
          `/v1/pools/${pool.id}/contributions/${caioContribution.id}/reject`,
        )
      ).json(),
    );
    expect([rejected.declaredCents, rejected.confirmedCents]).toEqual([5_000, 5_000]);
    expect(
      (
        await bia.request(
          'POST',
          `/v1/pools/${pool.id}/contributions/${caioContribution.id}/confirm`,
        )
      ).statusCode,
    ).toBe(404);

    // Withdrawal: only one's own, only before confirmation.
    expect(
      (
        await bia.request('DELETE', `/v1/pools/${pool.id}/contributions/${biaContribution.id}`)
      ).json<{
        type: string;
      }>().type,
    ).toBe('already_confirmed');
    expect(
      (await bia.request('DELETE', `/v1/pools/${pool.id}/contributions/${caioContribution.id}`))
        .statusCode,
    ).toBe(404);
    expect(
      (await caio.request('DELETE', `/v1/pools/${pool.id}/contributions/${caioContribution.id}`))
        .statusCode,
    ).toBe(204);

    // Closing stops new declarations.
    await ana.request('PATCH', `/v1/pools/${pool.id}`, { status: 'closed' });
    expect(
      (
        await bia.request('POST', `/v1/shared/${list.shareToken}/pools/${pool.id}/contributions`, {
          amountCents: 100,
        })
      ).json<{ type: string }>().type,
    ).toBe('pool_closed');

    // A key change shows the 24 h warning to contributors.
    await ana.request('PUT', '/v1/me/payment-details', {
      ...PIX,
      key: '00000000-0000-4000-8000-000000000000',
    });
    const warned = PoolViewListSchema.parse(
      (await bia.request('GET', `/v1/shared/${list.shareToken}/pools`)).json(),
    ).items[0];
    expect(warned?.payment?.recentlyChanged).toBe(true);

    // Removing the Pix details hides them at once.
    await ana.request('DELETE', '/v1/me/payment-details');
    const hidden = PoolViewListSchema.parse(
      (await bia.request('GET', `/v1/shared/${list.shareToken}/pools`)).json(),
    ).items[0];
    expect(hidden?.payment).toBeNull();
  });
});

describe('reports and suspension', () => {
  it('lets a viewer report, and the maintainer suspend and restore a list', async () => {
    const ana = await newUser('Ana');
    const bia = await newUser('Bia');
    const list = await createList(ana, 'link');
    const token = list.shareToken ?? '';
    const report = await bia.request('POST', `/v1/shared/${token}/report`, {
      reason: 'fraud',
      details: 'Chave Pix estranha',
    });
    expect(report.statusCode).toBe(204);
    expect(
      (await ana.request('POST', `/v1/shared/${token}/report`, { reason: 'spam' })).statusCode,
    ).toBe(404);

    const inject = (method: 'GET' | 'POST', url: string, payload?: unknown) =>
      app
        .getHttpAdapter()
        .getInstance()
        .inject({
          method,
          url,
          headers: {
            'x-admin-token': ADMIN_TOKEN,
            ...(payload ? { 'content-type': 'application/json' } : {}),
          },
          ...(payload ? { payload: JSON.stringify(payload) } : {}),
        });
    const reports = (await inject('GET', '/v1/admin/reports')).json<{
      items: { wishlistId: string }[];
    }>();
    expect(reports.items.some((r) => r.wishlistId === list.id)).toBe(true);

    expect(
      (await inject('POST', `/v1/admin/wishlists/${list.id}/suspend`, { reason: 'fraude' }))
        .statusCode,
    ).toBe(204);
    expect((await bia.request('GET', `/v1/shared/${token}`)).statusCode).toBe(404);
    expect((await bia.request('GET', `/v1/shared/${token}/pools`)).statusCode).toBe(404);
    const mine = WishlistSchema.parse(
      (await ana.request('GET', `/v1/wishlists`)).json<{ items: unknown[] }>().items[0],
    );
    expect(mine.suspended).toBe(true);
    const open = (await inject('GET', '/v1/admin/reports')).json<{
      items: { wishlistId: string }[];
    }>();
    expect(open.items.some((r) => r.wishlistId === list.id)).toBe(false);

    expect((await inject('POST', `/v1/admin/wishlists/${list.id}/unsuspend`)).statusCode).toBe(204);
    expect((await bia.request('GET', `/v1/shared/${token}`)).statusCode).toBe(200);
    expect(
      (await app.getHttpAdapter().getInstance().inject({ method: 'GET', url: '/v1/admin/reports' }))
        .statusCode,
    ).toBe(401);
  });
});

describe('data export', () => {
  it('includes friends, Pix details, declarations and briefing acceptances', async () => {
    const ana = await newUser('Ana');
    const bia = await newUser('Bia');
    await befriend(ana, bia);
    await ana.request('PUT', '/v1/me/payment-details', PIX);
    const { data: exported } = (await ana.request('GET', '/v1/me/export')).json<{
      data: {
        friends: { name: string }[];
        paymentDetails: { key: string } | null;
        paymentDetailChanges: unknown[];
      };
    }>();
    expect(exported.friends.map((f) => f.name)).toEqual(['Bia']);
    expect(exported.paymentDetails?.key).toBe(PIX.key);
    expect(exported.paymentDetailChanges).toHaveLength(1);
    await acceptBriefing(ana, 'owner');
    const again = (await ana.request('GET', '/v1/me/export')).json<{
      data: { safetyBriefingsAccepted: { role: string; version: string }[] };
    }>();
    expect(again.data.safetyBriefingsAccepted.map((b) => b.role)).toEqual(['owner']);
  });
});
