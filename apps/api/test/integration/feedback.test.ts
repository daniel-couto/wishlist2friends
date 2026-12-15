import type { NestFastifyApplication } from '@nestjs/platform-fastify';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { PurgeExpiredData } from '../../src/modules/privacy/privacy.public.js';
import { ConsoleMailer } from '../../src/shared/mail/mailers.js';
import { TestSession } from '../support/auth-client.js';
import { startDatabase, type TestDatabase } from '../support/database.js';
import { createTestApp } from '../support/http.js';
import { ADMIN_TOKEN, testEnv } from '../support/test-env.js';

/** ADR-0037: in-app feedback and the maintainer's inbox. */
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

const admin = (method: 'GET' | 'PATCH', url: string, payload?: unknown, token = ADMIN_TOKEN) =>
  app
    .getHttpAdapter()
    .getInstance()
    .inject({
      method,
      url,
      headers: {
        'x-admin-token': token,
        ...(payload !== undefined ? { 'content-type': 'application/json' } : {}),
      },
      ...(payload !== undefined ? { payload: JSON.stringify(payload) } : {}),
    });

interface Item {
  id: string;
  kind: string;
  message: string;
  page: string | null;
  status: string;
  adminNote: string | null;
  signedIn: boolean;
  contactEmail: string | null;
}
const list = async (query = '') =>
  (await admin('GET', `/v1/admin/feedback${query}`)).json<{
    items: Item[];
    counts: Record<string, number>;
  }>();

describe('feedback', () => {
  it('takes anonymous feedback, keeping only the first path segment and no contact', async () => {
    const anon = new TestSession(app);
    const res = await anon.request('POST', '/v1/feedback', {
      kind: 'bug',
      message: 'Não consigo criar conta',
      page: '/l/token-secreto-do-link?x=1',
      platform: 'web',
      allowContact: true,
    });
    expect(res.statusCode).toBe(201);
    const { id } = res.json<{ id: string }>();
    const item = (await list()).items.find((i) => i.id === id);
    expect(item).toMatchObject({ page: '/l', signedIn: false, contactEmail: null, status: 'new' });
    const row = await tdb.pool.query(`select * from feedback where id = $1`, [id]);
    expect(JSON.stringify(row.rows[0])).not.toContain('token-secreto');
  });

  it('shows the e-mail only when the signed-in sender allowed contact', async () => {
    const ana = new TestSession(app);
    await ana.signUpVerified(mailer, 'ana@example.com', 'Ana');
    const yes = await ana.request('POST', '/v1/feedback', {
      kind: 'idea',
      message: 'Lista de casamento seria ótimo',
      platform: 'web',
      allowContact: true,
    });
    const no = await ana.request('POST', '/v1/feedback', {
      kind: 'praise',
      message: 'Adorei o app',
      platform: 'android',
      appVersion: '1.0.0 (3)',
    });
    const items = (await list()).items;
    expect(items.find((i) => i.id === yes.json<{ id: string }>().id)).toMatchObject({
      signedIn: true,
      contactEmail: 'ana@example.com',
    });
    expect(items.find((i) => i.id === no.json<{ id: string }>().id)).toMatchObject({
      signedIn: true,
      contactEmail: null,
    });

    const exported = (await ana.request('GET', '/v1/me/export')).json<{
      data: { feedbackSent: { message: string }[] };
    }>();
    expect(exported.data.feedbackSent.map((f) => f.message).sort()).toEqual([
      'Adorei o app',
      'Lista de casamento seria ótimo',
    ]);

    // Deleting the account keeps the text but drops the link and the e-mail.
    await tdb.pool.query(`delete from users where email = 'ana@example.com'`);
    const after = (await list()).items.find((i) => i.id === yes.json<{ id: string }>().id);
    expect(after).toMatchObject({ signedIn: false, contactEmail: null });
  });

  it('rejects invalid input', async () => {
    const s = new TestSession(app);
    const res = await s.request('POST', '/v1/feedback', {
      kind: 'rant',
      message: 'x',
      platform: 'ios',
    });
    expect(res.statusCode).toBe(400);
  });

  it('keeps the inbox behind the admin token and lets the maintainer triage', async () => {
    expect((await admin('GET', '/v1/admin/feedback', undefined, 'wrong')).statusCode).toBe(401);
    const s = new TestSession(app);
    expect((await s.request('GET', '/v1/admin/feedback')).statusCode).toBe(401);

    const sent = await s.request('POST', '/v1/feedback', {
      kind: 'bug',
      message: 'Botão de reservar some no celular',
      page: '/listas',
      platform: 'web',
    });
    const { id } = sent.json<{ id: string }>();
    const patched = await admin('PATCH', `/v1/admin/feedback/${id}`, {
      status: 'planned',
      adminNote: 'Corrigir no próximo deploy',
    });
    expect(patched.statusCode).toBe(200);
    expect(patched.json()).toMatchObject({
      status: 'planned',
      adminNote: 'Corrigir no próximo deploy',
    });

    const planned = await list('?status=planned');
    expect(planned.items.map((i) => i.id)).toEqual([id]);
    expect(planned.counts.planned).toBe(1);
    expect((await list('?kind=praise')).items.every((i) => i.kind === 'praise')).toBe(true);

    expect((await admin('PATCH', `/v1/admin/feedback/${id}`, {})).statusCode).toBe(400);
    expect(
      (
        await admin('PATCH', '/v1/admin/feedback/7f3c2a10-0000-4000-8000-000000000000', {
          status: 'read',
        })
      ).statusCode,
    ).toBe(404);
  });

  it('limits anonymous feedback per IP', async () => {
    const s = new TestSession(app);
    const send = () =>
      s.request('POST', '/v1/feedback', {
        kind: 'other',
        message: 'teste de limite',
        platform: 'web',
      });
    for (let i = 0; i < 5; i++) expect((await send()).statusCode).toBe(201);
    expect((await send()).statusCode).toBe(429);
  });

  it('purges closed feedback after 180 days and anything after two years', async () => {
    const q = (text: string) => tdb.pool.query(text);
    await q(`delete from feedback`);
    await q(
      `insert into feedback (id, kind, message, platform, status, created_at, updated_at) values
        (gen_random_uuid(), 'bug', 'closed old', 'web', 'done', now() - interval '200 days', now() - interval '181 days'),
        (gen_random_uuid(), 'bug', 'closed recent', 'web', 'dismissed', now() - interval '200 days', now() - interval '10 days'),
        (gen_random_uuid(), 'idea', 'open old', 'web', 'new', now() - interval '200 days', now() - interval '200 days'),
        (gen_random_uuid(), 'idea', 'ancient', 'web', 'planned', now() - interval '731 days', now() - interval '1 day')`,
    );
    const report = await app.get(PurgeExpiredData).execute();
    expect(report.feedback).toBe(2);
    expect((await q(`select message from feedback order by message`)).rows).toEqual([
      { message: 'closed recent' },
      { message: 'open old' },
    ]);
  });
});
