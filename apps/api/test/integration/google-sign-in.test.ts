import type { NestFastifyApplication } from '@nestjs/platform-fastify';
import { exportJWK, generateKeyPair, SignJWT, type CryptoKey } from 'jose';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { ConsoleMailer } from '../../src/shared/mail/mailers.js';
import { TestSession } from '../support/auth-client.js';
import { startDatabase, type TestDatabase } from '../support/database.js';
import { createTestApp } from '../support/http.js';
import { testEnv } from '../support/test-env.js';

/**
 * Google sign-in end to end (ADR-0039), with Google faked at the network edge: the token endpoint
 * answers with an ID token signed by a local key and the JWKS endpoint publishes that key. Everything
 * between (state, PKCE, nonce, account linking, sessions) is the real Better Auth flow.
 */
const CLIENT_ID = 'test-client.apps.googleusercontent.com';

let tdb: TestDatabase;
let app: NestFastifyApplication;
const mailer = new ConsoleMailer();
let privateKey: CryptoKey;
let jwk: Record<string, unknown>;
let nextProfile: { sub: string; email: string; email_verified: boolean; name: string };

beforeAll(async () => {
  const pair = await generateKeyPair('RS256');
  privateKey = pair.privateKey;
  jwk = { ...(await exportJWK(pair.publicKey)), kid: 'test-kid', alg: 'RS256', use: 'sig' };
  tdb = await startDatabase();
  app = await createTestApp({
    env: testEnv({
      DATABASE_URL: tdb.url,
      GOOGLE_CLIENT_ID: CLIENT_ID,
      GOOGLE_CLIENT_SECRET: 'test-secret',
    }),
    mailer,
  });
});
afterAll(async () => {
  await app?.close();
  await tdb?.stop();
});
afterEach(() => vi.restoreAllMocks());

function fakeGoogle(nonce: string | null) {
  const realFetch = globalThis.fetch;
  vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
    const url = input instanceof Request ? input.url : String(input);
    if (url.startsWith('https://oauth2.googleapis.com/token')) {
      const idToken = await new SignJWT({
        ...nextProfile,
        picture: 'https://lh3.googleusercontent.com/photo.jpg',
        ...(nonce ? { nonce } : {}),
      })
        .setProtectedHeader({ alg: 'RS256', kid: 'test-kid' })
        .setIssuer('https://accounts.google.com')
        .setAudience(CLIENT_ID)
        .setIssuedAt()
        .setExpirationTime('5m')
        .sign(privateKey);
      return Response.json({
        access_token: 'ya29.test',
        expires_in: 3599,
        token_type: 'Bearer',
        scope: 'openid email profile',
        id_token: idToken,
      });
    }
    if (url.startsWith('https://www.googleapis.com/oauth2/v3/certs')) {
      return Response.json({ keys: [jwk] });
    }
    return realFetch(input, init);
  });
}

/** Clicks "Continuar com Google", "consents" at Google and follows the callback. */
async function continueWithGoogle(s: TestSession, profile: typeof nextProfile) {
  nextProfile = profile;
  const start = await s.request('POST', '/api/auth/sign-in/social', {
    provider: 'google',
    callbackURL: '/listas',
    errorCallbackURL: '/entrar',
  });
  expect(start.statusCode).toBe(200);
  const authorize = new URL(start.json<{ url: string }>().url);
  expect(authorize.origin).toBe('https://accounts.google.com');
  expect(authorize.searchParams.get('prompt')).toBe('select_account');
  fakeGoogle(authorize.searchParams.get('nonce'));
  const state = authorize.searchParams.get('state') ?? '';
  const callback = await s.request(
    'GET',
    `/api/auth/callback/google?code=test-code&state=${encodeURIComponent(state)}`,
  );
  vi.restoreAllMocks();
  return { status: callback.statusCode, location: String(callback.headers.location ?? '') };
}

async function me(s: TestSession) {
  const res = await s.request('GET', '/api/auth/get-session');
  return res.json<{ user: { id: string; email: string; name: string } } | null>();
}

