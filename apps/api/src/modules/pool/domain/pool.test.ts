import { describe, expect, it } from 'vitest';
import {
  isAcceptedPixKeyType,
  isRecentlyChanged,
  keyChanged,
  needsReauth,
  RECENT_CHANGE_MS,
  REAUTH_WINDOW_MS,
} from './payment-details.js';
import {
  canDeclare,
  canWithdraw,
  decide,
  poolTotals,
  type Contribution,
  type Pool,
} from './pool.js';

const now = new Date('2026-12-05T12:00:00Z');
const pool: Pool = {
  id: 'p',
  itemId: 'i',
  wishlistId: 'w',
  ownerId: 'ana',
  targetCents: 100_000,
  status: 'open',
  createdAt: now,
  updatedAt: now,
};
const contribution = (amountCents: number, status: Contribution['status']): Contribution => ({
  id: `c${amountCents}`,
  poolId: 'p',
  contributorId: 'bia',
  amountCents,
  message: null,
  anonymous: false,
  status,
  declaredAt: now,
  decidedAt: null,
});

describe('pool rules', () => {
  it('sums declared (not rejected) and confirmed separately', () => {
    const totals = poolTotals([
      contribution(1000, 'declared'),
      contribution(2000, 'confirmed'),
      contribution(4000, 'rejected'),
    ]);
    expect(totals).toEqual({ declaredCents: 3000, confirmedCents: 2000 });
  });

  it('refuses the owner and closed pools', () => {
    expect(canDeclare(pool, 'ana')).toBe('own_pool');
    expect(canDeclare({ ...pool, status: 'closed' }, 'bia')).toBe('pool_closed');
    expect(canDeclare(pool, 'bia')).toBeNull();
  });

  it('lets contributors withdraw until confirmed, and owners correct decisions', () => {
    expect(canWithdraw(contribution(1, 'declared'))).toBeNull();
    expect(canWithdraw(contribution(1, 'confirmed'))).toBe('already_confirmed');
    const confirmed = decide(contribution(1, 'declared'), 'confirmed', now);
    expect(decide(confirmed, 'rejected', now).status).toBe('rejected');
  });
});

describe('payment details safeguards', () => {
  it('warns for 24 hours after a key change', () => {
    expect(isRecentlyChanged(null, now)).toBe(false);
    expect(isRecentlyChanged(new Date(now.getTime() - RECENT_CHANGE_MS + 1), now)).toBe(true);
    expect(isRecentlyChanged(new Date(now.getTime() - RECENT_CHANGE_MS), now)).toBe(false);
  });

  it('needs a sign-in from the last 10 minutes', () => {
    expect(needsReauth(new Date(now.getTime() - REAUTH_WINDOW_MS), now)).toBe(false);
    expect(needsReauth(new Date(now.getTime() - REAUTH_WINDOW_MS - 1), now)).toBe(true);
  });

  it('treats only a different previous key as a change', () => {
    expect(keyChanged(null, 'a')).toBe(false);
    expect(keyChanged('a', 'a')).toBe(false);
    expect(keyChanged('a', 'b')).toBe(true);
  });
});

describe('accepted Pix key types (ADR-0034)', () => {
  it('takes random and CNPJ keys and refuses keys that identify a person', () => {
    expect(isAcceptedPixKeyType('random')).toBe(true);
    expect(isAcceptedPixKeyType('cnpj')).toBe(true);
    expect(isAcceptedPixKeyType('cpf')).toBe(false);
    expect(isAcceptedPixKeyType('phone')).toBe(false);
    expect(isAcceptedPixKeyType('email')).toBe(false);
  });
});
