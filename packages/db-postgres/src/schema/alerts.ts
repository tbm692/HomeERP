import { pgTable, uuid, varchar, text, timestamp, boolean, integer, index, pgEnum, numeric, jsonb } from 'drizzle-orm/pg-core';
import { createInsertSchema, createSelectSchema } from 'drizzle-zod';
import { z } from 'zod';
import { users } from './users.js';
import { products } from './products.js';
import { locations } from './locations.js';

export const alertTypeEnum = pgEnum('alert_type', [
  'low_stock',
  'out_of_stock',
  'overstock',
  'expiry_warning',
  'expired',
  'temperature',
  'custom'
]);

export const alertSeverityEnum = pgEnum('alert_severity', ['info', 'warning', 'critical']);

export const alertStatusEnum = pgEnum('alert_status', ['active', 'acknowledged', 'resolved', 'dismissed']);

export const alerts = pgTable(
  'alerts',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    type: alertTypeEnum('type').notNull(),
    severity: alertSeverityEnum('severity').notNull(),
    status: alertStatusEnum('status').default('active').notNull(),
    productId: uuid('product_id').references(() => products.id, { onDelete: 'cascade' }),
    locationId: uuid('location_id').references(() => locations.id, { onDelete: 'cascade' }),
    title: varchar('title', { length: 200 }).notNull(),
    message: text('message').notNull(),
    currentValue: numeric('current_value', { precision: 15, scale: 3 }),
    thresholdValue: numeric('threshold_value', { precision: 15, scale: 3 }),
    metadata: jsonb('metadata').default({}),
    acknowledgedBy: uuid('acknowledged_by').references(() => users.id, { onDelete: 'set null' }),
    acknowledgedAt: timestamp('acknowledged_at', { withTimezone: true }),
    resolvedBy: uuid('resolved_by').references(() => users.id, { onDelete: 'set null' }),
    resolvedAt: timestamp('resolved_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => ({
    productIdx: index('alerts_product_idx').on(table.productId),
    locationIdx: index('alerts_location_idx').on(table.locationId),
    typeIdx: index('alerts_type_idx').on(table.type),
    statusIdx: index('alerts_status_idx').on(table.status),
    severityIdx: index('alerts_severity_idx').on(table.severity),
    createdAtIdx: index('alerts_created_at_idx').on(table.createdAt),
  })
);

export const insertAlertSchema = createInsertSchema(alerts, {
  type: z.enum([
    'low_stock', 'out_of_stock', 'overstock', 'expiry_warning',
    'expired', 'temperature', 'custom'
  ]),
  severity: z.enum(['info', 'warning', 'critical']),
  status: z.enum(['active', 'acknowledged', 'resolved', 'dismissed']).default('active'),
  title: z.string().min(1).max(200),
  message: z.string().min(1),
}).omit({ id: true, createdAt: true, updatedAt: true, acknowledgedAt: true, resolvedAt: true });

export const selectAlertSchema = createSelectSchema(alerts);

export type Alert = z.infer<typeof selectAlertSchema>;
export type NewAlert = z.infer<typeof insertAlertSchema>;
