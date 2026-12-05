import { Logger } from '@nestjs/common';
import { and, asc, eq, inArray, isNotNull, sql } from 'drizzle-orm';
import type { Database } from '../../../shared/db/database.js';
import type { LinkToCatalog } from '../../catalog/catalog.public.js';
import { offers } from '../../catalog/infrastructure/catalog.schema.js';
import { users } from '../../identity/infrastructure/identity.schema.js';
import { WishlistItem } from '../domain/wishlist-item.js';
import type {
  CatalogLinker,
  CatalogReader,
  OfferSummary,
  PriceAlertCandidates,
  UserContact,
} from '../application/ports/repositories.js';
import { wishlistItems, wishlists } from './wishlist.schema.js';

/** Adapter from the wishlist's CatalogLinker port to the catalog module's public use case. */
export class CatalogLinkerAdapter implements CatalogLinker {
  private readonly logger = new Logger('CatalogLinker');

  constructor(private readonly linkToCatalog: LinkToCatalog) {}

  async link(input: Parameters<CatalogLinker['link']>[0]) {
    try {
      const link = await this.linkToCatalog.execute({
        url: input.url,
        storeDomain: input.storeDomain,
        facts: {
          title: input.title,
          brand: input.brand,
          gtin: input.gtin,
          mpn: input.mpn,
          imageUrl: input.imageUrl,
        },
        observed: input.observed && { ...input.observed, availability: 'unknown' },
        confirmedProductId: input.confirmedProductId,
      });
      this.logger.log(
        { offerId: link.offerId, method: link.method, confidence: link.confidence },
        'item linked to catalog',
      );
      return { offerId: link.offerId, method: link.method, confidence: link.confidence };
    } catch (error) {
      // The item is still saved; it simply has no catalog link (and no price monitoring).
      this.logger.warn({ err: error }, 'catalog link failed');
      return null;
    }
  }
}

/** Read model joining items' offers to the other offers of the same product. */
export class DrizzleCatalogReader implements CatalogReader {
  constructor(private readonly db: Database) {}

  async offersForItems(
    offerIds: readonly string[],
    perItem: number,
  ): Promise<Map<string, OfferSummary[]>> {
    const result = new Map<string, OfferSummary[]>();
    if (offerIds.length === 0) return result;
    const own = await this.db
      .select({ id: offers.id, productId: offers.productId })
      .from(offers)
      .where(inArray(offers.id, [...offerIds]));
    const productIds = [...new Set(own.map((o) => o.productId))];
    if (productIds.length === 0) return result;
    const rows = await this.db
      .select()
      .from(offers)
      .where(inArray(offers.productId, productIds))
      // Priced offers first, cheapest first; unknown prices last.
      .orderBy(sql`${offers.priceCents} is null`, asc(offers.priceCents));
    for (const { id, productId } of own) {
      result.set(
        id,
        rows
          .filter((r) => r.productId === productId)
          .slice(0, perItem)
          .map((r) => ({
            offerId: r.id,
            storeDomain: r.storeDomain,
            url: r.url,
            priceCents: r.priceCents,
            currency: r.currency,
            availability: r.availability,
            monitored: r.status === 'active',
            lastCheckedAt: r.lastCheckedAt,
          })),
      );
    }
    return result;
  }
}

export class DrizzlePriceAlertCandidates implements PriceAlertCandidates {
  constructor(private readonly db: Database) {}

  async forProduct(productId: string) {
    const rows = await this.db
      .select({ item: wishlistItems, ownerId: wishlists.ownerId })
      .from(wishlistItems)
      .innerJoin(offers, eq(offers.id, wishlistItems.offerId))
      .innerJoin(wishlists, eq(wishlists.id, wishlistItems.wishlistId))
      .where(and(eq(offers.productId, productId), isNotNull(wishlistItems.priceAlertBelowCents)));
    return rows.map((r) => ({ item: WishlistItem.restore(r.item), ownerId: r.ownerId }));
  }
}

export class DrizzleUserContact implements UserContact {
  constructor(private readonly db: Database) {}

  async contact(userId: string) {
    const [row] = await this.db
      .select({ name: users.name, email: users.email })
      .from(users)
      .where(eq(users.id, userId))
      .limit(1);
    return row ?? null;
  }
}
