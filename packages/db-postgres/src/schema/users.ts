import { pgTable, uuid, varchar, text, timestamp, boolean, index } from 'drizzle-orm/pg-core';
import { createInsertSchema, createSelectSchema } from 'drizzle-zod';
import { z } from 'zod';

export const users = pgTable(
  'users',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    email: varchar('email', { length: 255 }).notNull().unique(),
    passwordHash: varchar('password_hash', { length: 255 }).notNull(),
    name: varchar('name', { length: 100 }).notNull(),
    avatarUrl: varchar('avatar_url', { length: 500 }),
    locale: varchar('locale', { length: 10 }).default('de-AT'),
    timezone: varchar('timezone', { length: 50 }).default('Europe/Vienna'),
    isActive: boolean('is_active').default(true).notNull(),
    isAdmin: boolean('is_admin').default(false).notNull(),
    lastLoginAt: timestamp('last_login_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => ({
    emailIdx: index('users_email_idx').on(table.email),
    activeIdx: index('users_active_idx').on(table.isActive),
  })
);

export const insertUserSchema = createInsertSchema(users, {
  email: z.string().email(),
  passwordHash: z.string().min(60),
  name: z.string().min(1).max(100),
  locale: z.string().max(10).optional(),
  timezone: z.string().max(50).optional(),
}).omit({ id: true, createdAt: true, updatedAt: true, lastLoginAt: true });

export const selectUserSchema = createSelectSchema(users);
export const publicUserSchema = selectUserSchema.omit({ passwordHash: true });

export type User = z.infer<typeof selectUserSchema>;
export type NewUser = z.infer<typeof insertUserSchema>;
export type PublicUser = z.infer<typeof publicUserSchema>;