describe('Google sign-in', () => {
  it('creates a verified account on first sign-in and keeps no photo or Google tokens', async () => {
    const s = new TestSession(app);
    const result = await continueWithGoogle(s, {
      sub: 'google-sub-1',
      email: 'gabi@gmail.com',
      email_verified: true,
      name: 'Gabi',
    });
    expect(result.status).toBe(302);
    expect(result.location).toContain('/listas');
    expect((await me(s))?.user.email).toBe('gabi@gmail.com');

    const rows = await tdb.pool.query<Record<string, unknown>>(
      `select u.email_verified, u.image, a.provider_id, a.account_id, a.access_token, a.refresh_token,
              a.id_token, a.scope
         from users u join accounts a on a.user_id = u.id where u.email = 'gabi@gmail.com'`,
    );
    expect(rows.rows).toEqual([
      {
        email_verified: true,
        image: null,
        provider_id: 'google',
        account_id: 'google-sub-1',
        access_token: null,
        refresh_token: null,
        id_token: null,
        scope: null,
      },
    ]);
    expect(mailer.sent.filter((m) => m.to === 'gabi@gmail.com')).toHaveLength(0);
  });

  it('links Google to a confirmed e-mail account, keeps the password and tells the owner', async () => {
    const owner = new TestSession(app);
    const created = await owner.signUpVerified(mailer, 'hugo@gmail.com', 'Hugo');
    const sentBefore = mailer.sent.length;

    const s = new TestSession(app);
    const result = await continueWithGoogle(s, {
      sub: 'google-sub-2',
      email: 'hugo@gmail.com',
      email_verified: true,
      name: 'Nome do Google',
    });
    expect(result.location).toContain('/listas');
    const session = await me(s);
    expect(session?.user.id).toBe(created.id);
    expect(session?.user.name).toBe('Hugo'); // the Google profile does not overwrite the name

    const password = await new TestSession(app).request('POST', '/api/auth/sign-in/email', {
      email: 'hugo@gmail.com',
      password: 'senha-forte-123',
    });
    expect(password.statusCode).toBe(200);

    const notices = mailer.sent.slice(sentBefore).filter((m) => m.to === 'hugo@gmail.com');
    expect(notices.map((m) => m.subject)).toEqual(['Google conectado à sua conta no Wish2Friends']);
  });

  it('does not link to an account whose e-mail was never confirmed (pre-account takeover)', async () => {
    // Someone registers the victim's address with a password they know, and never confirms it.
    const attacker = new TestSession(app);
    const signUp = await attacker.request('POST', '/api/auth/sign-up/email', {
      email: 'iris@gmail.com',
      password: 'senha-do-atacante',
      name: 'Atacante',
    });
    expect(signUp.statusCode).toBe(200);

    const victim = new TestSession(app);
    const result = await continueWithGoogle(victim, {
      sub: 'google-sub-3',
      email: 'iris@gmail.com',
      email_verified: true,
      name: 'Iris',
    });
    expect(result.location).toMatch(/\/entrar\?error=account_not_linked/);
    expect(await me(victim)).toBeNull();

    const rows = await tdb.pool.query(
      `select a.provider_id from accounts a join users u on u.id = a.user_id
        where u.email = 'iris@gmail.com'`,
    );
    expect(rows.rows).toEqual([{ provider_id: 'credential' }]);
    // The attacker's password still cannot sign in: the address stays unconfirmed.
    const tryPassword = await new TestSession(app).request('POST', '/api/auth/sign-in/email', {
      email: 'iris@gmail.com',
      password: 'senha-do-atacante',
    });
    expect(tryPassword.statusCode).toBe(403);
  });

  it('gives no session for a Google address that Google did not verify', async () => {
    const s = new TestSession(app);
    const result = await continueWithGoogle(s, {
      sub: 'google-sub-4',
      email: 'joao@empresa.example',
      email_verified: false,
      name: 'João',
    });
    expect(result.location).toMatch(/\/entrar\?error=/);
    expect(await me(s)).toBeNull();
  });

  it('lets a Google-only account set a password through "forgot password"', async () => {
    const s = new TestSession(app);
    await continueWithGoogle(s, {
      sub: 'google-sub-5',
      email: 'kika@gmail.com',
      email_verified: true,
      name: 'Kika',
    });
    const before = mailer.sent.length;
    const ask = await new TestSession(app).request('POST', '/api/auth/request-password-reset', {
      email: 'kika@gmail.com',
      redirectTo: '/redefinir-senha',
    });
    expect(ask.statusCode).toBe(200);
    await new Promise((resolve) => setImmediate(resolve));
    const mail = mailer.sent.slice(before).find((m) => m.to === 'kika@gmail.com');
    const token = /reset-password\/([^?\s"]+)/.exec(mail?.text ?? '')?.[1];
    expect(token).toBeTruthy();
    const reset = await new TestSession(app).request('POST', '/api/auth/reset-password', {
      token,
      newPassword: 'senha-nova-kika-1',
    });
    expect(reset.statusCode).toBe(200);
    const signIn = await new TestSession(app).request('POST', '/api/auth/sign-in/email', {
      email: 'kika@gmail.com',
      password: 'senha-nova-kika-1',
    });
    expect(signIn.statusCode).toBe(200);
  });
});
