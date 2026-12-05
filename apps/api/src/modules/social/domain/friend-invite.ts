/** A single-use invitation link to become friends (prompt §1.7). Only its token hash is stored. */
export interface FriendInviteProps {
  id: string;
  inviterId: string;
  tokenHash: string;
  createdAt: Date;
  expiresAt: Date;
  acceptedBy: string | null;
  acceptedAt: Date | null;
}

export const INVITE_TTL_MS = 7 * 24 * 60 * 60 * 1000;

export type InviteRefusal = 'invite_expired' | 'invite_used' | 'own_invite';

export function inviteRefusal(
  invite: FriendInviteProps,
  userId: string,
  now: Date,
): InviteRefusal | null {
  if (invite.inviterId === userId) return 'own_invite';
  // Accepting twice is harmless for the same person (double click, two tabs).
  if (invite.acceptedBy !== null) return invite.acceptedBy === userId ? null : 'invite_used';
  if (now.getTime() >= invite.expiresAt.getTime()) return 'invite_expired';
  return null;
}

/** Friendships are symmetric: stored once, with the smaller id first. */
export function friendPair(a: string, b: string): readonly [string, string] {
  return a < b ? [a, b] : [b, a];
}
