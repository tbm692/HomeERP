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

const db = drizzle(pg, { schema: {} });

// Test drizzle query
const result = await db.execute(pg`SELECT 1 as test`);
console.log('Drizzle query result:', result);

await pg.end();
server.close();
console.log('Done');
