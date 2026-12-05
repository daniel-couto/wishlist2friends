import { describe, expect, it } from 'vitest';
import { MAX_CONSECUTIVE_FAILURES, Offer } from './offer.js';

const now = new Date('2026-12-05T12:00:00Z');
const later = (h: number) => new Date(now.getTime() + h * 3_600_000);
const seen = (priceCents: number | null, currency: string | null = 'BRL') =>
  ({ priceCents, currency, availability: 'in_stock', source: 'json_ld' }) as const;

const newOffer = (priceCents: number | null) =>
  Offer.create(
    { id: 'o1', productId: 'p1', storeDomain: 'loja.com.br', url: 'https://loja.com.br/x' },
    seen(priceCents),
    now,
    0.5,
  );

describe('Offer', () => {
  it('schedules the next check about a day later', () => {
    expect(newOffer(1000).snapshot().nextCheckAt).toEqual(later(24));
  });

  it('reports a drop in the same currency', () => {
    const offer = newOffer(10_000);
    expect(offer.recordCheck(seen(8_990), later(24), 0.5)).toEqual({
      offerId: 'o1',
      productId: 'p1',
      fromCents: 10_000,
      toCents: 8_990,
      currency: 'BRL',
    });
  });

  it('reports nothing for rises, equal prices, other currencies or a missing price', () => {
    const offer = newOffer(10_000);
    expect(offer.recordCheck(seen(12_000), later(1))).toBeNull();
    expect(offer.recordCheck(seen(12_000), later(2))).toBeNull();
    expect(offer.recordCheck(seen(5_000, 'USD'), later(3))).toBeNull();
    expect(offer.recordCheck(seen(null, null), later(4))).toBeNull();
    // A page without a price keeps the last known price.
    expect(offer.snapshot()).toMatchObject({ priceCents: 5_000, currency: 'USD' });
  });

  it('backs off exponentially and stops after repeated failures', () => {
    const offer = newOffer(1000);
    offer.recordFailure('unreachable', false, now, 0.5);
    expect(offer.snapshot().nextCheckAt).toEqual(later(2));
    offer.recordFailure('unreachable', false, now, 0.5);
    expect(offer.snapshot().nextCheckAt).toEqual(later(4));
    for (let i = 2; i < MAX_CONSECUTIVE_FAILURES; i++)
      offer.recordFailure('unreachable', false, now, 0.5);
    expect(offer.snapshot()).toMatchObject({
      status: 'unmonitorable',
      statusReason: 'unreachable',
    });
  });

  it('stops at once on permanent refusals and resumes on a later success', () => {
    const offer = newOffer(1000);
    offer.recordFailure('robots_disallowed', true, now);
    expect(offer.snapshot().status).toBe('unmonitorable');
    offer.recordCheck(seen(900), later(1));
    expect(offer.snapshot()).toMatchObject({ status: 'active', consecutiveFailures: 0 });
  });
});
