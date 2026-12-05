import type { NestFastifyApplication } from '@nestjs/platform-fastify';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { ConsoleMailer } from '../../src/shared/mail/mailers.js';
import { TestSession } from '../support/auth-client.js';
import { startDatabase, type TestDatabase } from '../support/database.js';
import { createTestApp } from '../support/http.js';
import { testEnv } from '../support/test-env.js';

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

describe('authentication (Better Auth on Postgres)', () => {
  it('signs up, requires e-mail verification, then keeps a session cookie', async () => {
    const s = new TestSession(app);
    const signUp = await s.request('POST', '/api/auth/sign-up/email', {
      email: 'ana@example.com',
      password: 'senha-forte-123',
      name: 'Ana',
    });
    expect(signUp.statusCode).toBe(200);

    const before = await s.request('POST', '/api/auth/sign-in/email', {
      email: 'ana@example.com',
      password: 'senha-forte-123',
    });
    expect(before.statusCode).toBe(403); // not verified yet

    const user = await new TestSession(app).signUpVerified(mailer, 'bia@example.com', 'Bia');
    expect(user.id).toMatch(/^[0-9a-f-]{36}$/);
  });

  it('stores passwords as Argon2id hashes', async () => {
    await new TestSession(app).signUpVerified(mailer, 'caio@example.com', 'Caio');
    const rows = await tdb.pool.query<{ password: string }>(
      `select a.password from accounts a join users u on u.id = a.user_id where u.email = 'caio@example.com'`,
    );
    expect(rows.rows[0]?.password).toMatch(/^\$argon2id\$v=19\$m=65536,t=3,p=4\$/);
  });

  it('sets HttpOnly SameSite=Lax session cookies', async () => {
    const s = new TestSession(app);
    await s.signUpVerified(mailer, 'davi@example.com', 'Davi');
    const res = await s.request('POST', '/api/auth/sign-in/email', {
      email: 'davi@example.com',
      password: 'senha-forte-123',
    });
    const cookies = ([] as string[]).concat(res.headers['set-cookie'] ?? []);
    const session = cookies.find((c) => c.startsWith('w2f.session_token='));
    expect(session).toMatch(/HttpOnly/i);
    expect(session).toMatch(/SameSite=Lax/i);
  });

  it('does not reveal whether an e-mail is registered on sign-up', async () => {
    const s = new TestSession(app);
    await s.signUpVerified(mailer, 'eva@example.com', 'Eva');
    const again = await new TestSession(app).request('POST', '/api/auth/sign-up/email', {
      email: 'eva@example.com',
      password: 'outra-senha-456',
      name: 'Outra',
    });
    expect(again.statusCode).toBe(200);
  });

  it('rate-limits repeated sign-in attempts from one client', async () => {
    const s = new TestSession(app);
    const codes: number[] = [];
    for (let i = 0; i < 7; i++) {
      codes.push(
        (
          await s.request('POST', '/api/auth/sign-in/email', {
            email: 'x@example.com',
            password: 'wrong-password-1',
          })
        ).statusCode,
      );
    }
    expect(codes).toContain(429);
  });

  it('refuses cross-site state-changing requests', async () => {
    const res = await app
      .getHttpAdapter()
      .getInstance()
      .inject({
        method: 'POST',
        url: '/v1/stores',
        headers: { origin: 'https://evil.example' },
        payload: {},
      });
    expect(res.statusCode).toBe(403);
  });
});
