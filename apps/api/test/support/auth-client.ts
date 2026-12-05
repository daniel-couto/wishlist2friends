import type { NestFastifyApplication } from '@nestjs/platform-fastify';
import type { ConsoleMailer } from '../../src/shared/mail/mailers.js';

const ORIGIN = 'http://localhost:3000';

/** Minimal cookie jar over fastify.inject for end-to-end auth flows in tests. */
export class TestSession {
  private cookies = new Map<string, string>();
  private static counter = 0;
  /** Each session looks like a different client IP, so auth rate limits apply per test client. */
  readonly ip = `203.0.113.${(TestSession.counter++ % 250) + 1}`;

  constructor(private readonly app: NestFastifyApplication) {}

  get cookieHeader(): string {
    return [...this.cookies].map(([k, v]) => `${k}=${v}`).join('; ');
  }

  async request(
    method: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE',
    url: string,
    payload?: unknown,
  ) {
    const res = await this.app
      .getHttpAdapter()
      .getInstance()
      .inject({
        method,
        url,
        headers: {
          origin: ORIGIN,
          'x-forwarded-for': this.ip,
          ...(this.cookies.size ? { cookie: this.cookieHeader } : {}),
          ...(payload !== undefined ? { 'content-type': 'application/json' } : {}),
        },
        ...(payload !== undefined ? { payload: JSON.stringify(payload) } : {}),
      });
    const setCookie = res.headers['set-cookie'];
    for (const c of Array.isArray(setCookie) ? setCookie : setCookie ? [setCookie] : []) {
      const [pair] = c.split(';');
      const [name, ...rest] = (pair ?? '').split('=');
      if (name) {
        const value = rest.join('=');
        if (value === '' || /max-age=0/i.test(c)) this.cookies.delete(name.trim());
        else this.cookies.set(name.trim(), value);
      }
    }
    return res;
  }

  /** Signs up, follows the verification link from the captured e-mail, and ends signed in. */
  async signUpVerified(
    mailer: ConsoleMailer,
    email: string,
    name = 'Teste',
    password = 'senha-forte-123',
  ) {
    const signUp = await this.request('POST', '/api/auth/sign-up/email', { email, password, name });
    if (signUp.statusCode !== 200)
      throw new Error(`sign-up failed: ${signUp.statusCode} ${signUp.body}`);
    const mail = [...mailer.sent].reverse().find((m) => m.to === email);
    const link = mail?.text.match(/https?:\/\/\S+/)?.[0];
    if (!link) throw new Error('verification e-mail not captured');
    const u = new URL(link);
    await this.request('GET', `${u.pathname}${u.search}`);
    const session = await this.request('GET', '/api/auth/get-session');
    const body = session.json<{ user?: { id: string } } | null>();
    if (!body?.user) throw new Error(`not signed in after verification: ${session.body}`);
    return body.user;
  }
}
