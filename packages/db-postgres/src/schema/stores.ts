import { pgTable, uuid, varchar, text, timestamp, boolean, numeric, integer, index, uniqueIndex, jsonb } from 'drizzle-orm/pg-core';
import { createInsertSchema, createSelectSchema } from 'drizzle-zod';
import { z } from 'zod';
import { users } from './users.js';

export const stores = pgTable(
  'stores',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    name: varchar('name', { length: 100 }).notNull(),
    slug: varchar('slug', { length: 120 }).notNull().unique(),
    description: text('description'),
    address: text('address'),
    city: varchar('city', { length: 100 }),
    postalCode: varchar('postal_code', { length: 20 }),
    country: varchar('country', { length: 2 }).default('AT'),
    phone: varchar('phone', { length: 30 }),
    email: varchar('email', { length: 255 }),
    website: varchar('website', { length: 500 }),
    logoUrl: varchar('logo_url', { length: 500 }),
    loyaltyProgram: varchar('loyalty_program', { length: 100 }),
    isActive: boolean('is_active').default(true).notNull(),
    isDefault: boolean('is_default').default(false).notNull(),
    metadata: jsonb('metadata').default({}),
    createdBy: uuid('created_by')
      .notNull()
      .references(() => users.id, { onDelete: 'restrict' }),
    updatedBy: uuid('updated_by').references(() => users.id, { onDelete: 'set null' }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => ({
    slugIdx: uniqueIndex('stores_slug_idx').on(table.slug),
    nameIdx: index('stores_name_idx').on(table.name),
    activeIdx: index('stores_active_idx').on(table.isActive),
  })
);

export const insertStoreSchema = createInsertSchema(stores, {
  name: z.string().min(1).max(100),
  slug: z.string().min(1).max(120).regex(/^[a-z0-9-]+$/),
  country: z.string().length(2).default('AT'),
  isDefault: z.boolean().default(false),
}).omit({ id: true, createdAt: true, updatedAt: true, createdBy: true, updatedBy: true });

export const selectStoreSchema = createSelectSchema(stores);

export type Store = z.infer<typeof selectStoreSchema>;
export type NewStore = z.infer<typeof insertStoreSchema>;
