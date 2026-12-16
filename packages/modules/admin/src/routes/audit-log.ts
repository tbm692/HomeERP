// type extensions in ./global.d.ts
import { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { z } from 'zod';
import { db, schema, eq, desc, and, ilike, count, or } from '@homeerp/db-postgres';

const auditLogQuerySchema = z.object({
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().positive().max(100).default(50),
  userId: z.string().uuid().optional(),
  apiKeyId: z.string().uuid().optional(),
  action: z.string().optional(),
  resource: z.string().optional(),
  resourceId: z.string().optional(),
  success: z.coerce.boolean().optional(),
  dateFrom: z.string().datetime().optional(),
  dateTo: z.string().datetime().optional(),
  requestId: z.string().optional(),
  sortBy: z.enum(['createdAt']).default('createdAt'),
  sortOrder: z.enum(['asc', 'desc']).default('desc')
});

const auditLogResponseSchema = z.object({
  id: z.string().uuid(),
  userId: z.string().uuid().nullable(),
  apiKeyId: z.string().uuid().nullable(),
  action: z.string(),
  resource: z.string(),
  resourceId: z.string().nullable(),
  method: z.string().nullable(),
  path: z.string().nullable(),
  ipAddress: z.string().nullable(),
  userAgent: z.string().nullable(),
  requestId: z.string().nullable(),
  before: z.record(z.unknown()).nullable(),
  after: z.record(z.unknown()).nullable(),
  metadata: z.record(z.unknown()).nullable(),
  success: z.boolean(),
  errorMessage: z.string().nullable(),
  durationMs: z.number().nullable(),
  createdAt: z.string()
});

const auditLogsListResponseSchema = z.object({
  data: z.array(auditLogResponseSchema),
  pagination: z.object({ page: z.number(), limit: z.number(), total: z.number(), totalPages: z.number() })
});

function toAuditLogResponse(log: any) {
  return {
    ...log,
    createdAt: log.createdAt?.toISOString?.() ?? log.createdAt,
  };
}

export const auditLogRoutes: FastifyPluginAsyncZod = async (app) => {
  app.get('/audit-log', {
    schema: {
      querystring: auditLogQuerySchema,
      response: { 200: auditLogsListResponseSchema },
      tags: ['Admin - Audit Log'],
      summary: 'List audit log entries',
      security: [{ cookieAuth: [], apiKeyAuth: [] }]
    },
    preHandler: [app.requireScope('admin:read')]
  }, async (request, reply) => {
    const { page, limit, userId, apiKeyId, action, resource, resourceId, success, dateFrom, dateTo, requestId, sortBy, sortOrder } = request.query;
    const offset = (page - 1) * limit;

    const conditions = [];
    if (userId) conditions.push(eq(schema.auditLog.userId, userId));
    if (apiKeyId) conditions.push(eq(schema.auditLog.apiKeyId, apiKeyId));
    if (action) conditions.push(ilike(schema.auditLog.action, `%${action}%`));
    if (resource) conditions.push(eq(schema.auditLog.resource, resource));
    if (resourceId) conditions.push(eq(schema.auditLog.resourceId, resourceId));
    if (success !== undefined) conditions.push(eq(schema.auditLog.success, success));
    if (dateFrom) conditions.push(eq(schema.auditLog.createdAt, new Date(dateFrom)));
    if (dateTo) conditions.push(eq(schema.auditLog.createdAt, new Date(dateTo)));
    if (requestId) conditions.push(eq(schema.auditLog.requestId, requestId));

    const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

    const [data, totalResult] = await Promise.all([
      db.select().from(schema.auditLog).where(whereClause).orderBy(desc(schema.auditLog.createdAt)).limit(limit).offset(offset),
      db.select({ count: count() }).from(schema.auditLog).where(whereClause)
    ]);

    const total = totalResult[0]?.count || 0;
    return { data: data.map(toAuditLogResponse), pagination: { page, limit, total, totalPages: Math.ceil(total / limit) } };
  });

  app.get('/audit-log/stats', {
    schema: {
      response: { 200: z.object({
        total: z.number(),
        byAction: z.record(z.number()),
        byResource: z.record(z.number()),
        bySuccess: z.object({ success: z.number(), failed: z.number() }),
        avgDurationMs: z.number()
      }) },
      tags: ['Admin - Audit Log'],
      summary: 'Get audit log statistics',
      security: [{ cookieAuth: [], apiKeyAuth: [] }]
    },
    preHandler: [app.requireScope('admin:read')]
  }, async (request, reply) => {
    const stats = await db.select({
      action: schema.auditLog.action,
      resource: schema.auditLog.resource,
      success: schema.auditLog.success,
      durationMs: schema.auditLog.durationMs
    }).from(schema.auditLog);

    const byAction: Record<string, number> = {};
    const byResource: Record<string, number> = {};
    let successCount = 0;
    let failedCount = 0;
    let totalDuration = 0;
    let durationCount = 0;

    for (const s of stats) {
      byAction[s.action] = (byAction[s.action] || 0) + 1;
      byResource[s.resource] = (byResource[s.resource] || 0) + 1;
      if (s.success) successCount++; else failedCount++;
      if (s.durationMs) { totalDuration += s.durationMs; durationCount++; }
    }

    return {
      total: stats.length,
      byAction,
      byResource,
      bySuccess: { success: successCount, failed: failedCount },
      avgDurationMs: durationCount > 0 ? Math.round(totalDuration / durationCount) : 0
    };
  });
};