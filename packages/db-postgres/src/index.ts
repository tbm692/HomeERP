import postgres from 'postgres';
import { drizzle } from 'drizzle-orm/postgres-js';
import { Pool } from 'pg';
import * as schema from './schema/index.js';
import { eq, and, sql as drizzleSql, inArray, isNotNull, isNull, like, ilike, or, asc, desc, count, gte, lte, gt, lt, ne } from 'drizzle-orm';
import { randomUUID } from 'crypto';

const databaseUrl = process.env.DATABASE_URL;
const isDev = process.env.NODE_ENV === 'development';

let pg: ReturnType<typeof postgres>;
let db: ReturnType<typeof drizzle>;
let pgPool: Pool;

async function initializeDatabase() {
  console.log('[db] initializeDatabase called, databaseUrl:', databaseUrl ? 'set' : 'not set', 'isDev:', isDev);
  if (databaseUrl) {
    pg = postgres(databaseUrl, {
      max: 10,
      idle_timeout: 20,
      connect_timeout: 10,
      prepare: false,
    });
    db = drizzle(pg, { schema });
    
    // Also create a pg Pool for raw queries
    pgPool = new Pool({ connectionString: databaseUrl, max: 10 });
  } else if (isDev) {
    // Development mode without DATABASE_URL - use in-memory PostgreSQL (pg-mem)
    console.log('[db] Starting dev mode initialization...');
    // Use createPg adapter which gives us a compatible pg Pool
    const { newDb } = await import('pg-mem');
    const mem = newDb();
    console.log('[db] pg-mem created');

    mem.registerExtension('uuid-ossp', () => ({}));
    console.log('[db] uuid-ossp registered');

    // Register uuid_generate_v4 function
    const { DataType } = await import('pg-mem');
    mem.public.registerFunction({
      name: 'uuid_generate_v4',
      args: [],
      returns: DataType.uuid,
      implementation: () => randomUUID(),
      impure: true,
    });
    console.log('[db] uuid_generate_v4 registered');

    // Create pg-mem Pool adapter
    const { Pool: MemPool } = mem.adapters.createPg();
    pgPool = new MemPool();
    console.log('[db] Created pg-mem Pool adapter');
    
    // For drizzle, use postgres.js with bindServer (works for schema operations)
    console.log('[db] Starting bindServer...');
    const server = await mem.adapters.bindServer({ port: 0, host: '127.0.0.1' });
    console.log('[db] bindServer started:', server.postgresConnectionString);
    const connectionString = server.postgresConnectionString;
    
    pg = postgres(connectionString, {
      max: 10,
      idle_timeout: 20,
      connect_timeout: 10,
      prepare: false,
    });
    db = drizzle(pg, { schema });
    console.log('[db] Created postgres.js and drizzle');

    // Run migrations to set up tables
    console.log('[db] Running migrations...');
    await runDevMigrations(pg, db);
    console.log('[db] Migrations completed');
    
    // Store server reference for cleanup
    (global as any).__pgMemServer = server;
    console.log('[db] Initialization complete');
  } else {
    throw new Error('DATABASE_URL environment variable is required');
  }
}

// Initialize database immediately
const initPromise = initializeDatabase();

// Export getters that wait for initialization
export const getPg = async () => {
  await initPromise;
  return pg;
};

export const getDb = async () => {
  await initPromise;
  return db;
};

export const getPgPool = async () => {
  await initPromise;
  return pgPool;
};

// For backward compatibility
export const pgPromise = initPromise.then(() => pg);
export const dbPromise = initPromise.then(() => db);
export const pgPoolPromise = initPromise.then(() => pgPool);

// Also export the actual instances
export { pg, db, pgPool };
export type Database = typeof db;
export { schema, eq, and, drizzleSql as sql, pg as pgSql, inArray, isNotNull, isNull, like, ilike, or, asc, desc, count, gte, lte, gt, lt, ne };

export async function closeDatabase() {
  await initPromise;
  await pg?.end();
  await pgPool?.end();
  const server = (global as any).__pgMemServer;
  if (server) {
    server.close();
  }
}

async function runDevMigrations(pgClient: ReturnType<typeof postgres>, dbClient: ReturnType<typeof drizzle>) {
  // Create only essential tables for login - other tables created lazily
  const createTables = [
    `CREATE EXTENSION IF NOT EXISTS "uuid-ossp"`,
    `CREATE TABLE IF NOT EXISTS users (
      id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
      email VARCHAR(255) UNIQUE NOT NULL,
      password_hash VARCHAR(255) NOT NULL,
      name VARCHAR(100) NOT NULL,
      avatar_url VARCHAR(500),
      locale VARCHAR(10) DEFAULT 'de-AT',
      timezone VARCHAR(50) DEFAULT 'Europe/Vienna',
      is_active BOOLEAN DEFAULT true NOT NULL,
      is_admin BOOLEAN DEFAULT false NOT NULL,
      last_login_at TIMESTAMPTZ,
      created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
      updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
    )`,
    `CREATE TABLE IF NOT EXISTS roles (
      id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
      name VARCHAR(50) UNIQUE NOT NULL,
      description TEXT,
      permissions TEXT[] NOT NULL DEFAULT '{}',
      is_system BOOLEAN DEFAULT false NOT NULL,
      created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
      updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
    )`,
    `CREATE TABLE IF NOT EXISTS user_roles (
      user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      role_id UUID NOT NULL REFERENCES roles(id) ON DELETE CASCADE,
      assigned_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
      assigned_by UUID REFERENCES users(id) ON DELETE SET NULL,
      PRIMARY KEY (user_id, role_id)
    )`,
    `CREATE TABLE IF NOT EXISTS api_keys (
      id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
      name VARCHAR(100) NOT NULL,
      key_hash VARCHAR(64) UNIQUE NOT NULL,
      key_prefix VARCHAR(20) NOT NULL,
      scopes TEXT[] NOT NULL DEFAULT '{}',
      user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      created_by UUID REFERENCES users(id) ON DELETE SET NULL,
      last_used_at TIMESTAMPTZ,
      expires_at TIMESTAMPTZ,
      is_active BOOLEAN DEFAULT true,
      created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
      updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
    )`,
  ];

  for (let i = 0; i < createTables.length; i++) {
    const sql = createTables[i];
    console.log(`[db] Creating table ${i + 1}/${createTables.length}...`);
    try {
      await pgClient.unsafe(sql);
      console.log(`[db] Table ${i + 1} created`);
    } catch (e: unknown) {
      console.log(`[db] Table ${i + 1} error (may already exist):`, e instanceof Error ? e.message : String(e));
    }
  }

  // Seed admin user using pgPool (pg-mem Pool adapter) to avoid drizzle/bindServer issues
  const bcrypt = (await import('bcryptjs')).default;
  const adminEmail = 'admin@example.com';
  const existingAdmin = await pgPool.query('SELECT 1 FROM users WHERE email = $1 LIMIT 1', [adminEmail]);

  if (existingAdmin.rows.length === 0) {
    const passwordHash = await bcrypt.hash('admin123', 12);
    await pgPool.query(
      'INSERT INTO users (email, password_hash, name, is_admin, locale, timezone, is_active, created_at, updated_at) VALUES ($1, $2, $3, $4, $5, $6, $7, NOW(), NOW())',
      [adminEmail, passwordHash, 'Administrator', true, 'de-AT', 'Europe/Vienna', true]
    );
    console.log('[dev] Created admin user: admin@example.com / admin123');
  }
}