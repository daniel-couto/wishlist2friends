import type { PixKey } from '@w2f/domain';

/** The owner's own Pix receiving details. The app shows them; it never receives money (prompt §7). */
export interface PaymentDetails {
  userId: string;
  key: PixKey;
  beneficiaryName: string;
  city: string;
  updatedAt: Date;
  /** Last time the key replaced a different key (also after a removal). Drives the 24 h warning. */
  keyChangedAt: Date | null;
}

/** Contributors see "Pix details changed recently" for this long after a key change. */
export const RECENT_CHANGE_MS = 24 * 60 * 60 * 1000;
/** Changing the key needs a sign-in at most this old (Better Auth `freshAge`, 10 minutes). */
export const REAUTH_WINDOW_MS = 10 * 60 * 1000;

export function isRecentlyChanged(keyChangedAt: Date | null, now: Date): boolean {
  return keyChangedAt !== null && now.getTime() - keyChangedAt.getTime() < RECENT_CHANGE_MS;
}

export function needsReauth(sessionCreatedAt: Date, now: Date): boolean {
  return now.getTime() - sessionCreatedAt.getTime() > REAUTH_WINDOW_MS;
}

/**
 * A key "changed" when the previous known key (even one removed since) differs. Setting the
 * first key ever, or the same key again, is not a change.
 */
export function keyChanged(previousFingerprint: string | null, nextFingerprint: string): boolean {
  return previousFingerprint !== null && previousFingerprint !== nextFingerprint;
}
