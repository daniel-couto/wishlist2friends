import { sql } from 'drizzle-orm';
import {
  boolean,
  check,
  index,
  uniqueIndex,
  integer,
  pgEnum,
  pgTable,
  primaryKey,
  real,
  text,
  timestamp,
  uuid,
} from 'drizzle-orm/pg-core';
import { offers } from '../../catalog/infrastructure/catalog.schema.js';
import { users } from '../../identity/infrastructure/identity.schema.js';

export const visibilityEnum = pgEnum('wishlist_visibility', ['private', 'friends', 'link']);
export const priorityEnum = pgEnum('item_priority', ['low', 'medium', 'high']);
export const priceSourceEnum = pgEnum('price_source', [
  'store_api',
  'json_ld',
  'open_graph',
  'html_meta',
  'manual',
]);

export const wishlists = pgTable(
  'wishlists',
  {
    id: uuid('id').primaryKey(),
    ownerId: uuid('owner_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    title: text('title').notNull(),
    description: text('description'),
    visibility: visibilityEnum('visibility').notNull(),
    shareToken: text('share_token').unique('wishlists_share_token_unique'),
    allowIndexing: boolean('allow_indexing').notNull().default(false),
    revealReservationsToOwner: boolean('reveal_reservations_to_owner').notNull().default(false),
    suspendedAt: timestamp('suspended_at', { withTimezone: true }),
    suspensionReason: text('suspension_reason'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull(),
  },
  (t) => [index('wishlists_owner_idx').on(t.ownerId)],
);

export const wishlistItems = pgTable(
  'wishlist_items',
  {
    id: uuid('id').primaryKey(),
    wishlistId: uuid('wishlist_id')
      .notNull()
      .references(() => wishlists.id, { onDelete: 'cascade' }),
    title: text('title').notNull(),
    url: text('url'),
    storeDomain: text('store_domain'),
    imageUrl: text('image_url'),
    priceCents: integer('price_cents'),
    currency: text('currency'),
    priceSource: priceSourceEnum('price_source'),
    priceCapturedAt: timestamp('price_captured_at', { withTimezone: true }),
    brand: text('brand'),
    gtin: text('gtin'),
    mpn: text('mpn'),
    sku: text('sku'),
    priority: priorityEnum('priority').notNull(),
    desiredQuantity: integer('desired_quantity').notNull(),
    note: text('note'),
    /** Link to the global catalog (ADR-0020); null for items without a store link. */
    offerId: uuid('offer_id').references(() => offers.id, { onDelete: 'set null' }),
    matchMethod: text('match_method'),
    matchConfidence: real('match_confidence'),
    /** E-mail the owner when any offer of this product costs at most this much. */
    priceAlertBelowCents: integer('price_alert_below_cents'),
    lastAlertedPriceCents: integer('last_alerted_price_cents'),
    position: integer('position').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull(),
  },
  (t) => [
    index('wishlist_items_wishlist_idx').on(t.wishlistId, t.position),
    index('wishlist_items_offer_idx').on(t.offerId),
    check('wishlist_items_quantity_check', sql`${t.desiredQuantity} between 1 and 99`),
    check(
      'wishlist_items_price_check',
      sql`${t.priceCents} is null or (${t.priceCents} >= 0 and ${t.currency} is not null)`,
    ),
  ],
);

/** Who reserved what. Never exposed to the list owner (only an opt-in total). */
export const reservations = pgTable(
  'reservations',
  {
    itemId: uuid('item_id')
      .notNull()
      .references(() => wishlistItems.id, { onDelete: 'cascade' }),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    quantity: integer('quantity').notNull(),
    /** Set by the person who reserved ("já comprei"). Shown to nobody else (ADR-0046). */
    purchasedAt: timestamp('purchased_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.itemId, t.userId] }),
    index('reservations_user_idx').on(t.userId),
    check('reservations_quantity_check', sql`${t.quantity} between 1 and 99`),
  ],
);

/**
 * What tells a person that an item they reserved was deleted by its owner (ADR-0046). Written in
 * the same transaction as the deletion; dismissed by the person or purged after 30 days.
 */
export const removedReservations = pgTable(
  'removed_reservations',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    ownerId: uuid('owner_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    itemTitle: text('item_title').notNull(),
    purchased: boolean('purchased').notNull(),
    removedAt: timestamp('removed_at', { withTimezone: true }).notNull(),
  },
  (t) => [
    index('removed_reservations_user_idx').on(t.userId, t.removedAt),
    index('removed_reservations_owner_idx').on(t.ownerId),
  ],
);

/**
 * "Outras lojas" (ADR-0038): other places to buy an item, suggested by the owner's friends or the
 * owner. Only what the person typed: nothing is fetched from the link.
 */
export const storeSuggestions = pgTable(
  'store_suggestions',
  {
    id: uuid('id').primaryKey(),
    itemId: uuid('item_id')
      .notNull()
      .references(() => wishlistItems.id, { onDelete: 'cascade' }),
    wishlistId: uuid('wishlist_id')
      .notNull()
      .references(() => wishlists.id, { onDelete: 'cascade' }),
    suggestedBy: uuid('suggested_by')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    url: text('url').notNull(),
    host: text('host').notNull(),
    priceCents: integer('price_cents'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull(),
  },
  (t) => [
    index('store_suggestions_wishlist_idx').on(t.wishlistId, t.createdAt),
    uniqueIndex('store_suggestions_item_url_unique').on(t.itemId, t.url),
    check(
      'store_suggestions_price_check',
      sql`${t.priceCents} is null or ${t.priceCents} between 0 and 1000000000`,
    ),
  ],
);

export const reportReasonEnum = pgEnum('report_reason', ['fraud', 'offensive', 'spam', 'other']);

/** Reports of abusive lists or pools; the reporter is kept only to limit abuse of reporting. */
export const wishlistReports = pgTable(
  'wishlist_reports',
  {
    id: uuid('id').primaryKey(),
    wishlistId: uuid('wishlist_id')
      .notNull()
      .references(() => wishlists.id, { onDelete: 'cascade' }),
    reporterId: uuid('reporter_id').references(() => users.id, { onDelete: 'set null' }),
    /** Set when the report is about one suggested store link, not the whole list (ADR-0038). */
    storeSuggestionId: uuid('store_suggestion_id').references(() => storeSuggestions.id, {
      onDelete: 'cascade',
    }),
    reason: reportReasonEnum('reason').notNull(),
    details: text('details'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull(),
    resolvedAt: timestamp('resolved_at', { withTimezone: true }),
  },
  (t) => [
    index('wishlist_reports_open_idx')
      .on(t.createdAt)
      .where(sql`${t.resolvedAt} is null`),
  ],
);
