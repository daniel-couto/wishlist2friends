import { and, desc, eq, isNull, sql, type SQL } from 'drizzle-orm';
import type { Database } from '../../../shared/db/database.js';
import { giftNotes } from '../../giving/infrastructure/giving.schema.js';
import { users } from '../../identity/infrastructure/identity.schema.js';
import { friendships } from '../../social/infrastructure/social.schema.js';
import type {
  MyReservation,
  MyReservationsRepository,
  RemovedReservation,
  ReservedListAccess,
} from '../application/ports/repositories.js';
import { WishlistItem } from '../domain/wishlist-item.js';
import { Wishlist } from '../domain/wishlist.js';
import { removedReservations, reservations, wishlistItems, wishlists } from './wishlist.schema.js';

type Transaction = Parameters<Parameters<Database['transaction']>[0]>[0];

/** The person who reserved and the list owner are still friends. */
const friendsWithOwner = sql<boolean>`exists (
  select 1 from ${friendships}
  where ${friendships.userA} = least(${reservations.userId}, ${wishlists.ownerId})
    and ${friendships.userB} = greatest(${reservations.userId}, ${wishlists.ownerId}))`;

/**
 * Call right before deleting items: whoever reserved one learns that it is gone. People who could no
 * longer see the list get no notice, since it would tell them what became of a list hidden from them.
 */
export async function noteRemovedReservations(tx: Transaction, deleted: SQL): Promise<void> {
  // Same lock as reserving takes, so no reservation slips in between this read and the deletion.
  await tx
    .select({ id: wishlistItems.id })
    .from(wishlistItems)
    .innerJoin(wishlists, eq(wishlists.id, wishlistItems.wishlistId))
    .where(deleted)
    .for('update', { of: wishlistItems });
  const rows = await tx
    .select({
      userId: reservations.userId,
      ownerId: wishlists.ownerId,
      itemTitle: wishlistItems.title,
      purchasedAt: reservations.purchasedAt,
      list: wishlists,
      isFriend: friendsWithOwner,
    })
    .from(reservations)
    .innerJoin(wishlistItems, eq(wishlistItems.id, reservations.itemId))
    .innerJoin(wishlists, eq(wishlists.id, wishlistItems.wishlistId))
    .where(deleted);
  const removedAt = new Date();
  const notices = rows
    .filter((r) => accessTo(Wishlist.restore(r.list), r.isFriend) !== null)
    .map(({ userId, ownerId, itemTitle, purchasedAt }) => ({
      userId,
      ownerId,
      itemTitle,
      purchased: purchasedAt !== null,
      removedAt,
    }));
  if (notices.length > 0) await tx.insert(removedReservations).values(notices);
}

/** Deletes the reservation and the note written for it, unless the gift was already delivered (ADR-0049). */
export function cancelReservation(db: Database, userId: string, itemId: string): Promise<boolean> {
  return db.transaction(async (tx) => {
    await tx
      .delete(giftNotes)
      .where(
        and(
          eq(giftNotes.fromUserId, userId),
          eq(giftNotes.itemId, itemId),
          isNull(giftNotes.deliveredAt),
        ),
      );
    const rows = await tx
      .delete(reservations)
      .where(and(eq(reservations.userId, userId), eq(reservations.itemId, itemId)))
      .returning({ itemId: reservations.itemId });
    return rows.length > 0;
  });
}

function accessTo(list: Wishlist, isFriend: boolean): ReservedListAccess | null {
  if (list.isViewableByFriend(isFriend)) return { kind: 'friend', wishlistId: list.id };
  const token = list.shareToken;
  return token && list.isViewableByLink(token) ? { kind: 'link', token } : null;
}

export class DrizzleMyReservationsRepository implements MyReservationsRepository {
  constructor(private readonly db: Database) {}

  async list(userId: string): Promise<MyReservation[]> {
    const rows = await this.db
      .select({
        item: wishlistItems,
        list: wishlists,
        ownerName: users.name,
        isFriend: friendsWithOwner,
        quantity: reservations.quantity,
        purchasedAt: reservations.purchasedAt,
        reservedAt: reservations.createdAt,
      })
      .from(reservations)
      .innerJoin(wishlistItems, eq(wishlistItems.id, reservations.itemId))
      .innerJoin(wishlists, eq(wishlists.id, wishlistItems.wishlistId))
      .innerJoin(users, eq(users.id, wishlists.ownerId))
      .where(eq(reservations.userId, userId))
      .orderBy(desc(reservations.createdAt));
    return rows.map(({ item, list, isFriend, ...r }) => ({
      ...r,
      item: WishlistItem.restore(item),
      listTitle: list.title,
      access: accessTo(Wishlist.restore(list), isFriend),
    }));
  }

  listRemoved(userId: string): Promise<RemovedReservation[]> {
    return this.db
      .select({
        id: removedReservations.id,
        ownerName: users.name,
        itemTitle: removedReservations.itemTitle,
        purchased: removedReservations.purchased,
        removedAt: removedReservations.removedAt,
      })
      .from(removedReservations)
      .innerJoin(users, eq(users.id, removedReservations.ownerId))
      .where(eq(removedReservations.userId, userId))
      .orderBy(desc(removedReservations.removedAt));
  }

  async setPurchasedAt(userId: string, itemId: string, at: Date | null): Promise<boolean> {
    const rows = await this.db
      .update(reservations)
      .set({ purchasedAt: at })
      .where(and(eq(reservations.userId, userId), eq(reservations.itemId, itemId)))
      .returning({ itemId: reservations.itemId });
    return rows.length > 0;
  }

  cancel(userId: string, itemId: string): Promise<boolean> {
    return cancelReservation(this.db, userId, itemId);
  }

  async dismissRemoved(userId: string, id: string): Promise<boolean> {
    const rows = await this.db
      .delete(removedReservations)
      .where(and(eq(removedReservations.userId, userId), eq(removedReservations.id, id)))
      .returning({ id: removedReservations.id });
    return rows.length > 0;
  }
}
