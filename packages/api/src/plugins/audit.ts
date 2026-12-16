import { FastifyPluginAsync } from 'fastify';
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

export const auditPlugin: FastifyPluginAsync = async (app) => {
  app.addHook('onRequest', async (request) => {
    request.auditContext = {
      requestId: request.id || randomUUID(),
      startTime: Date.now()
    };
  });

  app.addHook('onResponse', async (request, reply) => {
    const shouldAudit = request.url.startsWith('/v1/') && 
      !request.url.startsWith('/v1/health') && 
      !request.url.startsWith('/v1/ready') &&
      !request.url.startsWith('/docs');
    
    if (!shouldAudit) return;

    const user = request.user;
    const apiKey = request.apiKey;
    const durationMs = Date.now() - request.auditContext?.startTime;

    try {
      await db.insert(schema.auditLog).values({
        userId: user?.id,
        apiKeyId: apiKey?.id,
        action: `${request.method}:${request.routeOptions?.url || request.url}`,
        resource: request.routeOptions?.url || request.url,
        resourceId: request.params?.id as string || undefined,
        method: request.method,
        path: request.url,
        ipAddress: request.ip,
        userAgent: request.headers['user-agent'],
        requestId: request.auditContext?.requestId,
        success: reply.statusCode < 400,
        durationMs,
        metadata: {
          query: request.query,
          params: request.params
        }
      });
    } catch (err) {
      app.log.error({ err, requestId: request.auditContext?.requestId }, 'Audit log failed');
    }
  });

  app.decorate('audit', async (data: {
    action: string;
    resource: string;
    resourceId?: string;
    before?: Record<string, unknown>;
    after?: Record<string, unknown>;
    metadata?: Record<string, unknown>;
    success?: boolean;
    errorMessage?: string;
  }) => {
    const request = this as any;
    const user = request.user;
    const apiKey = request.apiKey;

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
      requestId: request.auditContext?.requestId,
      before: data.before,
      after: data.after,
      metadata: data.metadata,
      success: data.success ?? true,
      errorMessage: data.errorMessage,
      durationMs: Date.now() - (request.auditContext?.startTime || Date.now())
    });
  });
};