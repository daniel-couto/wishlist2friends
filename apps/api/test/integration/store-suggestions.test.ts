import type { NestFastifyApplication } from '@nestjs/platform-fastify';
import {
  FriendInviteSchema,
  StoreSuggestionListSchema,
  StoreSuggestionSchema,
  WishlistItemSchema,
  WishlistSchema,
} from '@w2f/contracts';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { ConsoleMailer } from '../../src/shared/mail/mailers.js';
import { TestSession } from '../support/auth-client.js';
import { startDatabase, type TestDatabase } from '../support/database.js';
import { createTestApp } from '../support/http.js';
import { ADMIN_TOKEN, testEnv } from '../support/test-env.js';

let tdb: TestDatabase;
let app: NestFastifyApplication;
const mailer = new ConsoleMailer();
let seq = 0;

const newUser = async (name: string) => {
  const s = new TestSession(app);
  await s.signUpVerified(mailer, `${name.toLowerCase()}${++seq}@example.com`, name);
  return s;
};

const befriend = async (a: TestSession, b: TestSession) => {
  const invite = FriendInviteSchema.parse((await a.request('POST', '/v1/friends/invites')).json());
  expect((await b.request('POST', `/v1/friends/invites/${invite.token}/accept`)).statusCode).toBe(
    200,
  );
};

const listWithItem = async (owner: TestSession) => {
  const list = WishlistSchema.parse(
    (
      await owner.request('POST', '/v1/wishlists', { title: 'Aniversário', visibility: 'link' })
    ).json(),
  );
  const item = WishlistItemSchema.parse(
    (await owner.request('POST', `/v1/wishlists/${list.id}/items`, { title: 'Fone' })).json(),
  );
  return { list, item, token: list.shareToken ?? '' };
};

const admin = (method: 'GET' | 'POST' | 'DELETE', url: string) =>
  app
    .getHttpAdapter()
    .getInstance()
    .inject({ method, url, headers: { 'x-admin-token': ADMIN_TOKEN } });

beforeAll(async () => {
  tdb = await startDatabase();
  app = await createTestApp({ env: testEnv({ DATABASE_URL: tdb.url }), mailer });
});
afterAll(async () => {
  await app?.close();
  await tdb?.stop();
});

