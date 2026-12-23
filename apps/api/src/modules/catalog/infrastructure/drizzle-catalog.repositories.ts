import { and, asc, desc, eq, gte, isNotNull, isNull, lte, or, sql } from 'drizzle-orm';
import type { Database } from '../../../shared/db/database.js';
import { isUniqueViolation } from '../../../shared/db/pg-errors.js';
import type { DomainEvent } from '../../../shared/kernel/domain-event.js';
import { outbox } from '../../../shared/outbox/outbox.schema.js';
import {
  DuplicateGtinError,
  DuplicateOfferUrlError,
  type OfferRepository,
  type PricePoint,
  type ProductRepository,
} from '../application/ports/catalog-repositories.js';
import { Offer } from '../domain/offer.js';
import { Product } from '../domain/product.js';
import { offers, pricePoints, products } from './catalog.schema.js';

/** Minimum word similarity for a misspelled query (0 to 1). */
const TYPO_THRESHOLD = 0.6;

const toProduct = (row: typeof products.$inferSelect): Product => Product.restore({ ...row });
const toOffer = (row: typeof offers.$inferSelect): Offer => Offer.restore({ ...row });

export class DrizzleProductRepository implements ProductRepository {
  constructor(private readonly db: Database) {}

  async findById(id: string): Promise<Product | null> {
    const [row] = await this.db.select().from(products).where(eq(products.id, id)).limit(1);
    return row ? toProduct(row) : null;
  }

  async findByGtin(gtin: string): Promise<Product | null> {
    const [row] = await this.db.select().from(products).where(eq(products.gtin, gtin)).limit(1);
    return row ? toProduct(row) : null;
  }

  async findByBrandAndMpn(normalizedBrand: string, mpn: string): Promise<Product[]> {
    const rows = await this.db
      .select()
      .from(products)
      .where(
        and(
          eq(products.normalizedBrand, normalizedBrand),
          eq(products.mpn, mpn),
          isNull(products.mergedIntoId),
        ),
      )
      .limit(5);
    return rows.map(toProduct);
  }

  async searchListed(normalizedQuery: string, limit: number): Promise<Product[]> {
    // Normalized text has only letters, digits, spaces and the dot of "1.5l".
    const words = normalizedQuery.split(' ').slice(0, 10);
    const everyWord = and(
      ...words.map((w) => sql`${products.normalizedTitle} ~ ${`\\m${w.replace(/\./g, '\\.')}`}`),
    )!;
    const wordSimilarity = sql<number>`word_similarity(${normalizedQuery}, ${products.normalizedTitle})`;
    const rows = await this.db.transaction(async (tx) => {
      await tx.execute(
        sql`select set_config('pg_trgm.word_similarity_threshold', ${String(TYPO_THRESHOLD)}, true)`,
      );
      return tx
        .select()
        .from(products)
        .where(
          and(
            isNotNull(products.listedAt),
            isNull(products.mergedIntoId),
            or(everyWord, sql`${products.normalizedTitle} %> ${normalizedQuery}`),
          ),
        )
        .orderBy(desc(everyWord), desc(wordSimilarity), sql`length(${products.title})`, products.id)
        .limit(limit);
    });
    return rows.map(toProduct);
  }

  async findSimilarTitles(normalizedTitle: string, minSimilarity: number, limit: number) {
    const similarity = sql<number>`similarity(${products.normalizedTitle}, ${normalizedTitle})`;
    // `%` uses the trigram index; the threshold is applied again on the exact score.
    const rows = await this.db.transaction(async (tx) => {
      await tx.execute(
        sql`select set_config('pg_trgm.similarity_threshold', ${String(minSimilarity)}, true)`,
      );
      return tx
        .select({ product: products, similarity })
        .from(products)
        .where(
          and(
            sql`${products.normalizedTitle} % ${normalizedTitle}`,
            isNull(products.mergedIntoId),
            isNotNull(products.listedAt),
          ),
        )
        .orderBy(desc(similarity))
        .limit(limit);
    });
    return rows
      .filter((r) => r.similarity >= minSimilarity)
      .map((r) => ({ product: toProduct(r.product), similarity: Number(r.similarity) }));
  }

  async save(product: Product): Promise<void> {
    const { id, ...rest } = product.snapshot();
    try {
      await this.db
        .insert(products)
        .values({ id, ...rest })
        .onConflictDoUpdate({ target: products.id, set: rest });
    } catch (error) {
      if (isUniqueViolation(error, 'products_gtin_unique')) throw new DuplicateGtinError();
      throw error;
    }
  }
}

export class DrizzleOfferRepository implements OfferRepository {
  constructor(private readonly db: Database) {}

  async findById(id: string): Promise<Offer | null> {
    const [row] = await this.db.select().from(offers).where(eq(offers.id, id)).limit(1);
    return row ? toOffer(row) : null;
  }

  async findByUrl(url: string): Promise<Offer | null> {
    const [row] = await this.db.select().from(offers).where(eq(offers.url, url)).limit(1);
    return row ? toOffer(row) : null;
  }

  async listDue(now: Date, limit: number): Promise<Offer[]> {
    const rows = await this.db
      .select()
      .from(offers)
      .where(and(eq(offers.status, 'active'), lte(offers.nextCheckAt, now)))
      .orderBy(asc(offers.nextCheckAt))
      .limit(limit);
    return rows.map(toOffer);
  }

  async listByProduct(productId: string): Promise<Offer[]> {
    const rows = await this.db.select().from(offers).where(eq(offers.productId, productId));
    return rows.map(toOffer);
  }

  async save(
    offer: Offer,
    extras: { pricePoint?: PricePoint; events?: DomainEvent[] } = {},
  ): Promise<void> {
    const { id, ...rest } = offer.snapshot();
    try {
      await this.db.transaction(async (tx) => {
        await tx
          .insert(offers)
          .values({ id, ...rest })
          .onConflictDoUpdate({ target: offers.id, set: rest });
        if (extras.pricePoint) await tx.insert(pricePoints).values(extras.pricePoint);
        if (extras.events?.length) {
          await tx.insert(outbox).values(
            extras.events.map((e) => ({
              id: e.id,
              type: e.type,
              payload: e.payload,
              occurredAt: e.occurredAt,
            })),
          );
        }
      });
    } catch (error) {
      if (isUniqueViolation(error, 'offers_url_unique')) throw new DuplicateOfferUrlError();
      throw error;
    }
  }

  async pricePoints(offerId: string, since: Date): Promise<PricePoint[]> {
    return this.db
      .select()
      .from(pricePoints)
      .where(and(eq(pricePoints.offerId, offerId), gte(pricePoints.capturedAt, since)))
      .orderBy(asc(pricePoints.capturedAt));
  }
}
