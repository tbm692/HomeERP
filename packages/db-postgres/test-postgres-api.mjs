import postgres from 'postgres';

console.log('postgres:', typeof postgres);
console.log('postgres.default:', typeof postgres.default);

// Test how postgres works
const pg = postgres('postgresql://invalid', { max: 1 });
console.log('pg instance:', typeof pg);
try {
  await pg`SELECT 1`;
} catch (e) {
  console.log('Expected error:', e.message);
}
await pg.end();
