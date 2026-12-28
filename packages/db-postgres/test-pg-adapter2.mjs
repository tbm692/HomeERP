import { newDb } from 'pg-mem';
import { randomUUID } from 'crypto';
import { Pool } from 'pg';
import { drizzle } from 'drizzle-orm/node-postgres';

const mem = newDb();
mem.registerExtension('uuid-ossp', () => ({}));

// Register uuid_generate_v4 function
mem.public.registerFunction({
  name: 'uuid_generate_v4',
  args: [],
  returns: 'uuid',
  implementation: () => randomUUID(),
  impure: true,
});

const { Pool: MemPool } = mem.adapters.createPg();
const pool = new MemPool();

const db = drizzle(pool);

// Test creating tables
await pool.query(`CREATE EXTENSION IF NOT EXISTS "uuid-ossp"`);
console.log('Extension created');

await pool.query(`CREATE TABLE IF NOT EXISTS users (id UUID PRIMARY KEY DEFAULT uuid_generate_v4(), email TEXT UNIQUE NOT NULL, password_hash TEXT NOT NULL, name TEXT NOT NULL, is_admin BOOLEAN DEFAULT false, is_active BOOLEAN DEFAULT true)`);
console.log('Table created');

const result = await pool.query('SELECT 1 as test');
console.log('Query result:', result.rows);

// Test insert
const insertResult = await pool.query("INSERT INTO users (email, password_hash, name) VALUES ('test@example.com', 'hash', 'Test User') RETURNING *");
console.log('Insert result:', insertResult.rows);

await pool.end();
console.log('Done');
