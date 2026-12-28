import { authPlugin } from './src/plugins/auth.js';
import { registerModules } from './src/modules.js';
import { healthRoutes } from './src/routes/health.ts';
import { authRoutes } from './src/routes/auth.ts';
import { getPgPool } from '@homeerp/db-postgres';
import jwt from '@fastify/jwt';
import cookie from '@fastify/cookie';
import fastify from 'fastify';

async function main() {
  console.log('1. Creating fastify app');
  const app = fastify({ logger: { level: 'debug' } });
  console.log('1.5 Fastify created');
  
  // Register cookie plugin
  await app.register(cookie, {
    secret: 'dev-cookie-secret-0123456789abcdef0123456789abcdef',
    parseOptions: {
      httpOnly: true,
      secure: false,
      sameSite: 'lax'
    }
  });
  console.log('1.6 Cookie plugin registered');
  
  // Register JWT plugin
  await app.register(jwt, {
    secret: 'dev-jwt-secret-0123456789abcdef0123456789abcdef',
    sign: { expiresIn: '7d' },
    cookie: { cookieName: 'auth_token', signed: false }
  });
  console.log('1.7 JWT plugin registered');
  
  // Register auth plugin first
  await app.register(authPlugin);
  console.log('2. Auth plugin registered');
  
  // Register health routes
  await app.register(healthRoutes, { prefix: '/v1' });
  console.log('2. Health routes registered');
  
  // Register auth routes
  await app.register(authRoutes, { prefix: '/v1' });
  console.log('3. Auth routes registered');
  
  // Register modules
  console.log('4. About to register modules');
  await import('./src/modules.js').then(m => m.registerModules(app));
  console.log('5. Modules registered');
  
  // Ensure database is initialized before starting server
  console.log('6. Initializing database...');
  await getPgPool();
  console.log('7. Database initialized');
  
  await app.listen({ port: 3000, host: '0.0.0.0' });
  console.log('8. Server running at http://0.0.0.0:3000');
}

main().catch(e => {
  console.error('Error:', e);
  process.exit(1);
});