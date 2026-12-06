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
import { wishlistItems, wishlists } from '../../wishlist/infrastructure/wishlist.schema.js';

export const pixKeyTypeEnum = pgEnum('pix_key_type', ['random', 'email', 'phone', 'cpf', 'cnpj']);
export const poolStatusEnum = pgEnum('pool_status', ['open', 'closed']);
export const contributionStatusEnum = pgEnum('contribution_status', [
  'declared',
  'confirmed',
  'rejected',
]);
export const paymentChangeActionEnum = pgEnum('payment_change_action', ['set', 'removed']);

/** The owner's Pix details (personal data when the key is a CPF, phone or e-mail). */
export const paymentDetails = pgTable('payment_details', {
  userId: uuid('user_id')
    .primaryKey()
    .references(() => users.id, { onDelete: 'cascade' }),
  keyType: pixKeyTypeEnum('key_type').notNull(),
  key: text('key').notNull(),
  beneficiaryName: text('beneficiary_name').notNull(),
  city: text('city').notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull(),
  keyChangedAt: timestamp('key_changed_at', { withTimezone: true }),
});

/** Change history: masked key and a one-way fingerprint, never the key itself. */
export const paymentDetailChanges = pgTable(
  'payment_detail_changes',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    changedAt: timestamp('changed_at', { withTimezone: true }).notNull(),
    action: paymentChangeActionEnum('action').notNull(),
    keyType: pixKeyTypeEnum('key_type').notNull(),
    maskedKey: text('masked_key').notNull(),
    keyFingerprint: text('key_fingerprint').notNull(),
  },
  (t) => [index('payment_detail_changes_user_idx').on(t.userId, t.changedAt)],
);

export const pools = pgTable(
  'pools',
  {
    id: uuid('id').primaryKey(),
    itemId: uuid('item_id')
      .notNull()
      .unique('pools_item_unique')
      .references(() => wishlistItems.id, { onDelete: 'cascade' }),
    wishlistId: uuid('wishlist_id')
      .notNull()
      .references(() => wishlists.id, { onDelete: 'cascade' }),
    ownerId: uuid('owner_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    targetCents: integer('target_cents').notNull(),
    status: poolStatusEnum('status').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull(),
  },
  (t) => [
    index('pools_wishlist_idx').on(t.wishlistId),
    check('pools_target_positive', sql`${t.targetCents} > 0`),
  ],
);

export const poolContributions = pgTable(
  'pool_contributions',
  {
    id: uuid('id').primaryKey(),
    poolId: uuid('pool_id')
      .notNull()
      .references(() => pools.id, { onDelete: 'cascade' }),
    contributorId: uuid('contributor_id').references(() => users.id, { onDelete: 'set null' }),
    amountCents: integer('amount_cents').notNull(),
    message: text('message'),
    anonymous: boolean('anonymous').notNull(),
    status: contributionStatusEnum('status').notNull(),
    declaredAt: timestamp('declared_at', { withTimezone: true }).notNull(),
    decidedAt: timestamp('decided_at', { withTimezone: true }),
  },
  (t) => [
    index('pool_contributions_pool_idx').on(t.poolId),
    index('pool_contributions_contributor_idx').on(t.contributorId),
    check('pool_contributions_amount_positive', sql`${t.amountCents} > 0`),
  ],
);

export const safetyBriefingRoleEnum = pgEnum('safety_briefing_role', ['owner', 'contributor']);

/**
 * Who finished which version of the safety briefing, and when (the record of informed use).
 * Rows go with the account: deleting it deletes them (LGPD art. 16).
 */
export const safetyBriefingAcceptances = pgTable(
  'safety_briefing_acceptances',
  {
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    role: safetyBriefingRoleEnum('role').notNull(),
    version: text('version').notNull(),
    acceptedAt: timestamp('accepted_at', { withTimezone: true }).notNull(),
  },
  (t) => [primaryKey({ columns: [t.userId, t.role, t.version] })],
);
