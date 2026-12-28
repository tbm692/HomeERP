// FIRST: Shim the module BEFORE anything loads pg-mem
const pgModule = await import('postgres');
const original = pgModule.default;
const shim = Object.assign(original, { default: original });
console.log('Shim created:', typeof shim, typeof shim.default);

// Now replace the module in the cache
const Module = await import('module');
Module._cache[Module._resolveFilename('postgres', { paths: [process.cwd()] })] = { exports: shim };

console.log('Module cache updated');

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