describe('Outras lojas (store suggestions)', () => {
  it('lets friends suggest links that the owner sees and can remove', async () => {
    const ana = await newUser('Ana');
    const bia = await newUser('Bia');
    await befriend(ana, bia);
    const { list, item } = await listWithItem(ana);
    const friendBase = `/v1/friend-wishlists/${list.id}`;

    const created = await bia.request('POST', `${friendBase}/items/${item.id}/store-suggestions`, {
      url: 'https://www.outraloja.com.br/fone?ref=1',
      priceCents: 19_990,
    });
    expect(created.statusCode).toBe(201);
    const suggestion = StoreSuggestionSchema.parse(created.json());
    expect(suggestion).toMatchObject({
      host: 'outraloja.com.br',
      priceCents: 19_990,
      suggestedByName: 'Bia',
      mine: true,
    });

    // The same link twice on the item is refused.
    expect(
      (
        await bia.request('POST', `${friendBase}/items/${item.id}/store-suggestions`, {
          url: 'https://www.outraloja.com.br/fone?ref=1',
        })
      ).statusCode,
    ).toBe(409);
    // Phishing-shaped links are refused.
    const bad = await bia.request('POST', `${friendBase}/items/${item.id}/store-suggestions`, {
      url: 'https://amazon.com.br@golpe.xyz/oferta',
    });
    expect(bad.statusCode).toBe(422);
    expect(bad.json<{ type: string }>().type).toBe('invalid_store_link');

    const ownerView = StoreSuggestionListSchema.parse(
      (await ana.request('GET', `/v1/wishlists/${list.id}/store-suggestions`)).json(),
    );
    expect(ownerView.items).toHaveLength(1);
    expect(ownerView.items[0]).toMatchObject({
      itemId: item.id,
      suggestedByName: 'Bia',
      mine: false,
      canRemove: true,
    });

    expect(
      (await ana.request('DELETE', `/v1/wishlists/${list.id}/store-suggestions/${suggestion.id}`))
        .statusCode,
    ).toBe(204);
    expect(
      StoreSuggestionListSchema.parse(
        (await bia.request('GET', `${friendBase}/store-suggestions`)).json(),
      ).items,
    ).toEqual([]);
  });

  it('keeps suggestions away from people who only hold the share link', async () => {
    const ana = await newUser('Ana');
    const bia = await newUser('Bia');
    const caio = await newUser('Caio');
    await befriend(ana, bia);
    const { item, token } = await listWithItem(ana);

    // Bia (friend) can use the share link path; Caio (link only) cannot read or write.
    expect(
      (
        await bia.request('POST', `/v1/shared/${token}/items/${item.id}/store-suggestions`, {
          url: 'https://loja.com.br/fone',
        })
      ).statusCode,
    ).toBe(201);
    const read = await caio.request('GET', `/v1/shared/${token}/store-suggestions`);
    expect(read.statusCode).toBe(403);
    expect(read.json<{ type: string }>().type).toBe('friends_only');
    expect(
      (
        await caio.request('POST', `/v1/shared/${token}/items/${item.id}/store-suggestions`, {
          url: 'https://loja2.com.br/fone',
        })
      ).statusCode,
    ).toBe(403);
    expect(
      (
        await app
          .getHttpAdapter()
          .getInstance()
          .inject({
            method: 'GET',
            url: `/v1/shared/${token}/store-suggestions`,
          })
      ).statusCode,
    ).toBe(401);
  });

  it('lets only the author or the owner remove, and caps suggestions per person', async () => {
    const ana = await newUser('Ana');
    const bia = await newUser('Bia');
    const caio = await newUser('Caio');
    await befriend(ana, bia);
    await befriend(ana, caio);
    const { list, item } = await listWithItem(ana);
    const base = `/v1/friend-wishlists/${list.id}`;

    const ids: string[] = [];
    for (const n of [1, 2, 3]) {
      const r = await bia.request('POST', `${base}/items/${item.id}/store-suggestions`, {
        url: `https://loja${n}.com.br/fone`,
      });
      expect(r.statusCode).toBe(201);
      ids.push(StoreSuggestionSchema.parse(r.json()).id);
    }
    const fourth = await bia.request('POST', `${base}/items/${item.id}/store-suggestions`, {
      url: 'https://loja4.com.br/fone',
    });
    expect(fourth.statusCode).toBe(422);
    expect(fourth.json<{ type: string }>().type).toBe('too_many_suggestions');

    const caioView = StoreSuggestionListSchema.parse(
      (await caio.request('GET', `${base}/store-suggestions`)).json(),
    );
    expect(caioView.items.every((s) => !s.canRemove && !s.mine)).toBe(true);
    expect((await caio.request('DELETE', `${base}/store-suggestions/${ids[0]}`)).statusCode).toBe(
      404,
    );
    expect((await bia.request('DELETE', `${base}/store-suggestions/${ids[0]}`)).statusCode).toBe(
      204,
    );
  });

  it('sends reports of a link to the maintainer, who can remove it', async () => {
    const ana = await newUser('Ana');
    const bia = await newUser('Bia');
    const caio = await newUser('Caio');
    await befriend(ana, bia);
    await befriend(ana, caio);
    const { list, item } = await listWithItem(ana);
    const base = `/v1/friend-wishlists/${list.id}`;
    const suggestion = StoreSuggestionSchema.parse(
      (
        await bia.request('POST', `${base}/items/${item.id}/store-suggestions`, {
          url: 'https://promo-fone.xyz/oferta',
          priceCents: 990,
        })
      ).json(),
    );

    expect(
      (
        await bia.request('POST', `${base}/store-suggestions/${suggestion.id}/report`, {
          reason: 'fraud',
        })
      ).statusCode,
    ).toBe(409);
    expect(
      (
        await caio.request('POST', `${base}/store-suggestions/${suggestion.id}/report`, {
          reason: 'fraud',
          details: 'Preço bom demais',
        })
      ).statusCode,
    ).toBe(204);

    const open = (await admin('GET', '/v1/admin/reports')).json<{
      items: { id: string; storeSuggestion: { id: string; host: string } | null }[];
    }>();
    const report = open.items.find((r) => r.storeSuggestion?.id === suggestion.id);
    expect(report?.storeSuggestion?.host).toBe('promo-fone.xyz');

    expect((await admin('DELETE', `/v1/admin/store-suggestions/${suggestion.id}`)).statusCode).toBe(
      204,
    );
    const after = (await admin('GET', '/v1/admin/reports')).json<{ items: { id: string }[] }>();
    expect(after.items.some((r) => r.id === report?.id)).toBe(false);
    expect(
      StoreSuggestionListSchema.parse(
        (await ana.request('GET', `${base}/store-suggestions`)).json(),
      ).items,
    ).toEqual([]);
  });

  it('closes a report without removing the link', async () => {
    const ana = await newUser('Ana');
    const bia = await newUser('Bia');
    await befriend(ana, bia);
    const { list, item } = await listWithItem(ana);
    const suggestion = StoreSuggestionSchema.parse(
      (
        await ana.request('POST', `/v1/wishlists/${list.id}/items/${item.id}/store-suggestions`, {
          url: 'https://loja.com.br/fone',
        })
      ).json(),
    );
    await bia.request(
      'POST',
      `/v1/friend-wishlists/${list.id}/store-suggestions/${suggestion.id}/report`,
      { reason: 'other' },
    );
    const open = (await admin('GET', '/v1/admin/reports')).json<{
      items: { id: string; storeSuggestion: { id: string } | null }[];
    }>();
    const report = open.items.find((r) => r.storeSuggestion?.id === suggestion.id);
    expect((await admin('POST', `/v1/admin/reports/${report?.id}/resolve`)).statusCode).toBe(204);
    expect((await admin('POST', `/v1/admin/reports/${report?.id}/resolve`)).statusCode).toBe(404);
    expect(
      StoreSuggestionListSchema.parse(
        (await bia.request('GET', `/v1/friend-wishlists/${list.id}/store-suggestions`)).json(),
      ).items,
    ).toHaveLength(1);
  });
});
