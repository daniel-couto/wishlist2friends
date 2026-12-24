import { createHash } from 'node:crypto';
import { and, eq, isNull, or } from 'drizzle-orm';
import type { Database } from '../../../shared/db/database.js';
import { users } from '../../identity/infrastructure/identity.schema.js';
import type { FriendInviteProps } from '../domain/friend-invite.js';
import type { Friend, SocialRepository, TokenHasher } from '../application/ports.js';
import { blocksBetween, lockPair } from './friend-pair-lock.js';
import { betweenPair } from './friend-request-conditions.js';
import { friendInvites, friendRequests, friendships } from './social.schema.js';

export const sha256Hasher: TokenHasher = {
  hash: (token) => createHash('sha256').update(token).digest('hex'),
};

export class DrizzleSocialRepository implements SocialRepository {
  constructor(private readonly db: Database) {}

  async saveInvite(invite: FriendInviteProps): Promise<void> {
    await this.db.insert(friendInvites).values(invite);
  }

  async findInviteByTokenHash(tokenHash: string): Promise<FriendInviteProps | null> {
    const [row] = await this.db
      .select()
      .from(friendInvites)
      .where(eq(friendInvites.tokenHash, tokenHash))
      .limit(1);
    return row ?? null;
  }

  async acceptInvite(
    inviteId: string,
    pair: readonly [string, string],
    userId: string,
    now: Date,
  ): Promise<boolean> {
    return this.db.transaction(async (tx) => {
      await lockPair(tx, pair);
      if ((await blocksBetween(tx, pair)).length > 0) return false;
      // Only the first acceptance counts; a racing second one finds accepted_by already set.
      await tx
        .update(friendInvites)
        .set({ acceptedBy: userId, acceptedAt: now })
        .where(and(eq(friendInvites.id, inviteId), isNull(friendInvites.acceptedBy)));
      await tx
        .insert(friendships)
        .values({ userA: pair[0], userB: pair[1], createdAt: now })
        .onConflictDoNothing();
      await tx.delete(friendRequests).where(betweenPair(pair));
      return true;
    });
  }

  async areFriends(pair: readonly [string, string]): Promise<boolean> {
    const [row] = await this.db
      .select({ a: friendships.userA })
      .from(friendships)
      .where(and(eq(friendships.userA, pair[0]), eq(friendships.userB, pair[1])))
      .limit(1);
    return row !== undefined;
  }

  async listFriends(userId: string): Promise<Friend[]> {
    const rows = await this.db
      .select({
        since: friendships.createdAt,
        name: users.name,
        friendId: users.id,
      })
      .from(friendships)
      .innerJoin(
        users,
        or(
          and(eq(friendships.userA, userId), eq(users.id, friendships.userB)),
          and(eq(friendships.userB, userId), eq(users.id, friendships.userA)),
        ),
      )
      .where(or(eq(friendships.userA, userId), eq(friendships.userB, userId)));
    return rows
      .map((r) => ({ userId: r.friendId, name: r.name, since: r.since }))
      .sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'));
  }

  async removeFriendship(pair: readonly [string, string]): Promise<void> {
    await this.db
      .delete(friendships)
      .where(and(eq(friendships.userA, pair[0]), eq(friendships.userB, pair[1])));
  }

  async inviterIdentity(userId: string): Promise<{ name: string; email: string } | null> {
    const [row] = await this.db
      .select({ name: users.name, email: users.email })
      .from(users)
      .where(eq(users.id, userId))
      .limit(1);
    return row ?? null;
  }
}
