import { and, asc, count, eq, gt, lte } from 'drizzle-orm';
import type { Database } from '../../../shared/db/database.js';
import { users } from '../../identity/infrastructure/identity.schema.js';
import type { FriendRequestRepository, PendingRequest } from '../application/ports.js';
import { friendPair } from '../domain/friend-invite.js';
import type { FriendRequestLink, FriendRequestProps } from '../domain/friend-request.js';
import { blocksBetween, lockPair } from './friend-pair-lock.js';
import { betweenPair, isPending } from './friend-request-conditions.js';
import { friendRequestLinks, friendRequests, friendships } from './social.schema.js';

export class DrizzleFriendRequestRepository implements FriendRequestRepository {
  constructor(private readonly db: Database) {}

  async replaceLink(link: FriendRequestLink): Promise<void> {
    const { ownerId: _owner, ...changes } = link;
    await this.db
      .insert(friendRequestLinks)
      .values(link)
      .onConflictDoUpdate({ target: friendRequestLinks.ownerId, set: changes });
  }

  async deleteLink(ownerId: string): Promise<void> {
    await this.db.delete(friendRequestLinks).where(eq(friendRequestLinks.ownerId, ownerId));
  }

  async findLinkByOwner(ownerId: string, now: Date): Promise<FriendRequestLink | null> {
    const [row] = await this.db
      .select()
      .from(friendRequestLinks)
      .where(and(eq(friendRequestLinks.ownerId, ownerId), gt(friendRequestLinks.expiresAt, now)));
    return row ?? null;
  }

  async findLinkByToken(token: string, now: Date): Promise<FriendRequestLink | null> {
    const [row] = await this.db
      .select()
      .from(friendRequestLinks)
      .where(and(eq(friendRequestLinks.token, token), gt(friendRequestLinks.expiresAt, now)));
    return row ?? null;
  }

  async hasRequest(recipientId: string, requesterId: string, now: Date): Promise<boolean> {
    const [row] = await this.db
      .select({ id: friendRequests.id })
      .from(friendRequests)
      .where(
        and(
          eq(friendRequests.recipientId, recipientId),
          eq(friendRequests.requesterId, requesterId),
          gt(friendRequests.expiresAt, now),
        ),
      );
    return row !== undefined;
  }

  addRequest(
    token: string,
    request: FriendRequestProps,
    maxPending: number,
  ): Promise<'added' | 'link_gone' | 'full' | 'you_blocked'> {
    const { recipientId, requesterId, createdAt: now } = request;
    const pair = friendPair(recipientId, requesterId);
    return this.db.transaction(async (tx) => {
      // Locking the link makes simultaneous requests queue up, so the limit cannot be overrun, and
      // a link turned off meanwhile is noticed.
      const [link] = await tx
        .select({ ownerId: friendRequestLinks.ownerId })
        .from(friendRequestLinks)
        .where(eq(friendRequestLinks.token, token))
        .for('update');
      if (!link) return 'link_gone';
      await lockPair(tx, pair);
      const blockers = (await blocksBetween(tx, pair)).map((b) => b.blockerId);
      if (blockers.includes(requesterId)) return 'you_blocked';
      const [pending] = await tx
        .select({ n: count() })
        .from(friendRequests)
        .where(isPending(recipientId, now));
      if ((pending?.n ?? 0) >= maxPending) return 'full';
      // An expired request the daily purge has not reached yet must not block a new one.
      await tx
        .delete(friendRequests)
        .where(
          and(
            eq(friendRequests.recipientId, recipientId),
            eq(friendRequests.requesterId, requesterId),
            lte(friendRequests.expiresAt, now),
          ),
        );
      const declinedAt = blockers.includes(recipientId) ? now : null;
      await tx
        .insert(friendRequests)
        .values({ ...request, declinedAt })
        .onConflictDoNothing();
      return 'added';
    });
  }

  listPending(recipientId: string, now: Date): Promise<PendingRequest[]> {
    return this.db
      .select({
        id: friendRequests.id,
        name: users.name,
        email: users.email,
        createdAt: friendRequests.createdAt,
        expiresAt: friendRequests.expiresAt,
      })
      .from(friendRequests)
      .innerJoin(users, eq(users.id, friendRequests.requesterId))
      .where(isPending(recipientId, now))
      .orderBy(asc(friendRequests.createdAt), asc(friendRequests.id));
  }

  approve(id: string, recipientId: string, now: Date): Promise<string | null> {
    return this.db.transaction(async (tx) => {
      const isThisRequest = and(eq(friendRequests.id, id), isPending(recipientId, now));
      const [found] = await tx
        .select({ requesterId: friendRequests.requesterId })
        .from(friendRequests)
        .where(isThisRequest);
      if (!found) return null;
      const pair = friendPair(recipientId, found.requesterId);
      await lockPair(tx, pair);
      // Blocking removes or declines the request, so finding it again means nobody blocked.
      const [request] = await tx
        .delete(friendRequests)
        .where(isThisRequest)
        .returning({ requesterId: friendRequests.requesterId });
      if (!request) return null;
      await tx
        .insert(friendships)
        .values({ userA: pair[0], userB: pair[1], createdAt: now })
        .onConflictDoNothing();
      await tx.delete(friendRequests).where(betweenPair(pair));
      return request.requesterId;
    });
  }

  async decline(id: string, recipientId: string, now: Date): Promise<boolean> {
    const rows = await this.db
      .update(friendRequests)
      .set({ declinedAt: now })
      .where(and(eq(friendRequests.id, id), isPending(recipientId, now)))
      .returning({ id: friendRequests.id });
    return rows.length > 0;
  }
}
