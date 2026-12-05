import { sql } from 'drizzle-orm';
import {
  boolean,
  check,
  index,
  integer,
  pgEnum,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uuid,
} from 'drizzle-orm/pg-core';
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
    position: integer('position').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull(),
  },
  (t) => [
    index('wishlist_items_wishlist_idx').on(t.wishlistId, t.position),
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
    createdAt: timestamp('created_at', { withTimezone: true }).notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.itemId, t.userId] }),
    index('reservations_user_idx').on(t.userId),
    check('reservations_quantity_check', sql`${t.quantity} between 1 and 99`),
  ],
);
