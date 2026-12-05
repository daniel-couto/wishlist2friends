/**
 * Reservation rules ("vou dar este"), pure so they can be unit-tested and reused inside the
 * repository transaction that enforces them atomically.
 */
export type ReservationDecision =
  | { readonly ok: true }
  | { readonly ok: false; readonly reason: 'owner_cannot_reserve' | 'exceeds_desired_quantity' };

export function decideReservation(input: {
  viewerId: string;
  ownerId: string;
  desiredQuantity: number;
  /** Units reserved by everyone else (excluding the viewer's own reservation). */
  reservedByOthers: number;
  requested: number;
}): ReservationDecision {
  if (input.viewerId === input.ownerId) return { ok: false, reason: 'owner_cannot_reserve' };
  if (input.reservedByOthers + input.requested > input.desiredQuantity) {
    return { ok: false, reason: 'exceeds_desired_quantity' };
  }
  return { ok: true };
}

/**
 * What the list owner may learn about reservations: nothing by default; a total if they opted in.
 * Never who reserved.
 */
export function reservedQuantityVisibleToOwner(
  revealToOwner: boolean,
  reservedTotal: number,
): number | null {
  return revealToOwner ? reservedTotal : null;
}
