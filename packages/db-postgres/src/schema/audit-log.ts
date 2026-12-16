import { pgTable, uuid, varchar, text, timestamp, boolean, integer, index, jsonb } from 'drizzle-orm/pg-core';
import { createInsertSchema, createSelectSchema } from 'drizzle-zod';
import { z } from 'zod';
import { users } from './users.js';

export const auditLog = pgTable(
  'audit_log',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: uuid('user_id').references(() => users.id, { onDelete: 'set null' }),
    apiKeyId: uuid('api_key_id'),
    action: varchar('action', { length: 100 }).notNull(),
    resource: varchar('resource', { length: 100 }).notNull(),
    resourceId: varchar('resource_id', { length: 100 }),
    method: varchar('method', { length: 10 }),
    path: varchar('path', { length: 500 }),
    ipAddress: varchar('ip_address', { length: 45 }),
    userAgent: text('user_agent'),
    requestId: varchar('request_id', { length: 100 }),
    before: jsonb('before'),
    after: jsonb('after'),
    metadata: jsonb('metadata'),
    success: boolean('success').default(true).notNull(),
    errorMessage: text('error_message'),
    durationMs: integer('duration_ms'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => ({
    userIdx: index('audit_log_user_idx').on(table.userId),
    resourceIdx: index('audit_log_resource_idx').on(table.resource, table.resourceId),
    actionIdx: index('audit_log_action_idx').on(table.action),
    createdAtIdx: index('audit_log_created_at_idx').on(table.createdAt),
    requestIdx: index('audit_log_request_idx').on(table.requestId),
  })
);

export const insertAuditLogSchema = createInsertSchema(auditLog, {
  action: z.string().min(1).max(100),
  resource: z.string().min(1).max(100),
  method: z.string().max(10).optional(),
  path: z.string().max(500).optional(),
  ipAddress: z.string().max(45).optional(),
  userAgent: z.string().optional(),
  requestId: z.string().max(100).optional(),
  before: z.record(z.unknown()).optional(),
  after: z.record(z.unknown()).optional(),
  metadata: z.record(z.unknown()).optional(),
}).omit({ id: true, createdAt: true });

export const selectAuditLogSchema = createSelectSchema(auditLog);

export type AuditLog = z.infer<typeof selectAuditLogSchema>;
export type NewAuditLog = z.infer<typeof insertAuditLogSchema>;
