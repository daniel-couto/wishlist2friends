import { eq, inArray } from 'drizzle-orm';
import type { Database } from '../../../shared/db/database.js';
import { accounts, sessions, users } from '../../identity/infrastructure/identity.schema.js';
import {
  reservations,
  wishlistItems,
  wishlists,
} from '../../wishlist/infrastructure/wishlist.schema.js';
import type {
  PersonalData,
  PersonalDataSource,
} from '../application/ports/personal-data-source.js';

/** Reads across modules' tables (schema-level dependency only, see ADR-0005). Never exports secrets or tokens. */
export class DrizzlePersonalDataSource implements PersonalDataSource {
  constructor(private readonly db: Database) {}

  async collect(userId: string): Promise<PersonalData | null> {
    const [user] = await this.db.select().from(users).where(eq(users.id, userId)).limit(1);
    if (!user) return null;

    const accountRows = await this.db
      .select({ provider: accounts.providerId, createdAt: accounts.createdAt })
      .from(accounts)
      .where(eq(accounts.userId, userId));
    const sessionRows = await this.db
      .select({
        createdAt: sessions.createdAt,
        expiresAt: sessions.expiresAt,
        ipAddress: sessions.ipAddress,
        userAgent: sessions.userAgent,
      })
      .from(sessions)
      .where(eq(sessions.userId, userId));
    const lists = await this.db.select().from(wishlists).where(eq(wishlists.ownerId, userId));
    const items = lists.length
      ? await this.db
          .select()
          .from(wishlistItems)
          .where(
            inArray(
              wishlistItems.wishlistId,
              lists.map((l) => l.id),
            ),
          )
      : [];
    const made = await this.db
      .select({
        wishlistTitle: wishlists.title,
        itemTitle: wishlistItems.title,
        quantity: reservations.quantity,
        createdAt: reservations.createdAt,
      })
      .from(reservations)
      .innerJoin(wishlistItems, eq(wishlistItems.id, reservations.itemId))
      .innerJoin(wishlists, eq(wishlists.id, wishlistItems.wishlistId))
      .where(eq(reservations.userId, userId));

    return {
      profile: {
        id: user.id,
        name: user.name,
        email: user.email,
        emailVerified: user.emailVerified,
        createdAt: user.createdAt,
      },
      signInMethods: accountRows,
      sessions: sessionRows,
      wishlists: lists.map((l) => ({
        id: l.id,
        title: l.title,
        description: l.description,
        visibility: l.visibility,
        createdAt: l.createdAt,
        items: items
          .filter((i) => i.wishlistId === l.id)
          .map(({ wishlistId: _w, ...rest }) => rest),
      })),
      reservationsMade: made,
    };
  }
}
