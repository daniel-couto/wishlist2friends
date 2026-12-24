import { and, asc, eq } from 'drizzle-orm';
import type { Database } from '../../../shared/db/database.js';
import { users } from '../../identity/infrastructure/identity.schema.js';
import type { BlockedPerson, FriendBlockRepository } from '../application/ports.js';
import { friendPair } from '../domain/friend-invite.js';
import { lockPair, type Transaction } from './friend-pair-lock.js';
import { isPending } from './friend-request-conditions.js';
import { friendBlocks, friendRequests, friendships } from './social.schema.js';

const isBlock = (blockerId: string, blockedId: string) =>
  and(eq(friendBlocks.blockerId, blockerId), eq(friendBlocks.blockedId, blockedId));

const isRequest = (recipientId: string, requesterId: string) =>
  and(eq(friendRequests.recipientId, recipientId), eq(friendRequests.requesterId, requesterId));

export class DrizzleFriendBlockRepository implements FriendBlockRepository {
  constructor(private readonly db: Database) {}

  blockFriend(blockerId: string, friendId: string, now: Date): Promise<boolean> {
    if (blockerId === friendId) return Promise.resolve(false);
    return this.db.transaction(async (tx) => {
      const pair = friendPair(blockerId, friendId);
      await lockPair(tx, pair);
      const [friendship] = await tx
        .select({ userA: friendships.userA })
        .from(friendships)
        .where(and(eq(friendships.userA, pair[0]), eq(friendships.userB, pair[1])));
      if (!friendship) {
        const already = await tx.select().from(friendBlocks).where(isBlock(blockerId, friendId));
        return already.length > 0;
      }
      await this.block(tx, blockerId, friendId, now);
      return true;
    });
  }

  blockRequester(blockerId: string, requestId: string, now: Date): Promise<boolean> {
    return this.db.transaction(async (tx) => {
      const waiting = () =>
        tx
          .select({ requesterId: friendRequests.requesterId })
          .from(friendRequests)
          .where(and(eq(friendRequests.id, requestId), isPending(blockerId, now)));
      const [request] = await waiting();
      if (!request) return false;
      await lockPair(tx, friendPair(blockerId, request.requesterId));
      // Answered while waiting for the lock: they may be friends by now.
      if ((await waiting()).length === 0) return false;
      await this.block(tx, blockerId, request.requesterId, now);
      return true;
    });
  }

  async unblock(blockerId: string, blockedId: string): Promise<void> {
    if (blockerId === blockedId) return;
    await this.db.transaction(async (tx) => {
      await lockPair(tx, friendPair(blockerId, blockedId));
      const lifted = await tx
        .delete(friendBlocks)
        .where(isBlock(blockerId, blockedId))
        .returning({ id: friendBlocks.blockedId });
      if (lifted.length === 0) return;
      await tx.delete(friendRequests).where(isRequest(blockerId, blockedId));
    });
  }

  list(blockerId: string): Promise<BlockedPerson[]> {
    return this.db
      .select({ userId: users.id, name: users.name, blockedAt: friendBlocks.createdAt })
      .from(friendBlocks)
      .innerJoin(users, eq(users.id, friendBlocks.blockedId))
      .where(eq(friendBlocks.blockerId, blockerId))
      .orderBy(asc(users.name), asc(users.id));
  }

  async hasBlocked(blockerId: string, blockedId: string): Promise<boolean> {
    const [row] = await this.db
      .select({ blockedId: friendBlocks.blockedId })
      .from(friendBlocks)
      .where(isBlock(blockerId, blockedId));
    return row !== undefined;
  }

  private async block(tx: Transaction, blockerId: string, blockedId: string, now: Date) {
    const [userA, userB] = friendPair(blockerId, blockedId);
    await tx
      .insert(friendBlocks)
      .values({ blockerId, blockedId, createdAt: now })
      .onConflictDoNothing();
    await tx
      .delete(friendships)
      .where(and(eq(friendships.userA, userA), eq(friendships.userB, userB)));
    await tx.delete(friendRequests).where(isRequest(blockedId, blockerId));
    // Kept as declined, not deleted: a request that vanished would tell the person.
    await tx.update(friendRequests).set({ declinedAt: now }).where(isRequest(blockerId, blockedId));
  }
}
