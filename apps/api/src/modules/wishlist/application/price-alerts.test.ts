import { describe, expect, it } from 'vitest';
import { WishlistItem } from '../domain/wishlist-item.js';
import { renderEmail, type RenderedMail } from '../../../shared/mail/templates.js';
import { PriceAlerts } from './price-alerts.js';

const now = new Date('2026-12-05T12:00:00Z');

function item(alertBelow: number | null, currency = 'BRL') {
  return WishlistItem.create(
    {
      id: 'i1',
      wishlistId: 'w1',
      position: 0,
      title: 'Air Fryer',
      url: 'https://loja.com.br/x',
      storeDomain: 'loja.com.br',
      imageUrl: null,
      priceCents: 40_000,
      currency,
      priceSource: 'json_ld',
      priceCapturedAt: now,
      brand: null,
      gtin: null,
      mpn: null,
      sku: null,
      priority: 'medium',
      desiredQuantity: 1,
      note: null,
      priceAlertBelowCents: alertBelow,
    },
    now,
  );
}

function setup(items: WishlistItem[]) {
  const sent: RenderedMail[] = [];
  const saved: WishlistItem[] = [];
  const alerts = new PriceAlerts(
    { forProduct: () => Promise.resolve(items.map((i) => ({ item: i, ownerId: 'u1' }))) },
    { save: (i: WishlistItem) => Promise.resolve(void saved.push(i)) } as never,
    { contact: () => Promise.resolve({ name: 'Ana', email: 'ana@example.test' }) },
    { send: (m) => Promise.resolve(void sent.push(renderEmail(m, 'https://w2f.example'))) },
    { now: () => now },
    'https://w2f.example',
  );
  return { alerts, sent, saved };
}

const drop = (toCents: number, currency = 'BRL') => ({
  offerId: 'o1',
  productId: 'p1',
  fromCents: 40_000,
  toCents,
  currency,
});

describe('PriceAlerts', () => {
  it('e-mails the owner once when the price reaches the threshold', async () => {
    const i = item(35_000);
    const { alerts, sent } = setup([i]);
    expect(await alerts.handle(drop(34_900))).toBe(1);
    expect(sent[0]).toMatchObject({
      to: 'ana@example.test',
      subject: 'Um item da sua lista baixou de preço',
    });
    // Minimal content (ADR-0036): no item name, price or recipient name.
    expect(`${sent[0]?.subject} ${sent[0]?.text}`).not.toMatch(/Air Fryer|R\$|Ana/);
    expect(sent[0]?.text).toContain('https://w2f.example/listas/w1');
    // Redelivery of the same event sends nothing new.
    expect(await alerts.handle(drop(34_900))).toBe(0);
    // A further drop is news again.
    expect(await alerts.handle(drop(30_000))).toBe(1);
  });

  it('stays quiet above the threshold, without a threshold, or in another currency', async () => {
    const { alerts, sent } = setup([item(35_000), item(null), item(35_000, 'USD')]);
    expect(await alerts.handle(drop(36_000))).toBe(0);
    expect(await alerts.handle(drop(30_000, 'EUR'))).toBe(0);
    expect(sent).toHaveLength(0);
  });
});
