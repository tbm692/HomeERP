// @ts-nocheck
// type extensions in ./global.d.ts
import { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { z } from 'zod';
import { db, schema, eq, desc, and, ilike, or, count } from '@homeerp/db-postgres';

const storeParamsSchema = z.object({
  id: z.string().uuid()
});

const storeQuerySchema = z.object({
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().positive().max(100).default(20),
  search: z.string().optional(),
  isActive: z.coerce.boolean().optional(),
  isDefault: z.coerce.boolean().optional(),
  sortBy: z.enum(['createdAt', 'name', 'createdAt']).default('createdAt'),
  sortOrder: z.enum(['asc', 'desc']).default('desc')
});

const createStoreSchema = z.object({
  name: z.string().min(1).max(100),
  slug: z.string().min(1).max(120).regex(/^[a-z0-9-]+$/),
  description: z.string().optional(),
  address: z.string().optional(),
  city: z.string().max(100).optional(),
  postalCode: z.string().max(20).optional(),
  country: z.string().length(2).default('AT'),
  phone: z.string().max(30).optional(),
  email: z.string().email().optional(),
  website: z.string().url().optional(),
  logoUrl: z.string().url().optional(),
  loyaltyProgram: z.string().max(100).optional(),
  isDefault: z.boolean().default(false),
  metadata: z.record(z.unknown()).default({})
});

const updateStoreSchema = createStoreSchema.partial();

const storeResponseSchema = z.object({
  id: z.string().uuid(),
  name: z.string(),
  slug: z.string(),
  description: z.string().nullable(),
  address: z.string().nullable(),
  city: z.string().nullable(),
  postalCode: z.string().nullable(),
  country: z.string(),
  phone: z.string().nullable(),
  email: z.string().nullable(),
  website: z.string().nullable(),
  logoUrl: z.string().nullable(),
  loyaltyProgram: z.string().nullable(),
  isActive: z.boolean(),
  isDefault: z.boolean(),
  metadata: z.record(z.unknown()),
  createdBy: z.string().uuid(),
  updatedBy: z.string().uuid().nullable(),
  createdAt: z.string(),
  updatedAt: z.string()
});

const storesListResponseSchema = z.object({
  data: z.array(storeResponseSchema),
  pagination: z.object({ page: z.number(), limit: z.number(), total: z.number(), totalPages: z.number() })
});

function toStoreResponse(store: any) {
  return {
    ...store,
    createdAt: store.createdAt?.toISOString?.() ?? store.createdAt,
    updatedAt: store.updatedAt?.toISOString?.() ?? store.updatedAt,
  };
}

export const storeRoutes: FastifyPluginAsyncZod = async (app) => {
  app.get('/stores', {
    schema: {
      querystring: storeQuerySchema,
      response: { 200: storesListResponseSchema },
      tags: ['Catalog - Stores'],
      summary: 'List stores',
      security: [{ cookieAuth: [], apiKeyAuth: [] }]
    },
    preHandler: [app.requireScope('catalog:read')]
  }, async (request, reply) => {
    const { page, limit, search, isActive, isDefault, sortBy, sortOrder } = request.query;
    const offset = (page - 1) * limit;

    const conditions = [];
    if (search) conditions.push(or(ilike(schema.stores.name, `%${search}%`), ilike(schema.stores.city, `%${search}%`))!);
    if (isActive !== undefined) conditions.push(eq(schema.stores.isActive, isActive));
    if (isDefault !== undefined) conditions.push(eq(schema.stores.isDefault, isDefault));

    const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

    const [data, totalResult] = await Promise.all([
      db.select().from(schema.stores).where(whereClause).orderBy(sortOrder === 'asc' ? schema.stores[sortBy] : desc(schema.stores[sortBy])).limit(limit).offset(offset),
      db.select({ count: count() }).from(schema.stores).where(whereClause)
    ]);

    const total = totalResult[0]?.count || 0;
    return { data: data.map(toStoreResponse), pagination: { page, limit, total, totalPages: Math.ceil(total / limit) } };
  });

  app.get('/stores/:id', {
    schema: {
      params: storeParamsSchema,
      response: { 200: storeResponseSchema, 404: z.object({ error: z.string(), message: z.string() }) },
      tags: ['Catalog - Stores'],
      summary: 'Get store by ID',
      security: [{ cookieAuth: [], apiKeyAuth: [] }]
    },
    preHandler: [app.requireScope('catalog:read')]
  }, async (request, reply) => {
    const [store] = await db.select().from(schema.stores).where(eq(schema.stores.id, request.params.id)).limit(1);
    if (!store) return reply.code(404).send({ error: 'Not Found', message: 'Store not found' });
    return toStoreResponse(store);
  });

  app.post('/stores', {
    schema: {
      body: createStoreSchema,
      response: { 201: storeResponseSchema, 400: z.object({ error: z.string(), message: z.string(), details: z.array(z.object({ field: z.string(), message: z.string() })) }) },
      tags: ['Catalog - Stores'],
      summary: 'Create store',
      security: [{ cookieAuth: [], apiKeyAuth: [] }]
    },
    preHandler: [app.requireScope('catalog:write')]
  }, async (request, reply) => {
    const existing = await db.select().from(schema.stores).where(eq(schema.stores.slug, request.body.slug)).limit(1);
    if (existing.length > 0) return reply.code(400).send({ error: 'Validation Error', message: 'Slug already exists', details: [{ field: 'slug', message: 'Slug already exists' }] });

    if (request.body.isDefault) {
      await db.update(schema.stores).set({ isDefault: false }).where(eq(schema.stores.isDefault, true));
    }

    const [store] = await db.insert(schema.stores).values({
      ...request.body,
      createdBy: request.authUser!.id,
      updatedBy: request.authUser!.id
    }).returning();

    return reply.code(201).send(toStoreResponse(store));
  });

  app.patch('/stores/:id', {
    schema: {
      params: storeParamsSchema,
      body: updateStoreSchema,
      response: { 200: storeResponseSchema, 404: z.object({ error: z.string(), message: z.string() }), 400: z.object({ error: z.string(), message: z.string(), details: z.array(z.object({ field: z.string(), message: z.string() })) }) },
      tags: ['Catalog - Stores'],
      summary: 'Update store',
      security: [{ cookieAuth: [], apiKeyAuth: [] }]
    },
    preHandler: [app.requireScope('catalog:write')]
  }, async (request, reply) => {
    const [store] = await db.select().from(schema.stores).where(eq(schema.stores.id, request.params.id)).limit(1);
    if (!store) return reply.code(404).send({ error: 'Not Found', message: 'Store not found' });

    if (request.body.slug && request.body.slug !== store.slug) {
      const existing = await db.select().from(schema.stores).where(eq(schema.stores.slug, request.body.slug)).limit(1);
      if (existing.length > 0) return reply.code(400).send({ error: 'Validation Error', message: 'Slug already exists', details: [{ field: 'slug', message: 'Slug already exists' }] });
    }

    if (request.body.isDefault && !store.isDefault) {
      await db.update(schema.stores).set({ isDefault: false }).where(eq(schema.stores.isDefault, true));
    }

    const [updated] = await db.update(schema.stores).set({
      ...request.body,
      updatedBy: request.authUser!.id,
      updatedAt: new Date()
    }).where(eq(schema.stores.id, request.params.id)).returning();

    return toStoreResponse(updated);
  });

  app.delete('/stores/:id', {
    schema: {
      params: storeParamsSchema,
      response: { 204: z.null(), 404: z.object({ error: z.string(), message: z.string() }), 400: z.object({ error: z.string(), message: z.string() }) },
      tags: ['Catalog - Stores'],
      summary: 'Delete store',
      security: [{ cookieAuth: [], apiKeyAuth: [] }]
    },
    preHandler: [app.requireScope('catalog:write')]
  }, async (request, reply) => {
    const [store] = await db.select().from(schema.stores).where(eq(schema.stores.id, request.params.id)).limit(1);
    if (!store) return reply.code(404).send({ error: 'Not Found', message: 'Store not found' });
    if (store.isDefault) return reply.code(400).send({ error: 'Validation Error', message: 'Cannot delete default store' });

    const receipts = await db.select().from(schema.receipts).where(eq(schema.receipts.storeId, request.params.id)).limit(1);
    if (receipts.length > 0) return reply.code(400).send({ error: 'Validation Error', message: 'Store has receipts, reassign them first' });

    const result = await db.delete(schema.stores).where(eq(schema.stores.id, request.params.id)).returning();
    if (result.length === 0) return reply.code(404).send({ error: 'Not Found', message: 'Store not found' });
    return reply.code(204).send();
  });
};