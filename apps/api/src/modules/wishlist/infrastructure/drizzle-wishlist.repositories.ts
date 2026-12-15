import { and, count, desc, eq, inArray, isNull, max, ne, sql, sum } from 'drizzle-orm';
import type { Database } from '../../../shared/db/database.js';
import { isUniqueViolation } from '../../../shared/db/pg-errors.js';
import { users } from '../../identity/infrastructure/identity.schema.js';
import { decideReservation, type ReservationDecision } from '../domain/reservation-policy.js';
import { WishlistItem } from '../domain/wishlist-item.js';
import { Wishlist } from '../domain/wishlist.js';
import type { StoreSuggestion } from '../domain/store-suggestion.js';
import {
  DuplicateSuggestionError,
  type OpenReport,
  type ReportRepository,
  type ReservationRepository,
  type StoreSuggestionRepository,
  type StoreSuggestionWithAuthor,
  type UserDirectory,
  type WishlistItemRepository,
  type WishlistRepository,
} from '../application/ports/repositories.js';
import {
  reservations,
  storeSuggestions,
  wishlistItems,
  wishlistReports,
  wishlists,
} from './wishlist.schema.js';

export class DrizzleWishlistRepository implements WishlistRepository {
  constructor(private readonly db: Database) {}

  async findById(id: string): Promise<Wishlist | null> {
    const [row] = await this.db.select().from(wishlists).where(eq(wishlists.id, id)).limit(1);
    return row ? Wishlist.restore(row) : null;
  }

  async findByShareToken(token: string): Promise<Wishlist | null> {
    const [row] = await this.db
      .select()
      .from(wishlists)
      .where(eq(wishlists.shareToken, token))
      .limit(1);
    return row ? Wishlist.restore(row) : null;
  }

  async listByOwner(ownerId: string): Promise<{ wishlist: Wishlist; itemCount: number }[]> {
    const rows = await this.db
      .select({ w: wishlists, itemCount: count(wishlistItems.id) })
      .from(wishlists)
      .leftJoin(wishlistItems, eq(wishlistItems.wishlistId, wishlists.id))
      .where(eq(wishlists.ownerId, ownerId))
      .groupBy(wishlists.id)
      .orderBy(wishlists.createdAt);
    return rows.map((r) => ({ wishlist: Wishlist.restore(r.w), itemCount: Number(r.itemCount) }));
  }

  async listSharedWithFriends(
    ownerId: string,
  ): Promise<{ wishlist: Wishlist; itemCount: number }[]> {
    const rows = await this.db
      .select({ w: wishlists, itemCount: count(wishlistItems.id) })
      .from(wishlists)
      .leftJoin(wishlistItems, eq(wishlistItems.wishlistId, wishlists.id))
      .where(
        and(
          eq(wishlists.ownerId, ownerId),
          ne(wishlists.visibility, 'private'),
          isNull(wishlists.suspendedAt),
        ),
      )
      .groupBy(wishlists.id)
      .orderBy(desc(wishlists.updatedAt));
    return rows.map((r) => ({ wishlist: Wishlist.restore(r.w), itemCount: Number(r.itemCount) }));
  }

  async countItems(wishlistId: string): Promise<number> {
    const [row] = await this.db
      .select({ n: count() })
      .from(wishlistItems)
      .where(eq(wishlistItems.wishlistId, wishlistId));
    return Number(row?.n ?? 0);
  }

  async save(wishlist: Wishlist): Promise<void> {
    const s = wishlist.snapshot();
    await this.db
      .insert(wishlists)
      .values(s)
      .onConflictDoUpdate({
        target: wishlists.id,
        set: {
          title: s.title,
          description: s.description,
          visibility: s.visibility,
          shareToken: s.shareToken,
          allowIndexing: s.allowIndexing,
          revealReservationsToOwner: s.revealReservationsToOwner,
          suspendedAt: s.suspendedAt,
          suspensionReason: s.suspensionReason,
          updatedAt: s.updatedAt,
        },
      });
  }

  async delete(id: string): Promise<void> {
    await this.db.delete(wishlists).where(eq(wishlists.id, id));
  }
}

export class DrizzleWishlistItemRepository implements WishlistItemRepository {
  constructor(private readonly db: Database) {}

