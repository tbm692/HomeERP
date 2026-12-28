import { newDb } from 'pg-mem';
import postgres from 'postgres';
import { drizzle } from 'drizzle-orm/postgres-js';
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

console.log('Starting bindServer...');
const server = await mem.adapters.bindServer({ port: 0, host: '127.0.0.1' });
console.log('Server:', server.postgresConnectionString);

const pg = postgres(server.postgresConnectionString);
console.log('Connected');

// Create tables
await pg.unsafe(`CREATE EXTENSION IF NOT EXISTS "uuid-ossp"`);
console.log('Extension created');

await pg.unsafe(`CREATE TABLE IF NOT EXISTS users (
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

// Use postgres.js directly for query
const result = await pg`SELECT 1 as test`;
console.log('Postgres.js query result:', result);

// Insert test user
const bcrypt = await import('bcryptjs');
const passwordHash = await bcrypt.default.hash('admin123', 12);
await pg`INSERT INTO users (email, password_hash, name, is_admin, locale, timezone) VALUES (${'admin@example.com'}, ${passwordHash}, ${'Administrator'}, ${true}, ${'de-AT'}, ${'Europe/Vienna'})`;
console.log('Admin user inserted');

// Query user
const user = await pg`SELECT * FROM users WHERE email = ${'admin@example.com'}`;
console.log('User:', user[0]);

await pg.end();
server.close();
console.log('Done');
