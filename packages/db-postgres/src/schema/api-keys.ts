import { pgTable, uuid, varchar, text, timestamp, boolean, index, uniqueIndex } from 'drizzle-orm/pg-core';
import { createInsertSchema, createSelectSchema } from 'drizzle-zod';
import { z } from 'zod';
import { users } from './users.js';

export const apiKeys = pgTable(
  'api_keys',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    name: varchar('name', { length: 100 }).notNull(),
    keyHash: varchar('key_hash', { length: 64 }).notNull(),
    keyPrefix: varchar('key_prefix', { length: 8 }).notNull(),
    scopes: text('scopes').array().notNull().default([]),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    createdBy: uuid('created_by')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    lastUsedAt: timestamp('last_used_at', { withTimezone: true }),
    expiresAt: timestamp('expires_at', { withTimezone: true }),
    isActive: boolean('is_active').default(true).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => ({
    userIdx: index('api_keys_user_idx').on(table.userId),
    activeIdx: index('api_keys_active_idx').on(table.isActive),
    prefixIdx: uniqueIndex('api_keys_prefix_idx').on(table.keyPrefix),
  })
);

export const insertApiKeySchema = createInsertSchema(apiKeys, {
  name: z.string().min(1).max(100),
  keyHash: z.string().length(64),
  keyPrefix: z.string().length(8),
  scopes: z.array(z.string()).default([]),
}).omit({ id: true, createdAt: true, updatedAt: true, lastUsedAt: true });

export const selectApiKeySchema = createSelectSchema(apiKeys);
export const publicApiKeySchema = selectApiKeySchema.omit({ keyHash: true });

export type ApiKey = z.infer<typeof selectApiKeySchema>;
export type NewApiKey = z.infer<typeof insertApiKeySchema>;
export type PublicApiKey = z.infer<typeof publicApiKeySchema>;