  async findById(id: string): Promise<WishlistItem | null> {
    const [row] = await this.db
      .select()
      .from(wishlistItems)
      .where(eq(wishlistItems.id, id))
      .limit(1);
    return row ? WishlistItem.restore(row) : null;
  }

  async listByWishlist(wishlistId: string): Promise<WishlistItem[]> {
    const rows = await this.db
      .select()
      .from(wishlistItems)
      .where(eq(wishlistItems.wishlistId, wishlistId))
      .orderBy(wishlistItems.position);
    return rows.map((r) => WishlistItem.restore(r));
  }

  async nextPosition(wishlistId: string): Promise<number> {
    const [row] = await this.db
      .select({ p: max(wishlistItems.position) })
      .from(wishlistItems)
      .where(eq(wishlistItems.wishlistId, wishlistId));
    return (row?.p ?? -1) + 1;
  }

  async save(item: WishlistItem): Promise<void> {
    const s = item.snapshot();
    const { id: _id, wishlistId: _w, createdAt: _c, ...updatable } = s;
    await this.db
      .insert(wishlistItems)
      .values(s)
      .onConflictDoUpdate({ target: wishlistItems.id, set: updatable });
  }

  async delete(id: string): Promise<void> {
    await this.db.delete(wishlistItems).where(eq(wishlistItems.id, id));
  }
}

export class DrizzleReservationRepository implements ReservationRepository {
  constructor(private readonly db: Database) {}

  async totalsByItem(itemIds: readonly string[]): Promise<Map<string, number>> {
    if (itemIds.length === 0) return new Map();
    const rows = await this.db
      .select({ itemId: reservations.itemId, total: sum(reservations.quantity) })
      .from(reservations)
      .where(inArray(reservations.itemId, [...itemIds]))
      .groupBy(reservations.itemId);
    return new Map(rows.map((r) => [r.itemId, Number(r.total ?? 0)]));
  }

  async byUserForItems(userId: string, itemIds: readonly string[]): Promise<Map<string, number>> {
    if (itemIds.length === 0) return new Map();
    const rows = await this.db
      .select({ itemId: reservations.itemId, quantity: reservations.quantity })
      .from(reservations)
      .where(and(eq(reservations.userId, userId), inArray(reservations.itemId, [...itemIds])));
    return new Map(rows.map((r) => [r.itemId, r.quantity]));
  }

  /** Row lock on the item serializes concurrent reservations for it. */
  reserve(input: {
    itemId: string;
    userId: string;
    ownerId: string;
    quantity: number;
    now: Date;
  }): Promise<ReservationDecision> {
    return this.db.transaction(async (tx) => {
      const [item] = await tx
        .select({ desired: wishlistItems.desiredQuantity })
        .from(wishlistItems)
        .where(eq(wishlistItems.id, input.itemId))
        .for('update');
      if (!item) return { ok: false, reason: 'exceeds_desired_quantity' } as const;
      const [others] = await tx
        .select({ total: sum(reservations.quantity) })
        .from(reservations)
        .where(
          and(
            eq(reservations.itemId, input.itemId),
            sql`${reservations.userId} <> ${input.userId}`,
          ),
        );
      const decision = decideReservation({
        viewerId: input.userId,
        ownerId: input.ownerId,
        desiredQuantity: item.desired,
        reservedByOthers: Number(others?.total ?? 0),
        requested: input.quantity,
      });
      if (!decision.ok) return decision;
      await tx
        .insert(reservations)
        .values({
          itemId: input.itemId,
          userId: input.userId,
          quantity: input.quantity,
          createdAt: input.now,
          updatedAt: input.now,
        })
        .onConflictDoUpdate({
          target: [reservations.itemId, reservations.userId],
          set: { quantity: input.quantity, updatedAt: input.now },
        });
      return decision;
    });
  }

  async cancel(itemId: string, userId: string): Promise<void> {
    await this.db
      .delete(reservations)
      .where(and(eq(reservations.itemId, itemId), eq(reservations.userId, userId)));
  }

