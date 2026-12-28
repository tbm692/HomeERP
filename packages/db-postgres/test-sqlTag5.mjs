import { createRequire } from 'module';
const require = createRequire(import.meta.url);

async function main() {
  // Use require to shim
  const pgModule = require('postgres');
  const shim = Object.assign(pgModule, { default: pgModule });
  require.cache[require.resolve('postgres')] = { exports: shim };
  console.log('Shim created via require:', typeof shim, typeof shim.default);

  // NOW import pg-mem
  const { newDb } = await import('pg-mem');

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
}

main();
