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
   * Returns false, changing nothing, if one of them blocked the other meanwhile.
   */
  acceptInvite(
    inviteId: string,
    pair: readonly [string, string],
    userId: string,
    now: Date,
  ): Promise<boolean>;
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
  /**
   * Atomic with the link still existing and with the limit of waiting requests. A request to
   * someone who blocked the requester is stored already declined, so it is never shown.
   */
  addRequest(
    token: string,
    request: FriendRequestProps,
    maxPending: number,
  ): Promise<'added' | 'link_gone' | 'full' | 'you_blocked'>;
  listPending(recipientId: string, now: Date): Promise<PendingRequest[]>;
  /** Creates the friendship and drops the request; returns the new friend, or null if not waiting. */
  approve(id: string, recipientId: string, now: Date): Promise<string | null>;
  /** Keeps the row until it expires, so the same person cannot insist. */
  decline(id: string, recipientId: string, now: Date): Promise<boolean>;
}

export const FRIEND_REQUEST_REPOSITORY = Symbol('FriendRequestRepository');

export interface BlockedPerson {
  userId: string;
  name: string;
  blockedAt: Date;
}

/** Blocks between people (ADR-0052). Only who blocked can see or lift a block. */
export interface FriendBlockRepository {
  /**
   * Ends the friendship and blocks. False if they were not friends, unless already blocked:
   * a block must not tell whether an id belongs to somebody.
   */
  blockFriend(blockerId: string, friendId: string, now: Date): Promise<boolean>;
  /** Blocks who sent a request that is waiting; false if there is no such request. */
  blockRequester(blockerId: string, requestId: string, now: Date): Promise<boolean>;
  /** Also forgets what the person asked meanwhile, so they can ask again. */
  unblock(blockerId: string, blockedId: string): Promise<void>;
  list(blockerId: string): Promise<BlockedPerson[]>;
  hasBlocked(blockerId: string, blockedId: string): Promise<boolean>;
}

export const FRIEND_BLOCK_REPOSITORY = Symbol('FriendBlockRepository');

/** Hashing is a port so the application layer stays free of Node built-ins. */
export interface TokenHasher {
  hash(token: string): string;
}
