import { pgTable, uuid, varchar, text, timestamp, boolean, numeric, integer, index, uniqueIndex, pgEnum, jsonb } from 'drizzle-orm/pg-core';
import { createInsertSchema, createSelectSchema } from 'drizzle-zod';
import { z } from 'zod';
import { users } from './users.js';
import { categories } from './categories.js';
import { units } from './units.js';

export const productStatusEnum = pgEnum('product_status', ['active', 'inactive', 'archived']);

export const products = pgTable(
  'products',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    sku: varchar('sku', { length: 50 }).unique(),
    barcode: varchar('barcode', { length: 100 }).unique(),
    name: varchar('name', { length: 200 }).notNull(),
    description: text('description'),
    categoryId: uuid('category_id').references(() => categories.id, { onDelete: 'set null' }),
    unitId: uuid('unit_id').references(() => units.id, { onDelete: 'set null' }),
    defaultPurchasePrice: numeric('default_purchase_price', { precision: 10, scale: 2 }),
    defaultSalesPrice: numeric('default_sales_price', { precision: 10, scale: 2 }),
    taxRate: numeric('tax_rate', { precision: 5, scale: 2 }).default('20.00'),
    minStockLevel: integer('min_stock_level').default(0),
    maxStockLevel: integer('max_stock_level'),
    status: productStatusEnum('status').default('active').notNull(),
    imageUrl: varchar('image_url', { length: 500 }),
    metadata: jsonb('metadata').default({}),
    createdBy: uuid('created_by')
      .notNull()
      .references(() => users.id, { onDelete: 'restrict' }),
    updatedBy: uuid('updated_by').references(() => users.id, { onDelete: 'set null' }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => ({
    skuIdx: uniqueIndex('products_sku_idx').on(table.sku),
    barcodeIdx: uniqueIndex('products_barcode_idx').on(table.barcode),
    nameIdx: index('products_name_idx').on(table.name),
    categoryIdx: index('products_category_idx').on(table.categoryId),
    statusIdx: index('products_status_idx').on(table.status),
  })
);

export const insertProductSchema = createInsertSchema(products, {
  sku: z.string().max(50).optional(),
  barcode: z.string().max(100).optional(),
  name: z.string().min(1).max(200),
  defaultPurchasePrice: z.string().regex(/^\d+(\.\d{1,2})?$/).optional(),
  defaultSalesPrice: z.string().regex(/^\d+(\.\d{1,2})?$/).optional(),
  taxRate: z.string().regex(/^\d+(\.\d{1,2})?$/).default('20.00'),
  minStockLevel: z.number().int().min(0).default(0),
  maxStockLevel: z.number().int().min(0).optional(),
  status: z.enum(['active', 'inactive', 'archived']).default('active'),
}).omit({ id: true, createdAt: true, updatedAt: true, createdBy: true, updatedBy: true });

export const selectProductSchema = createSelectSchema(products);

export type Product = z.infer<typeof selectProductSchema>;
export type NewProduct = z.infer<typeof insertProductSchema>;
