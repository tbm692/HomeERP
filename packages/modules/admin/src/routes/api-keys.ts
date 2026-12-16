// type extensions in ./global.d.ts
import { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { z } from 'zod';
import { db, schema, eq, desc, and, count } from '@homeerp/db-postgres';
import { randomBytes, createHash } from 'crypto';

const apiKeyParamsSchema = z.object({
  id: z.string().uuid()
});

const apiKeyQuerySchema = z.object({
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().positive().max(100).default(20),
  userId: z.string().uuid().optional(),
  isActive: z.coerce.boolean().optional(),
  sortBy: z.enum(['createdAt', 'name', 'lastUsedAt']).default('createdAt'),
  sortOrder: z.enum(['asc', 'desc']).default('desc')
});

const createApiKeySchema = z.object({
  name: z.string().min(1).max(100),
  scopes: z.array(z.string()).default([]),
  userId: z.string().uuid().optional(),
  expiresAt: z.string().datetime().optional()
});

const updateApiKeySchema = z.object({
  name: z.string().min(1).max(100).optional(),
  scopes: z.array(z.string()).optional(),
  isActive: z.boolean().optional(),
  expiresAt: z.string().datetime().nullable().optional()
});

const apiKeyResponseSchema = z.object({
  id: z.string().uuid(),
  name: z.string(),
  keyPrefix: z.string(),
  scopes: z.array(z.string()),
  userId: z.string().uuid(),
  lastUsedAt: z.string().nullable(),
  expiresAt: z.string().nullable(),
  isActive: z.boolean(),
  createdAt: z.string(),
  updatedAt: z.string()
});

const apiKeyCreateResponseSchema = apiKeyResponseSchema.extend({
  key: z.string()
});

const apiKeysListResponseSchema = z.object({
  data: z.array(apiKeyResponseSchema),
  pagination: z.object({ page: z.number(), limit: z.number(), total: z.number(), totalPages: z.number() })
});

function toApiKeyResponse(key: any) {
  return {
    ...key,
    keyHash: undefined,
    createdAt: key.createdAt?.toISOString?.() ?? key.createdAt,
    updatedAt: key.updatedAt?.toISOString?.() ?? key.updatedAt,
    lastUsedAt: key.lastUsedAt?.toISOString?.() ?? key.lastUsedAt,
    expiresAt: key.expiresAt?.toISOString?.() ?? key.expiresAt,
  };
}

export const apiKeyRoutes: FastifyPluginAsyncZod = async (app) => {
  app.get('/api-keys', {
    schema: {
      querystring: apiKeyQuerySchema,
      response: { 200: apiKeysListResponseSchema },
      tags: ['Admin - API Keys'],
      summary: 'List API keys',
      security: [{ cookieAuth: [], apiKeyAuth: [] }]
    },
    preHandler: [app.requireScope('admin:read')]
  }, async (request, reply) => {
    const { page, limit, userId, isActive, sortBy, sortOrder } = request.query;
    const offset = (page - 1) * limit;

    const conditions = [];
    if (userId) conditions.push(eq(schema.apiKeys.userId, userId));
    if (isActive !== undefined) conditions.push(eq(schema.apiKeys.isActive, isActive));

    const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

    const [data, totalResult] = await Promise.all([
      db.select().from(schema.apiKeys).where(whereClause).orderBy(sortOrder === 'asc' ? schema.apiKeys[sortBy] : desc(schema.apiKeys[sortBy])).limit(limit).offset(offset),
      db.select({ count: count() }).from(schema.apiKeys).where(whereClause)
    ]);

    const total = totalResult[0]?.count || 0;
    return { data: data.map(toApiKeyResponse), pagination: { page, limit, total, totalPages: Math.ceil(total / limit) } };
  });

  app.get('/api-keys/:id', {
    schema: {
      params: apiKeyParamsSchema,
      response: { 200: apiKeyResponseSchema, 404: z.object({ error: z.string(), message: z.string() }) },
      tags: ['Admin - API Keys'],
      summary: 'Get API key by ID',
      security: [{ cookieAuth: [], apiKeyAuth: [] }]
    },
    preHandler: [app.requireScope('admin:read')]
  }, async (request, reply) => {
    const [key] = await db.select().from(schema.apiKeys).where(eq(schema.apiKeys.id, request.params.id)).limit(1);
    if (!key) return reply.code(404).send({ error: 'Not Found', message: 'API key not found' });
    return toApiKeyResponse(key);
  });

  app.post('/api-keys', {
    schema: {
      body: createApiKeySchema,
      response: { 201: apiKeyCreateResponseSchema, 400: z.object({ error: z.string(), message: z.string(), details: z.array(z.object({ field: z.string(), message: z.string() })) }) },
      tags: ['Admin - API Keys'],
      summary: 'Create API key',
      security: [{ cookieAuth: [], apiKeyAuth: [] }]
    },
    preHandler: [app.requireScope('admin:write')]
  }, async (request, reply) => {
    const userId = request.body.userId || request.authUser!.id;
    
    const [user] = await db.select().from(schema.users).where(eq(schema.users.id, userId)).limit(1);
    if (!user) return reply.code(400).send({ error: 'Validation Error', message: 'User not found', details: [{ field: 'userId', message: 'User not found' }] });

    const key = `herp_${randomBytes(24).toString('base64url')}`;
    const keyHash = createHash('sha256').update(key).digest('hex');
    const keyPrefix = key.slice(0, 8);

    const [apiKey] = await db.insert(schema.apiKeys).values({
      name: request.body.name,
      keyHash,
      keyPrefix,
      scopes: request.body.scopes || [],
      userId,
      createdBy: request.authUser!.id,
      expiresAt: request.body.expiresAt ? new Date(request.body.expiresAt) : null
    }).returning();

    return reply.code(201).send({ ...toApiKeyResponse(apiKey), key });
  });

  app.patch('/api-keys/:id', {
    schema: {
      params: apiKeyParamsSchema,
      body: updateApiKeySchema,
      response: { 200: apiKeyResponseSchema, 404: z.object({ error: z.string(), message: z.string() }) },
      tags: ['Admin - API Keys'],
      summary: 'Update API key',
      security: [{ cookieAuth: [], apiKeyAuth: [] }]
    },
    preHandler: [app.requireScope('admin:write')]
  }, async (request, reply) => {
    const [key] = await db.select().from(schema.apiKeys).where(eq(schema.apiKeys.id, request.params.id)).limit(1);
    if (!key) return reply.code(404).send({ error: 'Not Found', message: 'API key not found' });

    const updateData: any = { ...request.body, updatedAt: new Date() };
    if (updateData.expiresAt === null) updateData.expiresAt = null;
    else if (updateData.expiresAt) updateData.expiresAt = new Date(updateData.expiresAt);

    const [updated] = await db.update(schema.apiKeys).set(updateData).where(eq(schema.apiKeys.id, request.params.id)).returning();
    return toApiKeyResponse(updated);
  });

  app.delete('/api-keys/:id', {
    schema: {
      params: apiKeyParamsSchema,
      response: { 204: z.null(), 404: z.object({ error: z.string(), message: z.string() }) },
      tags: ['Admin - API Keys'],
      summary: 'Delete API key',
      security: [{ cookieAuth: [], apiKeyAuth: [] }]
    },
    preHandler: [app.requireScope('admin:write')]
  }, async (request, reply) => {
    const result = await db.delete(schema.apiKeys).where(eq(schema.apiKeys.id, request.params.id)).returning();
    if (result.length === 0) return reply.code(404).send({ error: 'Not Found', message: 'API key not found' });
    return reply.code(204).send();
  });

  app.post('/api-keys/:id/regenerate', {
    schema: {
      params: apiKeyParamsSchema,
      response: { 200: apiKeyCreateResponseSchema, 404: z.object({ error: z.string(), message: z.string() }) },
      tags: ['Admin - API Keys'],
      summary: 'Regenerate API key',
      security: [{ cookieAuth: [], apiKeyAuth: [] }]
    },
    preHandler: [app.requireScope('admin:write')]
  }, async (request, reply) => {
    const [key] = await db.select().from(schema.apiKeys).where(eq(schema.apiKeys.id, request.params.id)).limit(1);
    if (!key) return reply.code(404).send({ error: 'Not Found', message: 'API key not found' });

    const newKey = `herp_${randomBytes(24).toString('base64url')}`;
    const newKeyHash = createHash('sha256').update(newKey).digest('hex');
    const newKeyPrefix = newKey.slice(0, 8);

    const [updated] = await db.update(schema.apiKeys).set({ keyHash: newKeyHash, keyPrefix: newKeyPrefix, updatedAt: new Date() }).where(eq(schema.apiKeys.id, request.params.id)).returning();
    return { ...toApiKeyResponse(updated), key: newKey };
  });
};