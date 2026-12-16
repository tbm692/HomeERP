import { FastifyPluginAsync, FastifyRequest } from 'fastify';
import fp from 'fastify-plugin';
import { db, schema } from '@homeerp/db-postgres';
import { randomUUID } from 'crypto';

declare module 'fastify' {
  interface FastifyRequest {
    auditContext?: {
      requestId: string;
      startTime: number;
    };
  }
}

function getRequestId(request: any): string {
  const id = request.id;
  if (typeof id === 'string') return id;
  if (Buffer.isBuffer(id)) return id.toString('hex');
  return randomUUID();
}

export const auditPlugin: FastifyPluginAsync = async (app) => {
  app.addHook('onRequest', async (request) => {
    (request as any).auditContext = {
      requestId: getRequestId(request),
      startTime: Date.now()
    };
  });

  app.addHook('onResponse', async (request, reply) => {
    const shouldAudit = request.url.startsWith('/v1/') && 
      !request.url.startsWith('/v1/health') && 
      !request.url.startsWith('/v1/ready') &&
      !request.url.startsWith('/docs');
    
    if (!shouldAudit) return;

    const user = request.authUser;
    const apiKey = request.authApiKey;
    const startTime = (request as any).auditContext?.startTime ?? Date.now();
    const durationMs = Date.now() - startTime;
    const requestId = (request as any).auditContext?.requestId ?? getRequestId(request);

    try {
      await db.insert(schema.auditLog).values({
        userId: user?.id,
        apiKeyId: apiKey?.id,
        action: `${request.method}:${request.routeOptions?.url || request.url}`,
        resource: request.routeOptions?.url || request.url,
        resourceId: (request.params as any)?.id as string || undefined,
        method: request.method,
        path: request.url,
        ipAddress: request.ip,
        userAgent: request.headers['user-agent'],
        requestId,
        success: reply.statusCode < 400,
        durationMs,
        metadata: {
          query: request.query,
          params: request.params
        }
      });
    } catch (err) {
      app.log.error({ err, requestId }, 'Audit log failed');
    }
  });

  app.decorate('audit', async function(this: any, data: {
    action: string;
    resource: string;
    resourceId?: string;
    before?: Record<string, unknown>;
    after?: Record<string, unknown>;
    metadata?: Record<string, unknown>;
    success?: boolean;
    errorMessage?: string;
  }) {
    const request = this as any;
    const user = request.authUser;
    const apiKey = request.authApiKey;
    const startTime = request.auditContext?.startTime ?? Date.now();
    const requestId = request.auditContext?.requestId ?? getRequestId(request);

    await db.insert(schema.auditLog).values({
      userId: user?.id,
      apiKeyId: apiKey?.id,
      action: data.action,
      resource: data.resource,
      resourceId: data.resourceId,
      method: request.method,
      path: request.url,
      ipAddress: request.ip,
      userAgent: request.headers['user-agent'],
      requestId,
      before: data.before,
      after: data.after,
      metadata: data.metadata,
      success: data.success ?? true,
      errorMessage: data.errorMessage,
      durationMs: Date.now() - startTime
    });
  });
};
export default fp(auditPlugin, { name: 'audit-plugin', fastify: '5.x' });
