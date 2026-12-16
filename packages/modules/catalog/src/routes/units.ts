// @ts-nocheck
// type extensions in ./global.d.ts
import { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { z } from 'zod';
import { db, schema, eq, desc, and, ilike, or, count, sql } from '@homeerp/db-postgres';

const unitParamsSchema = z.object({
  id: z.string().uuid()
});

const unitQuerySchema = z.object({
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().positive().max(100).default(20),
  search: z.string().optional(),
  isActive: z.coerce.boolean().optional(),
  isBaseUnit: z.coerce.boolean().optional(),
  sortBy: z.enum(['createdAt', 'code', 'name', 'sortOrder']).default('sortOrder'),
  sortOrder: z.enum(['asc', 'desc']).default('asc')
});

const createUnitSchema = z.object({
  code: z.string().min(1).max(20).regex(/^[A-Z0-9_]+$/),
  name: z.string().min(1).max(50),
  symbol: z.string().min(1).max(10),
  description: z.string().optional(),
  baseUnitId: z.string().uuid().nullable().optional(),
  conversionFactor: z.string().regex(/^\d+(\.\d{1,6})?$/).default('1'),
  isBaseUnit: z.boolean().default(false),
  isActive: z.boolean().default(true),
  sortOrder: z.number().int().default(0)
});

const updateUnitSchema = createUnitSchema.partial();

const unitResponseSchema = z.object({
  id: z.string().uuid(),
  code: z.string(),
  name: z.string(),
  symbol: z.string(),
  description: z.string().nullable(),
  baseUnitId: z.string().uuid().nullable(),
  conversionFactor: z.string(),
  isBaseUnit: z.boolean(),
  isActive: z.boolean(),
  sortOrder: z.number(),
  createdBy: z.string().uuid(),
  updatedBy: z.string().uuid().nullable(),
  createdAt: z.string(),
  updatedAt: z.string()
});

const unitsListResponseSchema = z.object({
  data: z.array(unitResponseSchema),
  pagination: z.object({ page: z.number(), limit: z.number(), total: z.number(), totalPages: z.number() })
});

function toUnitResponse(unit: any) {
  return {
    ...unit,
    createdAt: unit.createdAt?.toISOString?.() ?? unit.createdAt,
    updatedAt: unit.updatedAt?.toISOString?.() ?? unit.updatedAt,
  };
}

export const unitRoutes: FastifyPluginAsyncZod = async (app) => {
  app.get('/units', {
    schema: {
      querystring: unitQuerySchema,
      response: { 200: unitsListResponseSchema },
      tags: ['Catalog - Units'],
      summary: 'List units',
      security: [{ cookieAuth: [], apiKeyAuth: [] }]
    },
    preHandler: [app.requireScope('catalog:read')]
  }, async (request, reply) => {
    const { page, limit, search, isActive, isBaseUnit, sortBy, sortOrder } = request.query;
    const offset = (page - 1) * limit;

    const conditions = [];
    if (search) conditions.push(or(ilike(schema.units.code, `%${search}%`), ilike(schema.units.name, `%${search}%`), ilike(schema.units.symbol, `%${search}%`))!);
    if (isActive !== undefined) conditions.push(eq(schema.units.isActive, isActive));
    if (isBaseUnit !== undefined) conditions.push(eq(schema.units.isBaseUnit, isBaseUnit));

    const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

    const [data, totalResult] = await Promise.all([
      db.select().from(schema.units).where(whereClause).orderBy(sortOrder === 'asc' ? schema.units[sortBy] : desc(schema.units[sortBy])).limit(limit).offset(offset),
      db.select({ count: count() }).from(schema.units).where(whereClause)
    ]);

    const total = totalResult[0]?.count || 0;
    return { data: data.map(toUnitResponse), pagination: { page, limit, total, totalPages: Math.ceil(total / limit) } };
  });

  app.get('/units/:id', {
    schema: {
      params: unitParamsSchema,
      response: { 200: unitResponseSchema, 404: z.object({ error: z.string(), message: z.string() }) },
      tags: ['Catalog - Units'],
      summary: 'Get unit by ID',
      security: [{ cookieAuth: [], apiKeyAuth: [] }]
    },
    preHandler: [app.requireScope('catalog:read')]
  }, async (request, reply) => {
    const [unit] = await db.select().from(schema.units).where(eq(schema.units.id, request.params.id)).limit(1);
    if (!unit) return reply.code(404).send({ error: 'Not Found', message: 'Unit not found' });
    return toUnitResponse(unit);
  });

  app.post('/units', {
    schema: {
      body: createUnitSchema,
      response: { 201: unitResponseSchema, 400: z.object({ error: z.string(), message: z.string(), details: z.array(z.object({ field: z.string(), message: z.string() })) }) },
      tags: ['Catalog - Units'],
      summary: 'Create unit',
      security: [{ cookieAuth: [], apiKeyAuth: [] }]
    },
    preHandler: [app.requireScope('catalog:write')]
  }, async (request, reply) => {
    const existing = await db.select().from(schema.units).where(or(eq(schema.units.code, request.body.code), eq(schema.units.symbol, request.body.symbol))).limit(1);
    if (existing.length > 0) {
      const field = existing[0].code === request.body.code ? 'code' : 'symbol';
      return reply.code(400).send({ error: 'Validation Error', message: `${field} already exists`, details: [{ field, message: `${field} already exists` }] });
    }

    if (request.body.baseUnitId) {
      const [base] = await db.select().from(schema.units).where(eq(schema.units.id, request.body.baseUnitId)).limit(1);
      if (!base) return reply.code(400).send({ error: 'Validation Error', message: 'Base unit not found', details: [{ field: 'baseUnitId', message: 'Base unit not found' }] });
    }

    const [unit] = await db.insert(schema.units).values({
      ...request.body,
      createdBy: request.authUser!.id,
      updatedBy: request.authUser!.id
    }).returning();

    return reply.code(201).send(toUnitResponse(unit));
  });

  app.patch('/units/:id', {
    schema: {
      params: unitParamsSchema,
      body: updateUnitSchema,
      response: { 200: unitResponseSchema, 404: z.object({ error: z.string(), message: z.string() }), 400: z.object({ error: z.string(), message: z.string(), details: z.array(z.object({ field: z.string(), message: z.string() })) }) },
      tags: ['Catalog - Units'],
      summary: 'Update unit',
      security: [{ cookieAuth: [], apiKeyAuth: [] }]
    },
    preHandler: [app.requireScope('catalog:write')]
  }, async (request, reply) => {
    const [unit] = await db.select().from(schema.units).where(eq(schema.units.id, request.params.id)).limit(1);
    if (!unit) return reply.code(404).send({ error: 'Not Found', message: 'Unit not found' });

    if (request.body.code && request.body.code !== unit.code) {
      const existing = await db.select().from(schema.units).where(eq(schema.units.code, request.body.code)).limit(1);
      if (existing.length > 0) return reply.code(400).send({ error: 'Validation Error', message: 'Code already exists', details: [{ field: 'code', message: 'Code already exists' }] });
    }
    if (request.body.symbol && request.body.symbol !== unit.symbol) {
      const existing = await db.select().from(schema.units).where(eq(schema.units.symbol, request.body.symbol)).limit(1);
      if (existing.length > 0) return reply.code(400).send({ error: 'Validation Error', message: 'Symbol already exists', details: [{ field: 'symbol', message: 'Symbol already exists' }] });
    }

    if (request.body.baseUnitId && request.body.baseUnitId !== unit.baseUnitId) {
      if (request.body.baseUnitId === request.params.id) {
        return reply.code(400).send({ error: 'Validation Error', message: 'Unit cannot be its own base unit', details: [{ field: 'baseUnitId', message: 'Unit cannot be its own base unit' }] });
      }
      const [base] = await db.select().from(schema.units).where(eq(schema.units.id, request.body.baseUnitId)).limit(1);
      if (!base) return reply.code(400).send({ error: 'Validation Error', message: 'Base unit not found', details: [{ field: 'baseUnitId', message: 'Base unit not found' }] });
    }

    const [updated] = await db.update(schema.units).set({
      ...request.body,
      updatedBy: request.authUser!.id,
      updatedAt: new Date()
    }).where(eq(schema.units.id, request.params.id)).returning();

    return toUnitResponse(updated);
  });

  app.delete('/units/:id', {
    schema: {
      params: unitParamsSchema,
      response: { 204: z.null(), 404: z.object({ error: z.string(), message: z.string() }), 400: z.object({ error: z.string(), message: z.string() }) },
      tags: ['Catalog - Units'],
      summary: 'Delete unit',
      security: [{ cookieAuth: [], apiKeyAuth: [] }]
    },
    preHandler: [app.requireScope('catalog:write')]
  }, async (request, reply) => {
    const children = await db.select().from(schema.units).where(eq(schema.units.baseUnitId, request.params.id)).limit(1);
    if (children.length > 0) return reply.code(400).send({ error: 'Validation Error', message: 'Unit has derived units, delete them first' });

    const products = await db.select().from(schema.products).where(eq(schema.products.unitId, request.params.id)).limit(1);
    if (products.length > 0) return reply.code(400).send({ error: 'Validation Error', message: 'Unit is used by products, reassign them first' });

    const result = await db.delete(schema.units).where(eq(schema.units.id, request.params.id)).returning();
    if (result.length === 0) return reply.code(404).send({ error: 'Not Found', message: 'Unit not found' });
    return reply.code(204).send();
  });
};