import { describe, expect, it } from 'vitest';
import {
  INVITE_TTL_MS,
  friendPair,
  inviteRefusal,
  type FriendInviteProps,
} from './friend-invite.js';

const now = new Date('2026-12-05T12:00:00Z');
const invite = (over: Partial<FriendInviteProps> = {}): FriendInviteProps => ({
  id: 'i1',
  inviterId: 'ana',
  tokenHash: 'h',
  createdAt: now,
  expiresAt: new Date(now.getTime() + INVITE_TTL_MS),
  acceptedBy: null,
  acceptedAt: null,
  ...over,
});

describe('inviteRefusal', () => {
  it('accepts a fresh invite from someone else', () => {
    expect(inviteRefusal(invite(), 'bia', now)).toBeNull();
  });
  it('refuses your own invite, expired and used invites', () => {
    expect(inviteRefusal(invite(), 'ana', now)).toBe('own_invite');
    expect(inviteRefusal(invite({ expiresAt: now }), 'bia', now)).toBe('invite_expired');
    expect(inviteRefusal(invite({ acceptedBy: 'caio', acceptedAt: now }), 'bia', now)).toBe(
      'invite_used',
    );
  });
  it('is idempotent for the person who already accepted', () => {
    expect(inviteRefusal(invite({ acceptedBy: 'bia', acceptedAt: now }), 'bia', now)).toBeNull();
  });
});

describe('friendPair', () => {
  it('orders the pair so each friendship is stored once', () => {
    expect(friendPair('b', 'a')).toEqual(['a', 'b']);
    expect(friendPair('a', 'b')).toEqual(['a', 'b']);
  });
});
