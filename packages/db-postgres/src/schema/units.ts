import { pgTable, uuid, varchar, text, timestamp, boolean, integer, index, uniqueIndex, numeric } from 'drizzle-orm/pg-core';
import { createInsertSchema, createSelectSchema } from 'drizzle-zod';
import { z } from 'zod';
import { users } from './users.js';

export let units: ReturnType<typeof pgTable>;

units = pgTable(
  'units',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    code: varchar('code', { length: 20 }).notNull().unique(),
    name: varchar('name', { length: 50 }).notNull(),
    symbol: varchar('symbol', { length: 10 }).notNull(),
    description: text('description'),
    baseUnitId: uuid('base_unit_id').references(() => units.id, { onDelete: 'set null' }),
    conversionFactor: numeric('conversion_factor', { precision: 15, scale: 6 }).default('1'),
    isBaseUnit: boolean('is_base_unit').default(false).notNull(),
    isActive: boolean('is_active').default(true).notNull(),
    sortOrder: integer('sort_order').default(0),
    createdBy: uuid('created_by')
      .notNull()
      .references(() => users.id, { onDelete: 'restrict' }),
    updatedBy: uuid('updated_by').references(() => users.id, { onDelete: 'set null' }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => ({
    codeIdx: uniqueIndex('units_code_idx').on(table.code),
    symbolIdx: uniqueIndex('units_symbol_idx').on(table.symbol),
    baseUnitIdx: index('units_base_unit_idx').on(table.baseUnitId),
    activeIdx: index('units_active_idx').on(table.isActive),
  })
);

export const insertUnitSchema = createInsertSchema(units, {
  code: z.string().min(1).max(20).regex(/^[A-Z0-9_]+$/),
  name: z.string().min(1).max(50),
  symbol: z.string().min(1).max(10),
  conversionFactor: z.string().regex(/^\d+(\.\d{1,6})?$/).default('1'),
  isBaseUnit: z.boolean().default(false),
}).omit({ id: true, createdAt: true, updatedAt: true, createdBy: true, updatedBy: true });

export const selectUnitSchema = createSelectSchema(units);

export type Unit = z.infer<typeof selectUnitSchema>;
export type NewUnit = z.infer<typeof insertUnitSchema>;
