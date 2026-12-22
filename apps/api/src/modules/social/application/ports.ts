import type { FriendInviteProps } from '../domain/friend-invite.js';
import type { FriendRequestLink, FriendRequestProps } from '../domain/friend-request.js';

export interface Friend {
  userId: string;
  name: string;
  since: Date;
}

export interface SocialRepository {
  saveInvite(invite: FriendInviteProps): Promise<void>;
  findInviteByTokenHash(tokenHash: string): Promise<FriendInviteProps | null>;
  /**
   * Marks the invite accepted and creates the friendship in one transaction (no-op if it exists).
   * Friend requests between the two are dropped: they no longer mean anything.
   */
  acceptInvite(
    inviteId: string,
    pair: readonly [string, string],
    userId: string,
    now: Date,
  ): Promise<void>;
  areFriends(pair: readonly [string, string]): Promise<boolean>;
  listFriends(userId: string): Promise<Friend[]>;
  removeFriendship(pair: readonly [string, string]): Promise<void>;
  /** Name and confirmed e-mail, shown to whoever opens the person's invite link. */
  inviterIdentity(userId: string): Promise<{ name: string; email: string } | null>;
}

export const SOCIAL_REPOSITORY = Symbol('SocialRepository');

/** A request waiting for an answer, as its recipient sees it. */
export interface PendingRequest {
  id: string;
  name: string;
  /** Confirmed at sign-up. Names are free text; the e-mail helps to recognize the person. */
  email: string;
  createdAt: Date;
  expiresAt: Date;
}

export interface FriendRequestRepository {
  replaceLink(link: FriendRequestLink): Promise<void>;
  deleteLink(ownerId: string): Promise<void>;
  /** Both finders ignore expired links. */
  findLinkByOwner(ownerId: string, now: Date): Promise<FriendRequestLink | null>;
  findLinkByToken(token: string, now: Date): Promise<FriendRequestLink | null>;
  /** Waiting or declined, but not expired. */
  hasRequest(recipientId: string, requesterId: string, now: Date): Promise<boolean>;
  /** Atomic with the link still existing and with the limit of waiting requests. */
  addRequest(
    token: string,
    request: FriendRequestProps,
    maxPending: number,
  ): Promise<'added' | 'link_gone' | 'full'>;
  listPending(recipientId: string, now: Date): Promise<PendingRequest[]>;
  /** Creates the friendship and drops the request; returns the new friend, or null if not waiting. */
  approve(id: string, recipientId: string, now: Date): Promise<string | null>;
  /** Keeps the row until it expires, so the same person cannot insist. */
  decline(id: string, recipientId: string, now: Date): Promise<boolean>;
}

export const FRIEND_REQUEST_REPOSITORY = Symbol('FriendRequestRepository');

/** Hashing is a port so the application layer stays free of Node built-ins. */
export interface TokenHasher {
  hash(token: string): string;
}
