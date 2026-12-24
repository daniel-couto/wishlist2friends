import type { NestFastifyApplication } from '@nestjs/platform-fastify';
import { MobileTokenPairSchema } from '@w2f/contracts';
import { exportJWK, generateKeyPair, SignJWT, type CryptoKey } from 'jose';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { ConsoleMailer } from '../../src/shared/mail/mailers.js';
import { TestSession } from '../support/auth-client.js';
import { startDatabase, type TestDatabase } from '../support/database.js';
import { createTestApp } from '../support/http.js';
import { testEnv } from '../support/test-env.js';

/**
 * Google sign-in from the Android app (ADR-0043): the app sends the ID token it got from Credential
 * Manager. Only Google's key endpoint is faked; signature, audience, nonce and linking are real.
 */
const CLIENT_ID = 'test-client.apps.googleusercontent.com';
const NONCE = 'nonce-0123456789abcdef';

let tdb: TestDatabase;
let app: NestFastifyApplication;
let appWithFlagOff: NestFastifyApplication;
const mailer = new ConsoleMailer();
let googleKey: CryptoKey;
let ipSeq = 0;

const google = {
  GOOGLE_CLIENT_ID: CLIENT_ID,
  GOOGLE_CLIENT_SECRET: 'test-secret',
};

beforeAll(async () => {
  const pair = await generateKeyPair('RS256');
  googleKey = pair.privateKey;
  const jwk = { ...(await exportJWK(pair.publicKey)), kid: 'test-kid', alg: 'RS256', use: 'sig' };
  const realFetch = globalThis.fetch;
  vi.spyOn(globalThis, 'fetch').mockImplementation((input, init) => {
    const url = input instanceof Request ? input.url : String(input);
    if (url.startsWith('https://www.googleapis.com/oauth2/v3/certs')) {
      return Promise.resolve(Response.json({ keys: [jwk] }));
    }
    return realFetch(input, init);
  });
  tdb = await startDatabase();
  app = await createTestApp({
    env: testEnv({ DATABASE_URL: tdb.url, ...google, GOOGLE_ANDROID_SIGN_IN: 'on' }),
    mailer,
  });
  appWithFlagOff = await createTestApp({
    env: testEnv({ DATABASE_URL: tdb.url, ...google }),
    mailer,
  });
});
afterAll(async () => {
  vi.restoreAllMocks();
  await appWithFlagOff?.close();
  await app?.close();
  await tdb?.stop();
});

interface Claims {
  sub: string;
  email: string;
  email_verified?: boolean;
  name?: string;
  nonce?: string;
  audience?: string;
}

const idToken = (
  { audience = CLIENT_ID, ...claims }: Claims,
  key: CryptoKey = googleKey,
): Promise<string> =>
  new SignJWT({ email_verified: true, name: 'Nome do Google', nonce: NONCE, ...claims })
    .setProtectedHeader({ alg: 'RS256', kid: 'test-kid' })
    .setIssuer('https://accounts.google.com')
    .setAudience(audience)
    .setIssuedAt()
    .setExpirationTime('5m')
    .sign(key);

/** A request as the Android app makes it; each call comes from its own IP unless told otherwise. */
const send = (
  method: 'GET' | 'POST',
  url: string,
  options: {
    payload?: unknown;
    accessToken?: string;
    ip?: string;
    on?: NestFastifyApplication;
  } = {},
) =>
  (options.on ?? app)
    .getHttpAdapter()
    .getInstance()
    .inject({
      method,
      url,
      headers: {
        'x-forwarded-for': options.ip ?? `198.51.100.${++ipSeq}`,
        ...(options.accessToken ? { authorization: `Bearer ${options.accessToken}` } : {}),
        ...(options.payload ? { 'content-type': 'application/json' } : {}),
      },
      ...(options.payload ? { payload: JSON.stringify(options.payload) } : {}),
    });

const googleSignIn = async (claims: Claims, key?: CryptoKey) =>
  send('POST', '/v1/mobile/google-sign-in', {
    payload: { idToken: await idToken(claims, key), nonce: NONCE },
  });

