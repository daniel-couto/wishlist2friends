import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { decideReservation, reservedQuantityVisibleToOwner } from './reservation-policy.js';

describe('decideReservation', () => {
  const base = {
    viewerId: 'friend',
    ownerId: 'owner',
    desiredQuantity: 2,
    reservedByOthers: 0,
    requested: 1,
  };

  it('lets a friend reserve', () => {
    expect(decideReservation(base)).toEqual({ ok: true });
  });

  it('never lets the owner reserve their own item', () => {
    expect(decideReservation({ ...base, viewerId: 'owner' })).toEqual({
      ok: false,
      reason: 'owner_cannot_reserve',
    });
  });

  it('refuses more than the desired quantity', () => {
    expect(decideReservation({ ...base, reservedByOthers: 2 })).toEqual({
      ok: false,
      reason: 'exceeds_desired_quantity',
    });
  });

  it('accepted reservations never exceed the desired quantity (property)', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 1, max: 99 }),
        fc.nat(99),
        fc.integer({ min: 1, max: 99 }),
        (desired, others, req) => {
          const d = decideReservation({
            ...base,
            desiredQuantity: desired,
            reservedByOthers: others,
            requested: req,
          });
          return !d.ok || others + req <= desired;
        },
      ),
    );
  });
});

describe('reservedQuantityVisibleToOwner', () => {
  it('hides reservations from the owner by default', () => {
    expect(reservedQuantityVisibleToOwner(false, 3)).toBeNull();
  });
  it('shows only the total when the owner opted in', () => {
    expect(reservedQuantityVisibleToOwner(true, 3)).toBe(3);
  });
});
