import { buildApp } from './src/index.ts';

async function main() {
  console.log('buildApp returned');
  const app = await buildApp();
  console.log('app built');
  await app.listen({ port: 3000, host: '0.0.0.0' });
  console.log('Server running at http://0.0.0.0:3000');
}

main().catch(console.error);