  async listByUser(
    userId: string,
  ): Promise<{ itemId: string; quantity: number; createdAt: Date }[]> {
    return this.db
      .select({
        itemId: reservations.itemId,
        quantity: reservations.quantity,
        createdAt: reservations.createdAt,
      })
      .from(reservations)
      .where(eq(reservations.userId, userId));
  }
}

export class DrizzleUserDirectory implements UserDirectory {
  constructor(private readonly db: Database) {}

  async displayName(userId: string): Promise<string | null> {
    const [row] = await this.db
      .select({ name: users.name })
      .from(users)
      .where(eq(users.id, userId))
      .limit(1);
    return row?.name ?? null;
  }
}

export class DrizzleReportRepository implements ReportRepository {
  constructor(private readonly db: Database) {}

  async add(report: Parameters<ReportRepository['add']>[0]): Promise<void> {
    await this.db.insert(wishlistReports).values(report);
  }

  async resolve(reportId: string, now: Date): Promise<boolean> {
    const rows = await this.db
      .update(wishlistReports)
      .set({ resolvedAt: now })
      .where(and(eq(wishlistReports.id, reportId), isNull(wishlistReports.resolvedAt)))
      .returning({ id: wishlistReports.id });
    return rows.length > 0;
  }

  async listOpen(limit: number): Promise<OpenReport[]> {
    const rows = await this.db
      .select({
        id: wishlistReports.id,
        wishlistId: wishlistReports.wishlistId,
        wishlistTitle: wishlists.title,
        reason: wishlistReports.reason,
        details: wishlistReports.details,
        createdAt: wishlistReports.createdAt,
        suspendedAt: wishlists.suspendedAt,
        suggestionId: storeSuggestions.id,
        suggestionUrl: storeSuggestions.url,
        suggestionHost: storeSuggestions.host,
      })
      .from(wishlistReports)
      .innerJoin(wishlists, eq(wishlists.id, wishlistReports.wishlistId))
      .leftJoin(storeSuggestions, eq(storeSuggestions.id, wishlistReports.storeSuggestionId))
      .where(isNull(wishlistReports.resolvedAt))
      .orderBy(desc(wishlistReports.createdAt))
      .limit(limit);
    return rows.map(({ suspendedAt, suggestionId, suggestionUrl, suggestionHost, ...r }) => ({
      ...r,
      wishlistSuspended: suspendedAt !== null,
      storeSuggestion:
        suggestionId && suggestionUrl && suggestionHost
          ? { id: suggestionId, url: suggestionUrl, host: suggestionHost }
          : null,
    }));
  }

  async resolveForWishlist(wishlistId: string, now: Date): Promise<void> {
    await this.db
      .update(wishlistReports)
      .set({ resolvedAt: now })
      .where(and(eq(wishlistReports.wishlistId, wishlistId), isNull(wishlistReports.resolvedAt)));
  }
}

export class DrizzleStoreSuggestionRepository implements StoreSuggestionRepository {
  constructor(private readonly db: Database) {}

  async listByWishlist(wishlistId: string): Promise<StoreSuggestionWithAuthor[]> {
    const rows = await this.db
      .select({ s: storeSuggestions, name: users.name })
      .from(storeSuggestions)
      .innerJoin(users, eq(users.id, storeSuggestions.suggestedBy))
      .where(eq(storeSuggestions.wishlistId, wishlistId))
      .orderBy(storeSuggestions.createdAt);
    return rows.map((r) => ({ ...r.s, suggestedByName: r.name }));
  }

  listByItem(itemId: string): Promise<StoreSuggestion[]> {
    return this.db.select().from(storeSuggestions).where(eq(storeSuggestions.itemId, itemId));
  }

  async findById(id: string): Promise<StoreSuggestion | null> {
    const [row] = await this.db
      .select()
      .from(storeSuggestions)
      .where(eq(storeSuggestions.id, id))
      .limit(1);
    return row ?? null;
  }

  async add(suggestion: StoreSuggestion): Promise<void> {
    try {
      await this.db.insert(storeSuggestions).values(suggestion);
    } catch (e) {
      if (isUniqueViolation(e)) throw new DuplicateSuggestionError();
      throw e;
    }
  }

  async delete(id: string): Promise<void> {
    await this.db.delete(storeSuggestions).where(eq(storeSuggestions.id, id));
  }
}
