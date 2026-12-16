import { pgTable, uuid, varchar, text, timestamp, boolean, numeric, integer, index, uniqueIndex, pgEnum, jsonb } from 'drizzle-orm/pg-core';
import { createInsertSchema, createSelectSchema } from 'drizzle-zod';
import { z } from 'zod';
import { users } from './users.js';
import { products } from './products.js';
import { locations } from './locations.js';
import { receipts } from './receipts.js';
import { receiptItems } from './receipt-items.js';

export const movementTypeEnum = pgEnum('movement_type', [
  'receipt',
  'issue',
  'transfer',
  'adjustment',
  'return',
  'writeoff',
  'count',
  'production',
  'consumption'
]);

export const movementReasonEnum = pgEnum('movement_reason', [
  'purchase',
  'sale',
  'transfer_in',
  'transfer_out',
  'inventory_adjustment',
  'damaged',
  'expired',
  'theft',
  'production_input',
  'production_output',
  'return_to_supplier',
  'customer_return',
  'initial_stock',
  'correction',
  'other'
]);

export const stockMovements = pgTable(
  'stock_movements',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    movementNumber: varchar('movement_number', { length: 50 }).notNull(),
    type: movementTypeEnum('type').notNull(),
    reason: movementReasonEnum('reason').notNull(),
    productId: uuid('product_id')
      .notNull()
      .references(() => products.id, { onDelete: 'cascade' }),
    fromLocationId: uuid('from_location_id').references(() => locations.id, { onDelete: 'set null' }),
    toLocationId: uuid('to_location_id').references(() => locations.id, { onDelete: 'set null' }),
    unitId: uuid('unit_id'),
    quantity: numeric('quantity', { precision: 15, scale: 3 }).notNull(),
    unitCost: numeric('unit_cost', { precision: 10, scale: 2 }),
    totalCost: numeric('total_cost', { precision: 12, scale: 2 }),
    batchNumber: varchar('batch_number', { length: 100 }),
    serialNumber: varchar('serial_number', { length: 100 }),
    expiryDate: timestamp('expiry_date', { withTimezone: true }),
    referenceType: varchar('reference_type', { length: 50 }),
    referenceId: uuid('reference_id'),
    receiptId: uuid('receipt_id').references(() => receipts.id, { onDelete: 'set null' }),
    receiptItemId: uuid('receipt_item_id').references(() => receiptItems.id, { onDelete: 'set null' }),
    notes: text('notes'),
    metadata: jsonb('metadata').default({}),
    createdBy: uuid('created_by')
      .notNull()
      .references(() => users.id, { onDelete: 'restrict' }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => ({
    numberIdx: uniqueIndex('stock_movements_number_idx').on(table.movementNumber),
    productIdx: index('stock_movements_product_idx').on(table.productId),
    fromLocationIdx: index('stock_movements_from_location_idx').on(table.fromLocationId),
    toLocationIdx: index('stock_movements_to_location_idx').on(table.toLocationId),
    typeIdx: index('stock_movements_type_idx').on(table.type),
    reasonIdx: index('stock_movements_reason_idx').on(table.reason),
    createdAtIdx: index('stock_movements_created_at_idx').on(table.createdAt),
    referenceIdx: index('stock_movements_reference_idx').on(table.referenceType, table.referenceId),
    receiptIdx: index('stock_movements_receipt_idx').on(table.receiptId),
  })
);

export const insertStockMovementSchema = createInsertSchema(stockMovements, {
  movementNumber: z.string().min(1).max(50),
  type: z.enum([
    'receipt', 'issue', 'transfer', 'adjustment', 'return',
    'writeoff', 'count', 'production', 'consumption'
  ]),
  reason: z.enum([
    'purchase', 'sale', 'transfer_in', 'transfer_out', 'inventory_adjustment',
    'damaged', 'expired', 'theft', 'production_input', 'production_output',
    'return_to_supplier', 'customer_return', 'initial_stock', 'correction', 'other'
  ]),
  quantity: z.string().regex(/^\d+(\.\d{1,3})?$/),
  unitCost: z.string().regex(/^\d+(\.\d{1,2})?$/).optional(),
  totalCost: z.string().regex(/^\d+(\.\d{1,2})?$/).optional(),
}).omit({ id: true, createdAt: true, createdBy: true });

export const selectStockMovementSchema = createSelectSchema(stockMovements);

export type StockMovement = z.infer<typeof selectStockMovementSchema>;
export type NewStockMovement = z.infer<typeof insertStockMovementSchema>;
