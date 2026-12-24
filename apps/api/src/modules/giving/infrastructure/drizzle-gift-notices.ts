import { and, eq, isNull, lte, or, sql } from 'drizzle-orm';
import type { Database } from '../../../shared/db/database.js';
import { offers } from '../../catalog/infrastructure/catalog.schema.js';
import { users } from '../../identity/infrastructure/identity.schema.js';
import { friendships } from '../../social/infrastructure/social.schema.js';
import { wishlistItems, wishlists } from '../../wishlist/infrastructure/wishlist.schema.js';
import type { GiftNoticeRepository, NoticePreferences } from '../application/ports.js';
import { giftNotices } from './giving.schema.js';

export class DrizzleGiftNotices implements GiftNoticeRepository {
  constructor(private readonly db: Database) {}

  async preferences(userId: string): Promise<NoticePreferences> {
    const [row] = await this.db
      .select({ priceDrops: giftNotices.priceDrops })
      .from(giftNotices)
      .where(eq(giftNotices.userId, userId));
    return row ?? { priceDrops: false };
  }

  async save(userId: string, preferences: NoticePreferences): Promise<void> {
    await this.db
      .insert(giftNotices)
      .values({ userId, ...preferences })
      .onConflictDoUpdate({ target: giftNotices.userId, set: preferences });
  }

  priceDropReaders(productId: string, quietSince: Date) {
    return this.db
      .select({
        userId: giftNotices.userId,
        email: users.email,
        lastSentAt: giftNotices.priceDropSentAt,
      })
      .from(giftNotices)
      .innerJoin(users, eq(users.id, giftNotices.userId))
      .where(
        and(
          eq(giftNotices.priceDrops, true),
          eq(users.emailVerified, true),
          or(isNull(giftNotices.priceDropSentAt), lte(giftNotices.priceDropSentAt, quietSince)),
          sql`exists (
            select 1 from ${wishlistItems} i
            join ${offers} o on o.id = i.offer_id
            join ${wishlists} w on w.id = i.wishlist_id
            join ${friendships} f on (f.user_a = w.owner_id and f.user_b = ${giftNotices.userId})
              or (f.user_b = w.owner_id and f.user_a = ${giftNotices.userId})
            where o.product_id = ${productId})`,
        ),
      );
  }

  async claimPriceDrop(userId: string, now: Date, quietSince: Date): Promise<boolean> {
    const rows = await this.db
      .update(giftNotices)
      .set({ priceDropSentAt: now })
      .where(
        and(
          eq(giftNotices.userId, userId),
          eq(giftNotices.priceDrops, true),
          or(isNull(giftNotices.priceDropSentAt), lte(giftNotices.priceDropSentAt, quietSince)),
        ),
      )
      .returning({ userId: giftNotices.userId });
    return rows.length > 0;
  }

  async releasePriceDrop(userId: string, previous: Date | null): Promise<void> {
    await this.db
      .update(giftNotices)
      .set({ priceDropSentAt: previous })
      .where(eq(giftNotices.userId, userId));
  }
}
