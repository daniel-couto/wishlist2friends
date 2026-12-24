import { boolean, pgTable, timestamp, uuid } from 'drizzle-orm/pg-core';
import { users } from '../../identity/infrastructure/identity.schema.js';

/** E-mails a person turned on about giving (ADR-0048). No row means everything is off. */
export const giftNotices = pgTable('gift_notices', {
  userId: uuid('user_id')
    .primaryKey()
    .references(() => users.id, { onDelete: 'cascade' }),
  priceDrops: boolean('price_drops').notNull().default(false),
  /** Limits how often we write to the same person. */
  priceDropSentAt: timestamp('price_drop_sent_at', { withTimezone: true }),
});
