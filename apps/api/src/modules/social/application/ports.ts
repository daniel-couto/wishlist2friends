import type { FriendInviteProps } from '../domain/friend-invite.js';

export interface Friend {
  userId: string;
  name: string;
  since: Date;
}

export interface SocialRepository {
  saveInvite(invite: FriendInviteProps): Promise<void>;
  findInviteByTokenHash(tokenHash: string): Promise<FriendInviteProps | null>;
  /** Marks the invite accepted and creates the friendship in one transaction (no-op if it exists). */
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

/** Hashing is a port so the application layer stays free of Node built-ins. */
export interface TokenHasher {
  hash(token: string): string;
}
