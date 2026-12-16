import { pgTable, uuid, varchar, text, timestamp, boolean, numeric, integer, index, uniqueIndex, pgEnum, jsonb } from 'drizzle-orm/pg-core';
import { createInsertSchema, createSelectSchema } from 'drizzle-zod';
import { z } from 'zod';
import { users } from './users.js';
import { stores } from './stores.js';

export const receiptStatusEnum = pgEnum('receipt_status', ['draft', 'completed', 'cancelled', 'returned']);
export const paymentMethodEnum = pgEnum('payment_method', ['cash', 'card', 'mobile', 'voucher', 'other']);

export const receipts = pgTable(
  'receipts',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    receiptNumber: varchar('receipt_number', { length: 50 }).notNull(),
    storeId: uuid('store_id').references(() => stores.id, { onDelete: 'set null' }),
    status: receiptStatusEnum('status').default('draft').notNull(),
    purchaseDate: timestamp('purchase_date', { withTimezone: true }).notNull(),
    totalAmount: numeric('total_amount', { precision: 10, scale: 2 }).notNull(),
    taxAmount: numeric('tax_amount', { precision: 10, scale: 2 }).default('0'),
    discountAmount: numeric('discount_amount', { precision: 10, scale: 2 }).default('0'),
    paymentMethod: paymentMethodEnum('payment_method').default('cash'),
    currency: varchar('currency', { length: 3 }).default('EUR'),
    exchangeRate: numeric('exchange_rate', { precision: 10, scale: 6 }).default('1'),
    notes: text('notes'),
    ocrText: text('ocr_text'),
    ocrConfidence: numeric('ocr_confidence', { precision: 5, scale: 2 }),
    imageUrls: text('image_urls').array().default([]),
    metadata: jsonb('metadata').default({}),
    createdBy: uuid('created_by')
      .notNull()
      .references(() => users.id, { onDelete: 'restrict' }),
    updatedBy: uuid('updated_by').references(() => users.id, { onDelete: 'set null' }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => ({
    numberIdx: uniqueIndex('receipts_number_idx').on(table.receiptNumber),
    storeIdx: index('receipts_store_idx').on(table.storeId),
    dateIdx: index('receipts_date_idx').on(table.purchaseDate),
    statusIdx: index('receipts_status_idx').on(table.status),
    createdByIdx: index('receipts_created_by_idx').on(table.createdBy),
  })
);

export const insertReceiptSchema = createInsertSchema(receipts, {
  receiptNumber: z.string().min(1).max(50),
  status: z.enum(['draft', 'completed', 'cancelled', 'returned']).default('draft'),
  purchaseDate: z.coerce.date(),
  totalAmount: z.string().regex(/^\d+(\.\d{1,2})?$/),
  taxAmount: z.string().regex(/^\d+(\.\d{1,2})?$/).default('0'),
  discountAmount: z.string().regex(/^\d+(\.\d{1,2})?$/).default('0'),
  paymentMethod: z.enum(['cash', 'card', 'mobile', 'voucher', 'other']).default('cash'),
  currency: z.string().length(3).default('EUR'),
  exchangeRate: z.string().regex(/^\d+(\.\d{1,6})?$/).default('1'),
}).omit({ id: true, createdAt: true, updatedAt: true, createdBy: true, updatedBy: true });

export const selectReceiptSchema = createSelectSchema(receipts);

export type Receipt = z.infer<typeof selectReceiptSchema>;
export type NewReceipt = z.infer<typeof insertReceiptSchema>;
