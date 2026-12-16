// @ts-nocheck
// type extensions in ./global.d.ts
import { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { z } from 'zod';
import { db, schema, eq, desc, and, count, sql } from '@homeerp/db-postgres';

const alertParamsSchema = z.object({
  id: z.string().uuid()
});

const alertQuerySchema = z.object({
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().positive().max(100).default(20),
  type: z.enum([
    'low_stock', 'out_of_stock', 'overstock', 'expiry_warning',
    'expired', 'temperature', 'custom'
  ]).optional(),
  severity: z.enum(['info', 'warning', 'critical']).optional(),
  status: z.enum(['active', 'acknowledged', 'resolved', 'dismissed']).optional(),
  productId: z.string().uuid().optional(),
  locationId: z.string().uuid().optional(),
  sortBy: z.enum(['createdAt', 'severity', 'type']).default('createdAt'),
  sortOrder: z.enum(['asc', 'desc']).default('desc')
});

const createAlertSchema = z.object({
  type: z.enum([
    'low_stock', 'out_of_stock', 'overstock', 'expiry_warning',
    'expired', 'temperature', 'custom'
  ]),
  severity: z.enum(['info', 'warning', 'critical']),
  productId: z.string().uuid().optional(),
  locationId: z.string().uuid().optional(),
  title: z.string().min(1).max(200),
  message: z.string().min(1),
  currentValue: z.string().regex(/^\d+(\.\d{1,3})?$/).optional(),
  thresholdValue: z.string().regex(/^\d+(\.\d{1,3})?$/).optional(),
  metadata: z.record(z.unknown()).optional()
});

const updateAlertSchema = z.object({
  status: z.enum(['active', 'acknowledged', 'resolved', 'dismissed']).optional(),
  severity: z.enum(['info', 'warning', 'critical']).optional(),
  title: z.string().min(1).max(200).optional(),
  message: z.string().min(1).optional(),
  currentValue: z.string().regex(/^\d+(\.\d{1,3})?$/).nullable().optional(),
  thresholdValue: z.string().regex(/^\d+(\.\d{1,3})?$/).nullable().optional()
});

const bulkActionSchema = z.object({
  ids: z.array(z.string().uuid()).min(1),
  action: z.enum(['acknowledge', 'resolve', 'dismiss'])
});

const alertResponseSchema = z.object({
  id: z.string().uuid(),
  type: z.string(),
  severity: z.enum(['info', 'warning', 'critical']),
  status: z.enum(['active', 'acknowledged', 'resolved', 'dismissed']),
  productId: z.string().uuid().nullable(),
  locationId: z.string().uuid().nullable(),
  title: z.string(),
  message: z.string(),
  currentValue: z.string().nullable(),
  thresholdValue: z.string().nullable(),
  acknowledgedBy: z.string().uuid().nullable(),
  acknowledgedAt: z.string().nullable(),
  resolvedBy: z.string().uuid().nullable(),
  resolvedAt: z.string().nullable(),
  createdAt: z.string(),
  updatedAt: z.string()
});

const alertListResponseSchema = z.object({
  data: z.array(alertResponseSchema),
  pagination: z.object({
    page: z.number(),
    limit: z.number(),
    total: z.number(),
    totalPages: z.number()
  })
});

const alertSummarySchema = z.object({
  active: z.number(),
  acknowledged: z.number(),
  resolved: z.number(),
  dismissed: z.number(),
  critical: z.number(),
  warning: z.number(),
  info: z.number(),
  byType: z.array(z.object({
    type: z.string(),
    count: z.number()
  }))
});

function toAlertResponse(alert: any) {
  return {
    ...alert,
    createdAt: alert.createdAt?.toISOString?.() ?? alert.createdAt,
    updatedAt: alert.updatedAt?.toISOString?.() ?? alert.updatedAt,
    acknowledgedAt: alert.acknowledgedAt?.toISOString?.() ?? alert.acknowledgedAt,
    resolvedAt: alert.resolvedAt?.toISOString?.() ?? alert.resolvedAt,
  };
}

export const alertRoutes: FastifyPluginAsyncZod = async (app) => {
  app.get('/alerts', {
    schema: {
      querystring: alertQuerySchema,
      response: { 200: alertListResponseSchema },
      tags: ['Alerts'],
      summary: 'List alerts',
      security: [{ cookieAuth: [], apiKeyAuth: [] }]
    },
    preHandler: [app.requireScope('alerts:read')]
  }, async (request, reply) => {
    const { page, limit, type, severity, status, productId, locationId, sortBy, sortOrder } = request.query;
    const offset = (page - 1) * limit;

    const conditions = [];
    if (type) conditions.push(eq(schema.alerts.type, type));
    if (severity) conditions.push(eq(schema.alerts.severity, severity));
    if (status) conditions.push(eq(schema.alerts.status, status));
    if (productId) conditions.push(eq(schema.alerts.productId, productId));
    if (locationId) conditions.push(eq(schema.alerts.locationId, locationId));

    const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

    const [data, totalResult] = await Promise.all([
      db.select({
        ...schema.alerts,
        productName: schema.products.name,
        locationName: schema.locations.name
      })
        .from(schema.alerts)
        .leftJoin(schema.products, eq(schema.alerts.productId, schema.products.id))
        .leftJoin(schema.locations, eq(schema.alerts.locationId, schema.locations.id))
        .where(whereClause)
        .orderBy(sortOrder === 'asc' ? schema.alerts[sortBy] : desc(schema.alerts[sortBy]))
        .limit(limit)
        .offset(offset),
      db.select({ count: count() }).from(schema.alerts).where(whereClause)
    ]);

    const total = totalResult[0]?.count || 0;

    return {
      data: data.map(a => ({ ...toAlertResponse(a.alerts), productName: a.productName, locationName: a.locationName })),
      pagination: { page, limit, total, totalPages: Math.ceil(total / limit) }
    };
  });

  app.get('/alerts/summary', {
    schema: {
      response: { 200: alertSummarySchema },
      tags: ['Alerts'],
      summary: 'Get alerts summary',
      security: [{ cookieAuth: [], apiKeyAuth: [] }]
    },
    preHandler: [app.requireScope('alerts:read')]
  }, async (request, reply) => {
    const [summary] = await db.select({
      active: sql<number>`COUNT(*) FILTER (WHERE ${schema.alerts.status} = 'active')`,
      acknowledged: sql<number>`COUNT(*) FILTER (WHERE ${schema.alerts.status} = 'acknowledged')`,
      resolved: sql<number>`COUNT(*) FILTER (WHERE ${schema.alerts.status} = 'resolved')`,
      dismissed: sql<number>`COUNT(*) FILTER (WHERE ${schema.alerts.status} = 'dismissed')`,
      critical: sql<number>`COUNT(*) FILTER (WHERE ${schema.alerts.severity} = 'critical')`,
      warning: sql<number>`COUNT(*) FILTER (WHERE ${schema.alerts.severity} = 'warning')`,
      info: sql<number>`COUNT(*) FILTER (WHERE ${schema.alerts.severity} = 'info')`
    }).from(schema.alerts);

    const byType = await db.select({
      type: schema.alerts.type,
      count: count()
    })
      .from(schema.alerts)
      .groupBy(schema.alerts.type);

    return {
      active: summary.active,
      acknowledged: summary.acknowledged,
      resolved: summary.resolved,
      dismissed: summary.dismissed,
      critical: summary.critical,
      warning: summary.warning,
      info: summary.info,
      byType
    };
  });

  app.get('/alerts/:id', {
    schema: {
      params: alertParamsSchema,
      response: { 200: alertResponseSchema, 404: z.object({ error: z.string(), message: z.string() }) },
      tags: ['Alerts'],
      summary: 'Get alert by ID',
      security: [{ cookieAuth: [], apiKeyAuth: [] }]
    },
    preHandler: [app.requireScope('alerts:read')]
  }, async (request, reply) => {
    const [alert] = await db.select().from(schema.alerts).where(eq(schema.alerts.id, request.params.id)).limit(1);
    if (!alert) return reply.code(404).send({ error: 'Not Found', message: 'Alert not found' });
    return toAlertResponse(alert);
  });

  app.post('/alerts', {
    schema: {
      body: createAlertSchema,
      response: { 201: alertResponseSchema, 400: z.object({ error: z.string(), message: z.string(), details: z.array(z.object({ field: z.string(), message: z.string() })) }) },
      tags: ['Alerts'],
      summary: 'Create alert',
      security: [{ cookieAuth: [], apiKeyAuth: [] }]
    },
    preHandler: [app.requireScope('alerts:write')]
  }, async (request, reply) => {
    const [alert] = await db.insert(schema.alerts).values({
      ...request.body,
      currentValue: request.body.currentValue || null,
      thresholdValue: request.body.thresholdValue || null,
      metadata: request.body.metadata || {}
    }).returning();

    return reply.code(201).send(toAlertResponse(alert));
  });

  app.patch('/alerts/:id', {
    schema: {
      params: alertParamsSchema,
      body: updateAlertSchema,
      response: { 200: alertResponseSchema, 404: z.object({ error: z.string(), message: z.string() }) },
      tags: ['Alerts'],
      summary: 'Update alert',
      security: [{ cookieAuth: [], apiKeyAuth: [] }]
    },
    preHandler: [app.requireScope('alerts:write')]
  }, async (request, reply) => {
    const [alert] = await db.select().from(schema.alerts).where(eq(schema.alerts.id, request.params.id)).limit(1);
    if (!alert) return reply.code(404).send({ error: 'Not Found', message: 'Alert not found' });

    const updateData: any = { ...request.body, updatedAt: new Date() };
    
    if (updateData.status === 'acknowledged' && alert.status !== 'acknowledged') {
      updateData.acknowledgedBy = request.authUser!.id;
      updateData.acknowledgedAt = new Date();
    }
    if (updateData.status === 'resolved' && alert.status !== 'resolved') {
      updateData.resolvedBy = request.authUser!.id;
      updateData.resolvedAt = new Date();
    }

    const [updated] = await db.update(schema.alerts).set(updateData).where(eq(schema.alerts.id, request.params.id)).returning();
    return toAlertResponse(updated);
  });

  app.post('/alerts/bulk', {
    schema: {
      body: bulkActionSchema,
      response: { 200: z.object({ updated: z.number() }), 400: z.object({ error: z.string(), message: z.string() }) },
      tags: ['Alerts'],
      summary: 'Bulk action on alerts',
      security: [{ cookieAuth: [], apiKeyAuth: [] }]
    },
    preHandler: [app.requireScope('alerts:write')]
  }, async (request, reply) => {
    const { ids, action } = request.body;
    const now = new Date();
    let status: string;
    let byField: string;
    let atField: string;

    switch (action) {
      case 'acknowledge':
        status = 'acknowledged';
        byField = 'acknowledgedBy';
        atField = 'acknowledgedAt';
        break;
      case 'resolve':
        status = 'resolved';
        byField = 'resolvedBy';
        atField = 'resolvedAt';
        break;
      case 'dismiss':
        status = 'dismissed';
        byField = '';
        atField = '';
        break;
      default:
        return reply.code(400).send({ error: 'Validation Error', message: 'Invalid action' });
    }

    const updateData: any = { status, updatedAt: now };
    if (byField) updateData[byField] = request.authUser!.id;
    if (atField) updateData[atField] = now;

    const result = await db.update(schema.alerts)
      .set(updateData)
      .where(sql`${schema.alerts.id} IN (${sql.join(ids.map(id => sql`${id}`), sql`, `)})`);

    return { updated: result.rowCount || 0 };
  });

  app.delete('/alerts/:id', {
    schema: {
      params: alertParamsSchema,
      response: { 204: z.null(), 404: z.object({ error: z.string(), message: z.string() }) },
      tags: ['Alerts'],
      summary: 'Delete alert',
      security: [{ cookieAuth: [], apiKeyAuth: [] }]
    },
    preHandler: [app.requireScope('alerts:write')]
  }, async (request, reply) => {
    const [alert] = await db.select().from(schema.alerts).where(eq(schema.alerts.id, request.params.id)).limit(1);
    if (!alert) return reply.code(404).send({ error: 'Not Found', message: 'Alert not found' });

    await db.delete(schema.alerts).where(eq(schema.alerts.id, request.params.id));
    return reply.code(204).send();
  });
};