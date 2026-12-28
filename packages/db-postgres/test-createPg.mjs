import { newDb } from 'pg-mem';
import { Pool } from 'pg';
import { randomUUID } from 'crypto';

const mem = newDb();
mem.registerExtension('uuid-ossp', () => ({}));

const { DataType } = await import('pg-mem');
mem.public.registerFunction({
  name: 'uuid_generate_v4',
  args: [],
  returns: DataType.uuid,
  implementation: () => randomUUID(),
  impure: true,
});

const { Pool: MemPool } = mem.adapters.createPg();
const pool = new MemPool();

// Test query
const result = await pool.query('SELECT 1 as test');
console.log('Query result:', result.rows);

// Create table
await pool.query(`CREATE EXTENSION IF NOT EXISTS "uuid-ossp"`);
console.log('Extension created');

await pool.query(`CREATE TABLE IF NOT EXISTS users (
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
)`);
console.log('Users table created');

// Insert
const bcrypt = await import('bcryptjs');
const passwordHash = await bcrypt.default.hash('admin123', 12);
await pool.query("INSERT INTO users (email, password_hash, name, is_admin, locale, timezone) VALUES ($1, $2, $3, $4, $5, $6)", 
  ['admin@example.com', passwordHash, 'Administrator', true, 'de-AT', 'Europe/Vienna']);
console.log('Admin user inserted');

// Query
const user = await pool.query("SELECT * FROM users WHERE email = $1", ['admin@example.com']);
console.log('User:', user.rows[0]);

await pool.end();
console.log('Done');
