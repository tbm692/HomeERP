import { buildApp } from './src/index.ts';
import { registerModules } from './src/modules.ts';

async function main() {
  console.log('1. About to call buildApp');
  const { buildApp: buildAppOrig } = await import('./src/index.ts');
  
  // Create a minimal app without modules
  const fastify = await import('fastify');
  const app = fastify.default({ logger: { level: 'debug' } });
  
  console.log('1. Fastify created');
  
  // Register health routes
  const { healthRoutes } = await import('./src/routes/health.ts');
  await app.register(healthRoutes, { prefix: '/v1' });
  console.log('2. Health routes registered');
  
  // Try to register modules
  console.log('3. About to register modules');
  await registerModules(app);
  console.log('4. Modules registered');
  
  await app.listen({ port: 3000, host: '0.0.0.0' });
  console.log('5. Server running at http://0.0.0.0:3000');
}

main().catch(e => {
  console.error('Error:', e);
  process.exit(1);
});