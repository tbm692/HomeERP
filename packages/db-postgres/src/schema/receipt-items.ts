import { pgTable, uuid, varchar, text, timestamp, boolean, numeric, integer, index, pgEnum, jsonb } from 'drizzle-orm/pg-core';
import { createInsertSchema, createSelectSchema } from 'drizzle-zod';
import { z } from 'zod';
import { users } from './users.js';
import { receipts } from './receipts.js';
import { products } from './products.js';
import { units } from './units.js';

export const receiptItemStatusEnum = pgEnum('receipt_item_status', ['normal', 'discounted', 'returned', 'free']);

export const receiptItems = pgTable(
  'receipt_items',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    receiptId: uuid('receipt_id')
      .notNull()
      .references(() => receipts.id, { onDelete: 'cascade' }),
    productId: uuid('product_id').references(() => products.id, { onDelete: 'set null' }),
    unitId: uuid('unit_id').references(() => units.id, { onDelete: 'set null' }),
    lineNumber: integer('line_number').notNull(),
    name: varchar('name', { length: 200 }).notNull(),
    description: text('description'),
    quantity: numeric('quantity', { precision: 10, scale: 3 }).notNull(),
    unitPrice: numeric('unit_price', { precision: 10, scale: 2 }).notNull(),
    totalPrice: numeric('total_price', { precision: 10, scale: 2 }).notNull(),
    taxRate: numeric('tax_rate', { precision: 5, scale: 2 }).default('20.00'),
    taxAmount: numeric('tax_amount', { precision: 10, scale: 2 }).default('0'),
    discountAmount: numeric('discount_amount', { precision: 10, scale: 2 }).default('0'),
    discountPercent: numeric('discount_percent', { precision: 5, scale: 2 }).default('0'),
    status: receiptItemStatusEnum('status').default('normal').notNull(),
    metadata: jsonb('metadata').default({}),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => ({
    receiptIdx: index('receipt_items_receipt_idx').on(table.receiptId),
    productIdx: index('receipt_items_product_idx').on(table.productId),
    lineIdx: index('receipt_items_line_idx').on(table.receiptId, table.lineNumber),
  })
);

export const insertReceiptItemSchema = createInsertSchema(receiptItems, {
  lineNumber: z.number().int().positive(),
  name: z.string().min(1).max(200),
  quantity: z.string().regex(/^\d+(\.\d{1,3})?$/),
  unitPrice: z.string().regex(/^\d+(\.\d{1,2})?$/),
  totalPrice: z.string().regex(/^\d+(\.\d{1,2})?$/),
  taxRate: z.string().regex(/^\d+(\.\d{1,2})?$/).default('20.00'),
  taxAmount: z.string().regex(/^\d+(\.\d{1,2})?$/).default('0'),
  discountAmount: z.string().regex(/^\d+(\.\d{1,2})?$/).default('0'),
  discountPercent: z.string().regex(/^\d+(\.\d{1,2})?$/).default('0'),
  status: z.enum(['normal', 'discounted', 'returned', 'free']).default('normal'),
}).omit({ id: true, createdAt: true, updatedAt: true });

export const selectReceiptItemSchema = createSelectSchema(receiptItems);

export type ReceiptItem = z.infer<typeof selectReceiptItemSchema>;
export type NewReceiptItem = z.infer<typeof insertReceiptItemSchema>;