describe('Google sign-in from the Android app', () => {
  it('tells the app which client id to use only when the flag is on', async () => {
    const on = await send('GET', '/v1/mobile/config');
    expect(on.statusCode).toBe(200);
    expect(on.json()).toEqual({ googleClientId: CLIENT_ID });

    const off = await send('GET', '/v1/mobile/config', { on: appWithFlagOff });
    expect(off.json()).toEqual({ googleClientId: null });
  });

  it('creates the account on first sign-in, signs in the same one later, and keeps no photo or token', async () => {
    const claims = { sub: 'm-1', email: 'lia@gmail.com', name: 'Lia' };
    const first = await googleSignIn(claims);
    expect(first.statusCode).toBe(200);
    const pair = MobileTokenPairSchema.parse(first.json());
    const me = await send('GET', '/v1/me', { accessToken: pair.accessToken });
    expect(me.json()).toMatchObject({ email: 'lia@gmail.com', name: 'Lia' });

    const second = MobileTokenPairSchema.parse((await googleSignIn(claims)).json());
    const again = await send('GET', '/v1/me', { accessToken: second.accessToken });
    expect(again.json<{ id: string }>().id).toBe(me.json<{ id: string }>().id);

    const rows = await tdb.pool.query(
      `select u.email_verified, u.image, a.provider_id, a.access_token, a.id_token
         from users u join accounts a on a.user_id = u.id where u.email = 'lia@gmail.com'`,
    );
    expect(rows.rows).toEqual([
      {
        email_verified: true,
        image: null,
        provider_id: 'google',
        access_token: null,
        id_token: null,
      },
    ]);
  });

  it('enters the confirmed account with the same e-mail and tells the owner', async () => {
    const owner = await new TestSession(app).signUpVerified(mailer, 'mauro@gmail.com', 'Mauro');
    const sentBefore = mailer.sent.length;
    const res = await googleSignIn({ sub: 'm-2', email: 'mauro@gmail.com' });
    const { accessToken } = MobileTokenPairSchema.parse(res.json());
    const me = await send('GET', '/v1/me', { accessToken });
    expect(me.json()).toMatchObject({ id: owner.id, name: 'Mauro' });
    expect(mailer.sent.slice(sentBefore).map((m) => m.subject)).toEqual([
      'Google conectado à sua conta no Wish2Friends',
    ]);
  });

  it('does not enter an account whose e-mail was never confirmed (pre-account takeover)', async () => {
    await new TestSession(app).request('POST', '/api/auth/sign-up/email', {
      email: 'nina@gmail.com',
      password: 'senha-do-atacante',
      name: 'Atacante',
    });
    const res = await googleSignIn({ sub: 'm-3', email: 'nina@gmail.com' });
    expect(res.statusCode).toBe(403);
    expect(res.json()).toMatchObject({ type: 'account_not_linked' });
  });

  it('refuses an address that Google did not verify and sends it a confirmation link', async () => {
    const res = await googleSignIn({
      sub: 'm-4',
      email: 'otto@empresa.example',
      email_verified: false,
    });
    expect(res.statusCode).toBe(403);
    expect(res.json()).toMatchObject({ type: 'EMAIL_NOT_VERIFIED' });
    await vi.waitFor(() =>
      expect(mailer.sent.filter((m) => m.to === 'otto@empresa.example')).toHaveLength(1),
    );
  });

  it('refuses a token made for another app, for another request, or not signed by Google', async () => {
    const claims = { sub: 'm-5', email: 'pia@gmail.com' };
    const otherKey = (await generateKeyPair('RS256')).privateKey;
    const refused = [
      await googleSignIn({ ...claims, audience: 'other.apps.googleusercontent.com' }),
      await googleSignIn({ ...claims, nonce: 'another-nonce-0123456789' }),
      await googleSignIn(claims, otherKey),
    ];
    expect(refused.map((r) => r.statusCode)).toEqual([401, 401, 401]);
    const users = await tdb.pool.query(`select 1 from users where email = 'pia@gmail.com'`);
    expect(users.rows).toHaveLength(0);
  });

  it('does not exist while the flag is off', async () => {
    const res = await send('POST', '/v1/mobile/google-sign-in', {
      payload: { idToken: await idToken({ sub: 'm-6', email: 'rui@gmail.com' }), nonce: NONCE },
      on: appWithFlagOff,
    });
    expect(res.statusCode).toBe(404);
  });

  it('limits attempts per IP', async () => {
    const attempt = () =>
      send('POST', '/v1/mobile/google-sign-in', {
        payload: { idToken: 'not-a-token', nonce: NONCE },
        ip: '203.0.113.9',
      });
    const codes: number[] = [];
    for (let i = 0; i < 6; i++) codes.push((await attempt()).statusCode);
    expect(codes).toEqual([401, 401, 401, 401, 401, 429]);
  });
});
