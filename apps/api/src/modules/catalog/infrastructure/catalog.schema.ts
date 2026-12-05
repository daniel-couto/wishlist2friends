import { pgEnum, pgTable, text, timestamp, uuid } from 'drizzle-orm/pg-core';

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
