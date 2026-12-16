import { pgTable, uuid, varchar, text, timestamp, boolean, numeric, integer, index, uniqueIndex, pgEnum } from 'drizzle-orm/pg-core';
import { createInsertSchema, createSelectSchema } from 'drizzle-zod';
import { z } from 'zod';
import { users } from './users';
import { products } from './products';
import { locations } from './locations';
import { units } from './units';

export const stockStatusEnum = pgEnum('stock_status', ['available', 'reserved', 'damaged', 'expired', 'quarantine']);

export const stock = pgTable(
  'stock',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    productId: uuid('product_id')
      .notNull()
      .references(() => products.id, { onDelete: 'cascade' }),
    locationId: uuid('location_id')
      .notNull()
      .references(() => locations.id, { onDelete: 'cascade' }),
    unitId: uuid('unit_id').references(() => units.id, { onDelete: 'set null' }),
    batchNumber: varchar('batch_number', { length: 100 }),
    serialNumber: varchar('serial_number', { length: 100 }),
    quantity: numeric('quantity', { precision: 15, scale: 3 }).notNull().default('0'),
    reservedQuantity: numeric('reserved_quantity', { precision: 15, scale: 3 }).default('0'),
    availableQuantity: numeric('available_quantity', { precision: 15, scale: 3 }).generatedAlwaysAs(
      () => `(${stock.quantity} - ${stock.reservedQuantity})`,
      { dataType: numeric('available_quantity', { precision: 15, scale: 3 }) }
    ),
    status: stockStatusEnum('status').default('available').notNull(),
    expiryDate: timestamp('expiry_date', { withTimezone: true }),
    manufactureDate: timestamp('manufacture_date', { withTimezone: true }),
    purchasePrice: numeric('purchase_price', { precision: 10, scale: 2 }),
    notes: text('notes'),
    metadata: jsonb('metadata').default({}),
    lastCountedAt: timestamp('last_counted_at', { withTimezone: true }),
    countedBy: uuid('counted_by').references(() => users.id, { onDelete: 'set null' }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => ({
    productLocationIdx: uniqueIndex('stock_product_location_idx').on(table.productId, table.locationId, table.batchNumber),
    productIdx: index('stock_product_idx').on(table.productId),
    locationIdx: index('stock_location_idx').on(table.locationId),
    batchIdx: index('stock_batch_idx').on(table.batchNumber),
    expiryIdx: index('stock_expiry_idx').on(table.expiryDate),
    statusIdx: index('stock_status_idx').on(table.status),
  })
);

export const insertStockSchema = createInsertSchema(stock, {
  quantity: z.string().regex(/^\d+(\.\d{1,3})?$/).default('0'),
  reservedQuantity: z.string().regex(/^\d+(\.\d{1,3})?$/).default('0'),
  status: z.enum(['available', 'reserved', 'damaged', 'expired', 'quarantine']).default('available'),
  purchasePrice: z.string().regex(/^\d+(\.\d{1,2})?$/).optional(),
}).omit({ id: true, createdAt: true, updatedAt: true, availableQuantity: true });

export const selectStockSchema = createSelectSchema(stock);

export type Stock = z.infer<typeof selectStockSchema>;
export type NewStock = z.infer<typeof insertStockSchema>;