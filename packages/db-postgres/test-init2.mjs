import { newDb } from 'pg-mem';
import postgres from 'postgres';

const mem = newDb();
mem.registerExtension('uuid-ossp', () => ({}));

const server = await mem.adapters.bindServer({ port: 0, host: '127.0.0.1' });
console.log('Server:', server.postgresConnectionString);

const pg = postgres(server.postgresConnectionString);

// Test creating tables
await pg.unsafe(`CREATE EXTENSION IF NOT EXISTS "uuid-ossp"`);
console.log('Extension created');

await pg.unsafe(`CREATE TABLE IF NOT EXISTS users (id UUID PRIMARY KEY DEFAULT uuid_generate_v4(), email TEXT UNIQUE NOT NULL, password_hash TEXT NOT NULL, name TEXT NOT NULL, is_admin BOOLEAN DEFAULT false, is_active BOOLEAN DEFAULT true)`);
console.log('Table created');

const result = await pg`SELECT 1 as test`;
console.log('Query result:', result);

await pg.end();
server.close();
console.log('Done');
