import postgres from 'postgres';
import { drizzle } from 'drizzle-orm/postgres-js';
import * as schema from './schema/index.js';
import { eq, and, sql as drizzleSql, inArray, isNotNull, isNull, like, ilike, or, asc, desc, count, gte, lte, gt, lt, ne } from 'drizzle-orm';

const databaseUrl = process.env.DATABASE_URL;

if (!databaseUrl) {
  throw new Error('DATABASE_URL environment variable is required');
}

export const pg = postgres(databaseUrl, {
  max: 10,
  idle_timeout: 20,
  connect_timeout: 10,
  prepare: false,
});

export const db = drizzle(pg, { schema });

export type Database = typeof db;
export { schema, eq, and, drizzleSql as sql, inArray, isNotNull, isNull, like, ilike, or, asc, desc, count, gte, lte, gt, lt, ne };

export async function closeDatabase() {
  await pg.end();
}
