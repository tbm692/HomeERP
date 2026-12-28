import { newDb } from 'pg-mem';
import postgres from 'postgres';

const mem = newDb();
mem.registerExtension('uuid-ossp', () => ({}));

// Try createPostgresJsTag
try {
  const sqlTag = mem.adapters.createPostgresJsTag();
  console.log('sqlTag:', typeof sqlTag);
  
  const pg = sqlTag();
  console.log('pg:', typeof pg);
  
  const result = await pg`SELECT 1 as test`;
  console.log('Result:', result);
  
  await pg.end();
} catch (e) {
  console.error('Error with createPostgresJsTag:', e.message);
}

// Try bindServer
try {
  const server = await mem.adapters.bindServer({ port: 0, host: '127.0.0.1' });
  console.log('Server:', server.postgresConnectionString);
  
  const pg2 = postgres(server.postgresConnectionString);
  const result2 = await pg2`SELECT 1 as test`;
  console.log('Result:', result2);
  
  await pg2.end();
  server.close();
} catch (e) {
  console.error('Error with bindServer:', e.message);
}
