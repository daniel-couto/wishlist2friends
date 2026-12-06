import type { NestFastifyApplication } from '@nestjs/platform-fastify';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { PurgeExpiredData } from '../../src/modules/privacy/privacy.public.js';
import { ConsoleMailer } from '../../src/shared/mail/mailers.js';
import { TestSession } from '../support/auth-client.js';
import { startDatabase, type TestDatabase } from '../support/database.js';
import { createTestApp } from '../support/http.js';
import { testEnv } from '../support/test-env.js';

/** ADR-0034: what the app must not keep, and what the daily purge deletes. */
let tdb: TestDatabase;
let app: NestFastifyApplication;
const mailer = new ConsoleMailer();

beforeAll(async () => {
  tdb = await startDatabase();
  app = await createTestApp({ env: testEnv({ DATABASE_URL: tdb.url }), mailer });
});
afterAll(async () => {
  await app?.close();
  await tdb?.stop();
});

describe('data minimization', () => {
  it('keeps no IP address or user agent on sessions and no photo on users', async () => {
    const s = new TestSession(app);
    const user = await s.signUpVerified(mailer, 'ana@example.com', 'Ana');
    await tdb.pool.query(`update users set image = 'https://example.com/me.jpg' where id = $1`, [
      user.id,
    ]);
    const signIn = await s.request('POST', '/api/auth/sign-in/email', {
      email: 'ana@example.com',
      password: 'senha-forte-123',
    });
    expect(signIn.statusCode).toBe(200);
    // Any later Better Auth write to the user goes through the hook as well.
    expect((await s.request('POST', '/api/auth/update-user', { name: 'Ana S.' })).statusCode).toBe(
      200,
    );

    const sessions = await tdb.pool.query<{ ip_address: string | null; user_agent: string | null }>(
      `select ip_address, user_agent from sessions where user_id = $1`,
      [user.id],
    );
    expect(sessions.rows.length).toBeGreaterThan(0);
    for (const row of sessions.rows) expect(row).toEqual({ ip_address: null, user_agent: null });
    const users = await tdb.pool.query<{ image: string | null; name: string }>(
      `select image, name from users where id = $1`,
      [user.id],
    );
    expect(users.rows[0]).toEqual({ image: null, name: 'Ana S.' });
  });

  it('purges expired sessions, links, invites, old resolved reports and old Pix history', async () => {
    const owner = await new TestSession(app).signUpVerified(mailer, 'bia@example.com', 'Bia');
    const q = (text: string, values: unknown[] = []) => tdb.pool.query(text, values);
    const old = "now() - interval '400 days'";

    await q(
      `insert into sessions (user_id, token, expires_at) values ($1, 'live', now() + interval '1 day'), ($1, 'dead', now() - interval '1 minute')`,
      [owner.id],
    );
    await q(
      `insert into verifications (identifier, value, expires_at) values ('a', 'x', now() - interval '1 minute'), ('b', 'y', now() + interval '1 hour')`,
    );
    await q(
      `insert into friend_invites (id, inviter_id, token_hash, created_at, expires_at) values
        (gen_random_uuid(), $1, 'expired', ${old}, now() - interval '1 day'),
        (gen_random_uuid(), $1, 'valid', now(), now() + interval '7 days')`,
      [owner.id],
    );
    const list = await q(
      `insert into wishlists (id, owner_id, title, visibility, created_at, updated_at) values (gen_random_uuid(), $1, 'L', 'private', now(), now()) returning id`,
      [owner.id],
    );
    const listId = (list.rows[0] as { id: string }).id;
    await q(
      `insert into wishlist_reports (id, wishlist_id, reason, created_at, resolved_at) values
        (gen_random_uuid(), $1, 'spam', ${old}, ${old}),
        (gen_random_uuid(), $1, 'spam', now(), now()),
        (gen_random_uuid(), $1, 'spam', ${old}, null)`,
      [listId],
    );
    await q(
      `insert into payment_detail_changes (user_id, changed_at, action, key_type, masked_key, key_fingerprint) values
        ($1, ${old}, 'set', 'random', 'aaa***11', 'f1'),
        ($1, now() - interval '390 days', 'set', 'random', 'bbb***22', 'f2'),
        ($2, ${old}, 'set', 'random', 'ccc***33', 'f3')`,
      [
        owner.id,
        (await new TestSession(app).signUpVerified(mailer, 'caio@example.com', 'Caio')).id,
      ],
    );

    await q(
      `insert into users (name, email, email_verified, created_at) values
        ('Old', 'never-confirmed@example.com', false, now() - interval '8 days'),
        ('New', 'just-signed-up@example.com', false, now())`,
    );

    const report = await app.get(PurgeExpiredData).execute();
    expect(report).toMatchObject({
      verifications: expect.any(Number) as number,
      friendInvites: 1,
      resolvedReports: 1,
      pixHistory: 1,
      unverifiedAccounts: 1,
    });
    expect(
      (await q(`select email from users where email_verified = false order by email`)).rows,
    ).toEqual([{ email: 'just-signed-up@example.com' }]);
    expect(report.sessions).toBeGreaterThanOrEqual(1);

    const tokens = await q(`select token from sessions where token in ('live', 'dead')`);
    expect(tokens.rows).toEqual([{ token: 'live' }]);
    expect(
      (await q(`select identifier from verifications where identifier in ('a','b')`)).rows,
    ).toEqual([{ identifier: 'b' }]);
    expect((await q(`select token_hash from friend_invites`)).rows).toEqual([
      { token_hash: 'valid' },
    ]);
    expect((await q(`select count(*)::int as n from wishlist_reports`)).rows[0]).toEqual({ n: 2 });
    // Bia keeps her newest row (it detects the next key swap); Caio's only row stays too.
    expect(
      (await q(`select masked_key from payment_detail_changes order by masked_key`)).rows,
    ).toEqual([{ masked_key: 'bbb***22' }, { masked_key: 'ccc***33' }]);

    // Idempotent.
    expect(Object.values(await app.get(PurgeExpiredData).execute()).every((n) => n === 0)).toBe(
      true,
    );
  });
});
