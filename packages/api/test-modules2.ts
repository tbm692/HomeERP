import { buildApp } from './src/index.ts';

async function main() {
  console.log('1. About to call buildApp');
  const app = await buildApp();
  console.log('2. app built');
  await app.listen({ port: 3000, host: '0.0.0.0' });
  console.log('3. Server running at http://0.0.0.0:3000');
}

main().catch(e => {
  console.error('Error:', e);
  process.exit(1);
});