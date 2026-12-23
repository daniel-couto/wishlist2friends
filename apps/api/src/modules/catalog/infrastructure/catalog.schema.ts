import { sql } from 'drizzle-orm';
import {
  check,
  index,
  integer,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uuid,
  type AnyPgColumn,
} from 'drizzle-orm/pg-core';

export const collectionPolicyEnum = pgEnum('collection_policy', [
  'api',
  'structured_data',
  'disabled',
]);

export const stores = pgTable('stores', {
  id: uuid('id').primaryKey(),
  domain: text('domain').notNull().unique('stores_domain_unique'),
  name: text('name').notNull(),
  collectionPolicy: collectionPolicyEnum('collection_policy').notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull(),
});

export const availabilityEnum = pgEnum('availability', [
  'in_stock',
  'out_of_stock',
  'preorder',
  'unknown',
]);
export const offerStatusEnum = pgEnum('offer_status', ['active', 'unmonitorable']);
export const offerPriceSourceEnum = pgEnum('offer_price_source', [
  'store_api',
  'json_ld',
  'open_graph',
  'html_meta',
  'manual',
]);

/** Canonical products (store-independent). See ADR-0020 for the matching rules. */
export const products = pgTable(
  'products',
  {
    id: uuid('id').primaryKey(),
    title: text('title').notNull(),
    normalizedTitle: text('normalized_title').notNull(),
    brand: text('brand'),
    normalizedBrand: text('normalized_brand'),
    gtin: text('gtin').unique('products_gtin_unique'),
    mpn: text('mpn'),
    imageUrl: text('image_url'),
    mergedIntoId: uuid('merged_into_id').references((): AnyPgColumn => products.id),
    /** Null while title, brand and image are typed text, never shown to others (ADR-0041). */
    listedAt: timestamp('listed_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull(),
  },
  (t) => [
    index('products_brand_mpn_idx').on(t.normalizedBrand, t.mpn),
    index('products_title_trgm_idx').using('gin', sql`${t.normalizedTitle} gin_trgm_ops`),
  ],
);

/** A product at one store URL, with its last known price and monitoring schedule. */
export const offers = pgTable(
  'offers',
  {
    id: uuid('id').primaryKey(),
    productId: uuid('product_id')
      .notNull()
      .references(() => products.id),
    storeDomain: text('store_domain').notNull(),
    url: text('url').notNull().unique('offers_url_unique'),
    priceCents: integer('price_cents'),
    currency: text('currency'),
    availability: availabilityEnum('availability').notNull(),
    priceSource: offerPriceSourceEnum('price_source'),
    status: offerStatusEnum('status').notNull(),
    statusReason: text('status_reason'),
    consecutiveFailures: integer('consecutive_failures').notNull().default(0),
    lastCheckedAt: timestamp('last_checked_at', { withTimezone: true }),
    nextCheckAt: timestamp('next_check_at', { withTimezone: true }).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull(),
  },
  (t) => [
    index('offers_product_idx').on(t.productId),
    index('offers_due_idx')
      .on(t.nextCheckAt)
      .where(sql`${t.status} = 'active'`),
    check(
      'offers_price_check',
      sql`${t.priceCents} is null or (${t.priceCents} >= 0 and ${t.currency} is not null)`,
    ),
  ],
);

/** Price history, one row per observed change (and the first observation). */
export const pricePoints = pgTable(
  'price_points',
  {
    id: uuid('id').primaryKey(),
    offerId: uuid('offer_id')
      .notNull()
      .references(() => offers.id, { onDelete: 'cascade' }),
    priceCents: integer('price_cents').notNull(),
    currency: text('currency').notNull(),
    availability: availabilityEnum('availability').notNull(),
    source: offerPriceSourceEnum('source').notNull(),
    capturedAt: timestamp('captured_at', { withTimezone: true }).notNull(),
  },
  (t) => [index('price_points_offer_idx').on(t.offerId, t.capturedAt)],
);
