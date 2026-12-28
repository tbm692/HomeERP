import { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { z } from 'zod';
import { db, pgSql as sql } from '@homeerp/db-postgres';

const healthResponseSchema = z.object({
  status: z.literal('ok'),
  timestamp: z.string(),
  uptime: z.number(),
  version: z.string()
});

const readyResponseSchema = z.object({
  status: z.enum(['ready', 'not ready']),
  timestamp: z.string(),
  checks: z.object({
    database: z.object({
      status: z.enum(['up', 'down']),
      latencyMs: z.number().optional()
    })
  })
});

export const healthRoutes: FastifyPluginAsyncZod = async (app) => {
  app.get('/health', {
    schema: {
      response: { 200: healthResponseSchema },
      tags: ['Health'],
      summary: 'Health check',
      description: 'Returns the health status of the API'
    }
  }, async () => {
    return {
      status: 'ok' as const,
      timestamp: new Date().toISOString(),
      uptime: process.uptime(),
      version: '1.0.0'
    };
  });

  app.get('/ready', {
    schema: {
      response: { 200: readyResponseSchema, 503: readyResponseSchema },
      tags: ['Health'],
      summary: 'Readiness check',
      description: 'Returns the readiness status of the API and its dependencies'
    }
  }, async (_, reply) => {
    const start = Date.now();
    let dbStatus: 'up' | 'down' = 'down';
    let latencyMs: number | undefined;

    try {
      await sql`SELECT 1`;
      dbStatus = 'up';
      latencyMs = Date.now() - start;
    } catch {
      dbStatus = 'down';
    }

    const isReady = dbStatus === 'up';
    const status: 'ready' | 'not ready' = isReady ? 'ready' : 'not ready';

    if (!isReady) {
      reply.code(503);
    }

    return {
      status,
      timestamp: new Date().toISOString(),
      checks: {
        database: { status: dbStatus, latencyMs: latencyMs ?? 0 }
      }
    };
  });
};