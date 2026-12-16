import { pgTable, uuid, varchar, text, timestamp, boolean, integer, index, uniqueIndex, pgEnum, numeric, jsonb } from 'drizzle-orm/pg-core';
import { createInsertSchema, createSelectSchema } from 'drizzle-zod';
import { z } from 'zod';
import { users } from './users.js';

export const locationTypeEnum = pgEnum('location_type', ['warehouse', 'shelf', 'bin', 'fridge', 'freezer', 'pantry', 'other']);

export let locations: ReturnType<typeof pgTable>;

locations = pgTable(
  'locations',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    parentId: uuid('parent_id').references(() => locations.id, { onDelete: 'set null' }),
    code: varchar('code', { length: 50 }).notNull().unique(),
    name: varchar('name', { length: 100 }).notNull(),
    description: text('description'),
    type: locationTypeEnum('type').default('shelf').notNull(),
    address: text('address'),
    zone: varchar('zone', { length: 50 }),
    aisle: varchar('aisle', { length: 50 }),
    rack: varchar('rack', { length: 50 }),
    shelf: varchar('shelf', { length: 50 }),
    bin: varchar('bin', { length: 50 }),
    capacity: integer('capacity'),
    maxWeight: numeric('max_weight', { precision: 10, scale: 2 }),
    temperatureMin: numeric('temperature_min', { precision: 5, scale: 2 }),
    temperatureMax: numeric('temperature_max', { precision: 5, scale: 2 }),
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
    codeIdx: uniqueIndex('locations_code_idx').on(table.code),
    parentIdx: index('locations_parent_idx').on(table.parentId),
    typeIdx: index('locations_type_idx').on(table.type),
    activeIdx: index('locations_active_idx').on(table.isActive),
  })
);

export const insertLocationSchema = createInsertSchema(locations, {
  code: z.string().min(1).max(50).regex(/^[A-Z0-9_-]+$/),
  name: z.string().min(1).max(100),
  type: z.enum(['warehouse', 'shelf', 'bin', 'fridge', 'freezer', 'pantry', 'other']).default('shelf'),
  isDefault: z.boolean().default(false),
}).omit({ id: true, createdAt: true, updatedAt: true, createdBy: true, updatedBy: true });

export const selectLocationSchema = createSelectSchema(locations);

export type Location = z.infer<typeof selectLocationSchema>;
export type NewLocation = z.infer<typeof insertLocationSchema>;
