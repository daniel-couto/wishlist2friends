import type { NestFastifyApplication } from '@nestjs/platform-fastify';
import { MobileTokenPairSchema, WishlistSchema } from '@w2f/contracts';
import { sql } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { DATABASE, type Database } from '../../src/shared/db/database.js';
import { ConsoleMailer } from '../../src/shared/mail/mailers.js';
import { TestSession } from '../support/auth-client.js';
import { startDatabase, type TestDatabase } from '../support/database.js';
import { createTestApp } from '../support/http.js';
import { testEnv } from '../support/test-env.js';

let tdb: TestDatabase;
let app: NestFastifyApplication;
let db: Database;
const mailer = new ConsoleMailer();
const PASSWORD = 'senha-forte-123';
let seq = 0;

/** A request as the Android app makes it: no cookies, no Origin, optional bearer token. */
const mobile = (
  method: 'GET' | 'POST' | 'PUT',
  url: string,
  payload?: unknown,
  accessToken?: string,
  ip = '198.51.100.7',
) =>
  app
    .getHttpAdapter()
    .getInstance()
    .inject({
      method,
      url,
      headers: {
        'x-forwarded-for': ip,
        ...(accessToken ? { authorization: `Bearer ${accessToken}` } : {}),
        ...(payload !== undefined ? { 'content-type': 'application/json' } : {}),
      },
      ...(payload !== undefined ? { payload: JSON.stringify(payload) } : {}),
    });

const newVerifiedUser = async () => {
  const email = `mobile${++seq}@example.com`;
  await new TestSession(app).signUpVerified(mailer, email, 'Ana', PASSWORD);
  return email;
};

const signIn = async (email: string) => {
  const res = await mobile('POST', '/v1/mobile/sign-in', { email, password: PASSWORD });
  expect(res.statusCode).toBe(200);
  return MobileTokenPairSchema.parse(res.json());
};

beforeAll(async () => {
  tdb = await startDatabase();
  app = await createTestApp({ env: testEnv({ DATABASE_URL: tdb.url }), mailer });
  db = app.get<Database>(DATABASE);
});
afterAll(async () => {
  await app?.close();
  await tdb?.stop();
});

describe('Android token flow', () => {
  it('signs in, calls the api with a bearer token, rotates the refresh token and signs out', async () => {
    const email = await newVerifiedUser();
    const pair = await signIn(email);
    expect(pair.accessTokenExpiresIn).toBe(900);

    const me = await mobile('GET', '/v1/me', undefined, pair.accessToken);
    expect(me.json<{ email: string }>().email).toBe(email);
    const created = await mobile(
      'POST',
      '/v1/wishlists',
      { title: 'Do celular', visibility: 'private' },
      pair.accessToken,
    );
    expect(created.statusCode).toBe(201);
    WishlistSchema.parse(created.json());

    const next = MobileTokenPairSchema.parse(
      (await mobile('POST', '/v1/mobile/token', { refreshToken: pair.refreshToken })).json(),
    );
    expect(next.refreshToken).not.toBe(pair.refreshToken);
    expect((await mobile('GET', '/v1/me', undefined, next.accessToken)).statusCode).toBe(200);

    const signOut = await mobile('POST', '/v1/mobile/sign-out', {
      refreshToken: next.refreshToken,
    });
    expect(signOut.statusCode).toBe(204);
    // The access token dies with its session, before its 15 minutes are up.
    expect((await mobile('GET', '/v1/me', undefined, next.accessToken)).statusCode).toBe(401);
    expect(
      (await mobile('POST', '/v1/mobile/token', { refreshToken: next.refreshToken })).statusCode,
    ).toBe(401);
  });

  it('treats reuse of a spent refresh token as theft and revokes the session', async () => {
    const email = await newVerifiedUser();
    const first = await signIn(email);
    const second = MobileTokenPairSchema.parse(
      (await mobile('POST', '/v1/mobile/token', { refreshToken: first.refreshToken })).json(),
    );
    const replay = await mobile('POST', '/v1/mobile/token', { refreshToken: first.refreshToken });
    expect(replay.statusCode).toBe(401);
    expect(replay.json<{ type: string }>().type).toBe('invalid_refresh_token');
    expect(
      (await mobile('POST', '/v1/mobile/token', { refreshToken: second.refreshToken })).statusCode,
    ).toBe(401);
    expect((await mobile('GET', '/v1/me', undefined, second.accessToken)).statusCode).toBe(401);
  });

  it('rejects bad credentials, unverified e-mails, forged and expired tokens', async () => {
    const email = await newVerifiedUser();
    const wrong = await mobile(
      'POST',
      '/v1/mobile/sign-in',
      { email, password: 'errada-errada-1' },
      undefined,
      '198.51.100.8',
    );
    expect(wrong.statusCode).toBe(401);

    const unverified = `unverified${++seq}@example.com`;
    await new TestSession(app).request('POST', '/api/auth/sign-up/email', {
      email: unverified,
      password: PASSWORD,
      name: 'Bia',
    });
    const notVerified = await mobile(
      'POST',
      '/v1/mobile/sign-in',
      { email: unverified, password: PASSWORD },
      undefined,
      '198.51.100.9',
    );
    expect(notVerified.statusCode).toBe(403);
    expect(notVerified.json<{ type: string }>().type).toBe('EMAIL_NOT_VERIFIED');

    const pair = await signIn(email);
    const [header, payload] = pair.accessToken.split('.');
    const forged = `${header}.${payload}.AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA`;
    expect((await mobile('GET', '/v1/me', undefined, forged)).statusCode).toBe(401);
    // A malformed Authorization header never falls back to cookies.
    expect((await mobile('GET', '/v1/me', undefined, 'not-a-jwt')).statusCode).toBe(401);

    await db.execute(
      sql`update mobile_refresh_tokens set expires_at = now() - interval '1 second'`,
    );
    expect(
      (await mobile('POST', '/v1/mobile/token', { refreshToken: pair.refreshToken })).statusCode,
    ).toBe(401);
  });

  it('limits sign-in attempts per e-mail', async () => {
    const email = await newVerifiedUser();
    const statuses: number[] = [];
    for (let i = 0; i < 6; i++) {
      const r = await mobile(
        'POST',
        '/v1/mobile/sign-in',
        { email, password: 'errada-errada-1' },
        undefined,
        `198.51.100.${20 + i}`,
      );
      statuses.push(r.statusCode);
    }
    expect(statuses.at(-1)).toBe(429);
  });
});
