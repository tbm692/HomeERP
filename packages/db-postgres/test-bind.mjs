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

const result = await pg`SELECT 1 as test`;
console.log('Query result:', result);

await pg.end();
server.close();
console.log('Done');
