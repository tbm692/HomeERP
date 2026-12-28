// Global Fastify type extensions
import { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify';

declare module 'fastify' {
  interface FastifyInstance {
    requireScope: (scope: string) => (request: FastifyRequest, reply: FastifyReply) => Promise<void>;
    requireAdmin: () => (request: FastifyRequest, reply: FastifyReply) => Promise<void>;
  }

  interface FastifyRequest {
    authUser?: {
      id: string;
      email: string;
      name: string;
      isAdmin: boolean;
      locale: string | null;
      timezone: string | null;
      scopes: string[];
    };
    authApiKey?: {
      id: string;
      name: string;
      scopes: string[];
      userId: string;
    };
    auditContext?: {
      requestId: string;
      startTime: number;
    };
  }
}

import fastify from 'fastify';
import { TypeBoxTypeProvider } from '@fastify/type-provider-typebox';
import { serializerCompiler, validatorCompiler, jsonSchemaTransform } from 'fastify-type-provider-zod';
import cors from '@fastify/cors';
import helmet from '@fastify/helmet';
import rateLimit from '@fastify/rate-limit';
import cookie from '@fastify/cookie';
import jwt from '@fastify/jwt';
import swagger from '@fastify/swagger';
import swaggerUI from '@fastify/swagger-ui';
import sensible from '@fastify/sensible';
import { env } from './config/env';
import { registerModules } from './modules';
import authPlugin from './plugins/auth';
import auditPlugin from './plugins/audit';
import { errorHandler } from './plugins/error-handler';
import { healthRoutes } from './routes/health';
import { authRoutes } from './routes/auth';
import { scannerRoutes } from './routes/scanner';
import { getDb } from '@homeerp/db-postgres';

// Module registration: import the module objects and register them directly.
// (Modules' own side-effect `registerModule()` calls resolve @homeerp/api to
// dist/, which is a circular import with this file — so we register explicitly.)
import { registerModule } from './modules';
import { adminModule } from '@homeerp/modules-admin';
import { catalogModule } from '@homeerp/modules-catalog';
import { stockModule } from '@homeerp/modules-stock';
import { receiptsModule } from '@homeerp/modules-receipts';
import { alertsModule } from '@homeerp/modules-alerts';

registerModule(adminModule);
registerModule(catalogModule);
registerModule(stockModule);
registerModule(receiptsModule);
registerModule(alertsModule);

async function buildApp() {
  // Ensure database is initialized before registering routes
  await getDb();
  
  const app = fastify({
    logger: { level: env.LOG_LEVEL },
    ajv: {
      customOptions: { strict: false }
    }
  }).withTypeProvider<TypeBoxTypeProvider>();

  app.setValidatorCompiler(validatorCompiler);
  app.setSerializerCompiler(serializerCompiler);

  await app.register(sensible);
  await app.register(helmet, {
    contentSecurityPolicy: false
  });
  await app.register(cors, {
    origin: env.CORS_ORIGIN.split(','),
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS']
  });
  await app.register(rateLimit, {
    max: env.RATE_LIMIT_MAX,
    timeWindow: env.RATE_LIMIT_WINDOW,
    allowList: ['127.0.0.1', '::1']
  });
  await app.register(cookie, {
    secret: env.COOKIE_SECRET,
    parseOptions: {
      httpOnly: true,
      secure: env.NODE_ENV === 'production',
      sameSite: 'lax'
    }
  });
  await app.register(jwt, {
    secret: env.JWT_SECRET,
    sign: { expiresIn: env.JWT_EXPIRES_IN },
    cookie: { cookieName: 'auth_token', signed: false }
  });

  await app.register(swagger, {
    openapi: {
      info: {
        title: 'HomeERP API',
        description: 'Personal Home-ERP API for Tobias Brandstetter',
        version: '1.0.0'
      },
      servers: [{ url: env.API_BASE_URL, description: 'Current server' }],
      components: {
        securitySchemes: {
          cookieAuth: { type: 'apiKey', in: 'cookie', name: 'auth_token' },
          apiKeyAuth: { type: 'apiKey', in: 'header', name: 'X-API-Key' }
        }
      },
      security: [{ cookieAuth: [], apiKeyAuth: [] }]
    },
    transform: jsonSchemaTransform
  });
  await app.register(swaggerUI, {
    routePrefix: '/docs',
    uiConfig: { docExpansion: 'list', deepLinking: true }
  });

  await app.register(authPlugin);
  await app.register(auditPlugin);

  await app.register(healthRoutes, { prefix: '/v1' });
  await app.register(authRoutes, { prefix: '/v1' });
  await app.register(scannerRoutes, { prefix: '/v1' });
  await registerModules(app);

  app.setErrorHandler(errorHandler);

  return app;
}

async function start() {
  const app = await buildApp();
  
  try {
    await app.listen({ port: env.PORT, host: env.HOST });
    console.log(`🚀 Server running at http://${env.HOST}:${env.PORT}`);
    console.log(`📚 API docs at http://${env.HOST}:${env.PORT}/docs`);
  } catch (err) {
    app.log.error(err);
    process.exit(1);
  }
}

if (require.main === module) {
  start();
}

export { buildApp };
export { Module, ModuleContext, registerModule, registerModules } from './modules';
export { default as authPlugin } from './plugins/auth';
export { default as auditPlugin } from './plugins/audit';
export { errorHandler } from './plugins/error-handler';