import { authPlugin } from './src/plugins/auth.js';
import { registerModules } from './src/modules.js';
import fastify from 'fastify';
import { healthRoutes } from './src/routes/health.ts';

async function main() {
  console.log('1. Creating fastify app');
  const app = fastify({ logger: { level: 'debug' } });
  console.log('1.5 Fastify created');
  
  // Register auth plugin first
  await app.register(authPlugin);
  console.log('2. Auth plugin registered');
  
  // Register health routes
  await app.register(healthRoutes, { prefix: '/v1' });
  console.log('3. Health routes registered');
  
  // Register modules
  console.log('4. About to register modules');
  await import('./src/modules.js').then(m => m.registerModules(app));
  console.log('5. Modules registered');
  
  await app.listen({ port: 3000, host: '0.0.0.0' });
  console.log('6. Server running at http://0.0.0.0:3000');
}

main().catch(e => {
  console.error('Error:', e);
  process.exit(1);
});