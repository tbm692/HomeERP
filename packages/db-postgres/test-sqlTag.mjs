import { newDb } from 'pg-mem';
import postgres from 'postgres';

// Shim the postgres module BEFORE pg-mem loads it
const pgModule = await import('postgres');
const shim = pgModule.default;
shim.default = pgModule.default;
console.log('Postgres module:', typeof pgModule.default, typeof shim.default);

// Now test
const mem = newDb();
mem.registerExtension('uuid-ossp', () => ({}));

try {
  const sqlTag = mem.adapters.createPostgresJsTag();
  console.log('sqlTag:', typeof sqlTag);
  
  const pg = sqlTag();
  console.log('pg:', typeof pg);
  
  const result = await pg`SELECT 1 as test`;
  console.log('Result:', result);
  
  await pg.end();
} catch (e) {
  console.error('Error:', e.message);
}
