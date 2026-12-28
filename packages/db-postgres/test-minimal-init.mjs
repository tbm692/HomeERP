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

const db = drizzle(pg, { schema: {} });

console.log('Creating tables...');
await pg.unsafe(`CREATE EXTENSION IF NOT EXISTS "uuid-ossp"`);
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

await pg.unsafe(`CREATE TABLE IF NOT EXISTS roles (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name VARCHAR(50) UNIQUE NOT NULL,
  description TEXT,
  permissions TEXT[] NOT NULL DEFAULT '{}',
  is_system BOOLEAN DEFAULT false NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
)`);
console.log('Roles table created');

await pg.unsafe(`CREATE TABLE IF NOT EXISTS user_roles (
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  role_id UUID NOT NULL REFERENCES roles(id) ON DELETE CASCADE,
  assigned_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  assigned_by UUID REFERENCES users(id) ON DELETE SET NULL,
  PRIMARY KEY (user_id, role_id)
)`);
console.log('User_roles table created');

await pg.unsafe(`CREATE TABLE IF NOT EXISTS api_keys (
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
)`);
console.log('Api_keys table created');

const bcrypt = await import('bcryptjs');
const passwordHash = await bcrypt.default.hash('admin123', 12);
await pg`INSERT INTO users (email, password_hash, name, is_admin, locale, timezone) VALUES ('admin@example.com', ${passwordHash}, 'Administrator', true, 'de-AT', 'Europe/Vienna')`;
console.log('Admin user inserted');

await pg.end();
server.close();
console.log('Done');
