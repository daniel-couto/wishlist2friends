import { and, desc, eq, isNotNull, isNull, sql } from 'drizzle-orm';
import type { PgColumn } from 'drizzle-orm/pg-core';
import type { Database } from '../../../shared/db/database.js';
import { users } from '../../identity/infrastructure/identity.schema.js';
import { friendships } from '../../social/infrastructure/social.schema.js';
import {
  reservations,
  wishlistItems,
  wishlists,
} from '../../wishlist/infrastructure/wishlist.schema.js';
import type { GiftNoteRepository, NewNote, NoteBox } from '../application/ports.js';
import { giftNotes } from './giving.schema.js';

const areFriends = (a: PgColumn, b: PgColumn) => sql<boolean>`exists (
  select 1 from ${friendships}
  where ${friendships.userA} = least(${a}, ${b}) and ${friendships.userB} = greatest(${a}, ${b}))`;

export class DrizzleGiftNotes implements GiftNoteRepository {
  constructor(private readonly db: Database) {}

  async box(userId: string): Promise<NoteBox> {
    const [written, received] = await Promise.all([
      this.db
        .select({
          id: giftNotes.id,
          itemId: giftNotes.itemId,
          itemTitle: giftNotes.itemTitle,
          toName: users.name,
          message: giftNotes.message,
          deliveredAt: giftNotes.deliveredAt,
        })
        .from(giftNotes)
        .innerJoin(users, eq(users.id, giftNotes.toUserId))
        .where(eq(giftNotes.fromUserId, userId))
        .orderBy(desc(giftNotes.createdAt)),
      this.db
        .select({
          id: giftNotes.id,
          itemTitle: giftNotes.itemTitle,
          fromName: users.name,
          message: sql<string>`${giftNotes.message}`,
          deliveredAt: sql<Date>`${giftNotes.deliveredAt}`.mapWith(giftNotes.deliveredAt),
        })
        .from(giftNotes)
        .innerJoin(users, eq(users.id, giftNotes.fromUserId))
        .where(
          and(
            eq(giftNotes.toUserId, userId),
            isNotNull(giftNotes.deliveredAt),
            isNotNull(giftNotes.message),
          ),
        )
        .orderBy(desc(giftNotes.deliveredAt)),
    ]);
    return {
      // Once delivered, the text belongs to the recipient, who may have erased it.
      written: written.map((n) => ({ ...n, message: n.deliveredAt ? null : n.message })),
      received,
    };
  }

  async reservedFromFriend(userId: string, itemId: string) {
    const [row] = await this.db
      .select({ toUserId: wishlists.ownerId, itemTitle: wishlistItems.title })
      .from(reservations)
      .innerJoin(wishlistItems, eq(wishlistItems.id, reservations.itemId))
      .innerJoin(wishlists, eq(wishlists.id, wishlistItems.wishlistId))
      .where(
        and(
          eq(reservations.userId, userId),
          eq(reservations.itemId, itemId),
          sql`${wishlists.visibility} <> 'private'`,
          isNull(wishlists.suspendedAt),
          areFriends(reservations.userId, wishlists.ownerId),
        ),
      );
    return row ?? null;
  }

  async save({ at, ...note }: NewNote): Promise<boolean> {
    const rows = await this.db
      .insert(giftNotes)
      .values({ ...note, createdAt: at, updatedAt: at })
      .onConflictDoUpdate({
        target: [giftNotes.itemId, giftNotes.fromUserId],
        set: { message: note.message, itemTitle: note.itemTitle, updatedAt: at },
        setWhere: isNull(giftNotes.deliveredAt),
      })
      .returning({ id: giftNotes.id });
    return rows.length > 0;
  }

  async deliver(userId: string, noteId: string, at: Date) {
    const mine = and(
      eq(giftNotes.id, noteId),
      eq(giftNotes.fromUserId, userId),
      isNull(giftNotes.deliveredAt),
    );
    const rows = await this.db
      .update(giftNotes)
      .set({ deliveredAt: at, updatedAt: at })
      .where(and(mine, areFriends(giftNotes.fromUserId, giftNotes.toUserId)))
      .returning({ id: giftNotes.id });
    if (rows.length > 0) return 'delivered' as const;
    const [left] = await this.db.select({ id: giftNotes.id }).from(giftNotes).where(mine);
    return left ? ('not_friends' as const) : ('not_found' as const);
  }

  async remove(userId: string, noteId: string): Promise<boolean> {
    const takenBack = await this.db
      .delete(giftNotes)
      .where(
        and(
          eq(giftNotes.id, noteId),
          eq(giftNotes.fromUserId, userId),
          isNull(giftNotes.deliveredAt),
        ),
      )
      .returning({ id: giftNotes.id });
    if (takenBack.length > 0) return true;
    // Erases the text and keeps the row, so the giver cannot send another note for the same gift.
    const erased = await this.db
      .update(giftNotes)
      .set({ message: null })
      .where(
        and(
          eq(giftNotes.id, noteId),
          eq(giftNotes.toUserId, userId),
          isNotNull(giftNotes.deliveredAt),
          isNotNull(giftNotes.message),
        ),
      )
      .returning({ id: giftNotes.id });
    return erased.length > 0;
  }
}
