import { pgTable, uuid, varchar, text, timestamp, boolean, index, uniqueIndex } from 'drizzle-orm/pg-core';
import { createInsertSchema, createSelectSchema } from 'drizzle-zod';
import { z } from 'zod';
import { users } from './users.js';

export const roles = pgTable(
  'roles',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    name: varchar('name', { length: 50 }).notNull().unique(),
    description: text('description'),
    permissions: text('permissions').array().notNull().default([]),
    isSystem: boolean('is_system').default(false).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => ({
    nameIdx: uniqueIndex('roles_name_idx').on(table.name),
  })
);

export const userRoles = pgTable(
  'user_roles',
  {
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    roleId: uuid('role_id')
      .notNull()
      .references(() => roles.id, { onDelete: 'cascade' }),
    assignedAt: timestamp('assigned_at', { withTimezone: true }).defaultNow().notNull(),
    assignedBy: uuid('assigned_by').references(() => users.id, { onDelete: 'set null' }),
  },
  (table) => ({
    pk: { columns: [table.userId, table.roleId] },
    userIdx: index('user_roles_user_idx').on(table.userId),
    roleIdx: index('user_roles_role_idx').on(table.roleId),
  })
);

export const insertRoleSchema = createInsertSchema(roles, {
  name: z.string().min(1).max(50),
  permissions: z.array(z.string()).default([]),
}).omit({ id: true, createdAt: true, updatedAt: true });

export const selectRoleSchema = createSelectSchema(roles);
export const insertUserRoleSchema = createInsertSchema(userRoles).omit({ assignedAt: true });
export const selectUserRoleSchema = createSelectSchema(userRoles);

export type Role = z.infer<typeof selectRoleSchema>;
export type NewRole = z.infer<typeof insertRoleSchema>;
export type UserRole = z.infer<typeof selectUserRoleSchema>;
export type NewUserRole = z.infer<typeof insertUserRoleSchema>;