/**
 * A reusable link that lets people ask to be friends with its owner (ADR-0040). Unlike an invite,
 * it grants nothing by itself: the owner approves each person. The token is stored as is (like a
 * list's share token), so the owner can copy the same link again.
 */
export interface FriendRequestLink {
  ownerId: string;
  token: string;
  createdAt: Date;
  expiresAt: Date;
}

export interface FriendRequestProps {
  id: string;
  recipientId: string;
  requesterId: string;
  createdAt: Date;
  /** Unanswered or declined, the request is forgotten after this. */
  expiresAt: Date;
}

const DAY_MS = 24 * 60 * 60 * 1000;
export const REQUEST_LINK_TTL_MS = 30 * DAY_MS;
export const REQUEST_TTL_MS = 30 * DAY_MS;
/** A leaked link can fill the inbox only up to here. */
export const MAX_PENDING_REQUESTS = 50;

/**
 * What someone opening the link can do. A declined request looks the same as a waiting one, and so
 * does one sent by a person the owner blocked. `you_blocked`: the viewer blocked the owner.
 */
export type RequestLinkState =
  'can_request' | 'requested' | 'already_friends' | 'own_link' | 'you_blocked';
