import fastify from 'fastify';
import { healthRoutes } from './src/routes/health.ts';

async function main() {
  console.log('1. Creating fastify app');
  const app = fastify({ logger: { level: 'debug' } });
  console.log('1.5 Fastify created');
  
  await app.register(healthRoutes, { prefix: '/v1' });
  console.log('2. Health routes registered');
  
  await app.listen({ port: 3000, host: '0.0.0.0' });
  console.log('3. Server running at http://0.0.0.0:3000');
}

main().catch(e => {
  console.error('Error:', e);
  process.exit(1);
});