import { sql } from 'drizzle-orm';
import { boolean, check, index, pgTable, text, timestamp, unique, uuid } from 'drizzle-orm/pg-core';
import { users } from '../../identity/infrastructure/identity.schema.js';
import { reportReasonEnum, wishlistItems } from '../../wishlist/infrastructure/wishlist.schema.js';

/** E-mails a person turned on about giving (ADR-0048). No row means everything is off. */
export const giftNotices = pgTable('gift_notices', {
  userId: uuid('user_id')
    .primaryKey()
    .references(() => users.id, { onDelete: 'cascade' }),
  priceDrops: boolean('price_drops').notNull().default(false),
  /** Limits how often we write to the same person. */
  priceDropSentAt: timestamp('price_drop_sent_at', { withTimezone: true }),
  weeklyWish: boolean('weekly_wish').notNull().default(false),
  weeklyWishSentAt: timestamp('weekly_wish_sent_at', { withTimezone: true }),
});

/**
 * The note that goes with a gift (ADR-0049). The recipient learns of it only once `deliveredAt` is set. It
 * outlives the item, because the owner may delete it before the gift arrives.
 */
export const giftNotes = pgTable(
  'gift_notes',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    itemId: uuid('item_id').references(() => wishlistItems.id, { onDelete: 'set null' }),
    itemTitle: text('item_title').notNull(),
    fromUserId: uuid('from_user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    toUserId: uuid('to_user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    /** Null after the recipient erased a delivered note. */
    message: text('message'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull(),
    deliveredAt: timestamp('delivered_at', { withTimezone: true }),
  },
  (t) => [
    unique('gift_notes_item_from_unique').on(t.itemId, t.fromUserId),
    index('gift_notes_from_idx').on(t.fromUserId),
    index('gift_notes_to_idx').on(t.toUserId),
    check('gift_notes_message_check', sql`char_length(${t.message}) between 1 and 300`),
  ],
);

/**
 * A received note reported to the maintainer (ADR-0051). It keeps its own copy of the text, because the
 * recipient may erase the note right after reporting it, and it goes away with the author's account.
 */
export const giftNoteReports = pgTable(
  'gift_note_reports',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    authorId: uuid('author_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    reporterId: uuid('reporter_id').references(() => users.id, { onDelete: 'set null' }),
    message: text('message').notNull(),
    reason: reportReasonEnum('reason').notNull(),
    details: text('details'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull(),
    resolvedAt: timestamp('resolved_at', { withTimezone: true }),
  },
  (t) => [
    index('gift_note_reports_open_idx')
      .on(t.createdAt)
      .where(sql`${t.resolvedAt} is null`),
  ],
);
