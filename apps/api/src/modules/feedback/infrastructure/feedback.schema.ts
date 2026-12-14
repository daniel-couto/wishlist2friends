import { sql } from 'drizzle-orm';
import { boolean, check, index, pgEnum, pgTable, text, timestamp, uuid } from 'drizzle-orm/pg-core';
import { users } from '../../identity/infrastructure/identity.schema.js';

export const feedbackKindEnum = pgEnum('feedback_kind', ['bug', 'idea', 'praise', 'other']);
export const feedbackPlatformEnum = pgEnum('feedback_platform', ['web', 'android']);
export const feedbackStatusEnum = pgEnum('feedback_status', [
  'new',
  'read',
  'planned',
  'done',
  'dismissed',
]);

/**
 * What people tell the maintainer about the app (ADR-0037). No IP, user agent or e-mail copy:
 * the sender is the account (if any), and its e-mail is read at triage time only when they
 * allowed contact. Deleting the account keeps the text without the link (set null).
 */
export const feedback = pgTable(
  'feedback',
  {
    id: uuid('id').primaryKey(),
    userId: uuid('user_id').references(() => users.id, { onDelete: 'set null' }),
    kind: feedbackKindEnum('kind').notNull(),
    message: text('message').notNull(),
    page: text('page'),
    platform: feedbackPlatformEnum('platform').notNull(),
    appVersion: text('app_version'),
    allowContact: boolean('allow_contact').notNull().default(false),
    status: feedbackStatusEnum('status').notNull().default('new'),
    adminNote: text('admin_note'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull(),
  },
  (t) => [
    index('feedback_status_created_idx').on(t.status, t.createdAt),
    index('feedback_user_idx').on(t.userId),
    check('feedback_message_length_check', sql`char_length(${t.message}) between 1 and 2000`),
  ],
);
