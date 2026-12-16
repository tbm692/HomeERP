// @ts-nocheck
// type extensions in ./global.d.ts
import { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { z } from 'zod';
import { db, schema, eq, desc, and, ilike, or, count, sql } from '@homeerp/db-postgres';

const productParamsSchema = z.object({
  id: z.string().uuid()
});

const productQuerySchema = z.object({
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().positive().max(100).default(20),
  search: z.string().optional(),
  categoryId: z.string().uuid().optional(),
  status: z.enum(['active', 'inactive', 'archived']).optional(),
  hasMinStock: z.coerce.boolean().optional(),
  sortBy: z.enum(['createdAt', 'name', 'sku', 'updatedAt']).default('createdAt'),
  sortOrder: z.enum(['asc', 'desc']).default('desc')
});

const createProductSchema = z.object({
  sku: z.string().max(50).optional(),
  barcode: z.string().max(100).optional(),
  name: z.string().min(1).max(200),
  description: z.string().optional(),
  categoryId: z.string().uuid().nullable().optional(),
  unitId: z.string().uuid().nullable().optional(),
  defaultPurchasePrice: z.string().regex(/^\d+(\.\d{1,2})?$/).optional(),
  defaultSalesPrice: z.string().regex(/^\d+(\.\d{1,2})?$/).optional(),
  taxRate: z.string().regex(/^\d+(\.\d{1,2})?$/).default('20.00'),
  minStockLevel: z.number().int().min(0).default(0),
  maxStockLevel: z.number().int().min(0).nullable().optional(),
  status: z.enum(['active', 'inactive', 'archived']).default('active'),
  imageUrl: z.string().url().optional(),
  metadata: z.record(z.unknown()).default({})
});

const updateProductSchema = createProductSchema.partial();

const productResponseSchema = z.object({
  id: z.string().uuid(),
  sku: z.string().nullable(),
  barcode: z.string().nullable(),
  name: z.string(),
  description: z.string().nullable(),
  categoryId: z.string().uuid().nullable(),
  unitId: z.string().uuid().nullable(),
  defaultPurchasePrice: z.string().nullable(),
  defaultSalesPrice: z.string().nullable(),
  taxRate: z.string(),
  minStockLevel: z.number(),
  maxStockLevel: z.number().nullable(),
  status: z.enum(['active', 'inactive', 'archived']),
  imageUrl: z.string().nullable(),
  metadata: z.record(z.unknown()),
  createdBy: z.string().uuid(),
  updatedBy: z.string().uuid().nullable(),
  createdAt: z.string(),
  updatedAt: z.string()
});

const productsListResponseSchema = z.object({
  data: z.array(productResponseSchema),
  pagination: z.object({ page: z.number(), limit: z.number(), total: z.number(), totalPages: z.number() })
});

function toProductResponse(product: any) {
  return {
    ...product,
    createdAt: product.createdAt?.toISOString?.() ?? product.createdAt,
    updatedAt: product.updatedAt?.toISOString?.() ?? product.updatedAt,
  };
}

export const productRoutes: FastifyPluginAsyncZod = async (app) => {
  app.get('/products', {
    schema: {
      querystring: productQuerySchema,
      response: { 200: productsListResponseSchema },
      tags: ['Catalog - Products'],
      summary: 'List products',
      security: [{ cookieAuth: [], apiKeyAuth: [] }]
    },
    preHandler: [app.requireScope('catalog:read')]
  }, async (request, reply) => {
    const { page, limit, search, categoryId, status, hasMinStock, sortBy, sortOrder } = request.query;
    const offset = (page - 1) * limit;

    const conditions = [];
    if (search) {
      conditions.push(or(
        ilike(schema.products.name, `%${search}%`),
        ilike(schema.products.sku, `%${search}%`),
        ilike(schema.products.barcode, `%${search}%`)
      )!);
    }
    if (categoryId) conditions.push(eq(schema.products.categoryId, categoryId));
    if (status) conditions.push(eq(schema.products.status, status));
    if (hasMinStock) conditions.push(sql`${schema.products.minStockLevel} > 0`);

    const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

    const [data, totalResult] = await Promise.all([
      db.select().from(schema.products).where(whereClause).orderBy(sortOrder === 'asc' ? schema.products[sortBy] : desc(schema.products[sortBy])).limit(limit).offset(offset),
      db.select({ count: count() }).from(schema.products).where(whereClause)
    ]);

    const total = totalResult[0]?.count || 0;
    return { data: data.map(toProductResponse), pagination: { page, limit, total, totalPages: Math.ceil(total / limit) } };
  });

  app.get('/products/:id', {
    schema: {
      params: productParamsSchema,
      response: { 200: productResponseSchema, 404: z.object({ error: z.string(), message: z.string() }) },
      tags: ['Catalog - Products'],
      summary: 'Get product by ID',
      security: [{ cookieAuth: [], apiKeyAuth: [] }]
    },
    preHandler: [app.requireScope('catalog:read')]
  }, async (request, reply) => {
    const [product] = await db.select().from(schema.products).where(eq(schema.products.id, request.params.id)).limit(1);
    if (!product) return reply.code(404).send({ error: 'Not Found', message: 'Product not found' });
    return toProductResponse(product);
  });

  app.get('/products/barcode/:barcode', {
    schema: {
      params: z.object({ barcode: z.string() }),
      response: { 200: productResponseSchema, 404: z.object({ error: z.string(), message: z.string() }) },
      tags: ['Catalog - Products'],
      summary: 'Get product by barcode',
      security: [{ cookieAuth: [], apiKeyAuth: [] }]
    },
    preHandler: [app.requireScope('catalog:read')]
  }, async (request, reply) => {
    const [product] = await db.select().from(schema.products).where(eq(schema.products.barcode, request.params.barcode)).limit(1);
    if (!product) return reply.code(404).send({ error: 'Not Found', message: 'Product not found' });
    return toProductResponse(product);
  });

  app.post('/products', {
    schema: {
      body: createProductSchema,
      response: { 201: productResponseSchema, 400: z.object({ error: z.string(), message: z.string(), details: z.array(z.object({ field: z.string(), message: z.string() })) }) },
      tags: ['Catalog - Products'],
      summary: 'Create product',
      security: [{ cookieAuth: [], apiKeyAuth: [] }]
    },
    preHandler: [app.requireScope('catalog:write')]
  }, async (request, reply) => {
    if (request.body.sku) {
      const existing = await db.select().from(schema.products).where(eq(schema.products.sku, request.body.sku)).limit(1);
      if (existing.length > 0) return reply.code(400).send({ error: 'Validation Error', message: 'SKU already exists', details: [{ field: 'sku', message: 'SKU already exists' }] });
    }
    if (request.body.barcode) {
      const existing = await db.select().from(schema.products).where(eq(schema.products.barcode, request.body.barcode)).limit(1);
      if (existing.length > 0) return reply.code(400).send({ error: 'Validation Error', message: 'Barcode already exists', details: [{ field: 'barcode', message: 'Barcode already exists' }] });
    }

    const [product] = await db.insert(schema.products).values({
      ...request.body,
      defaultPurchasePrice: request.body.defaultPurchasePrice || null,
      defaultSalesPrice: request.body.defaultSalesPrice || null,
      maxStockLevel: request.body.maxStockLevel || null,
      imageUrl: request.body.imageUrl || null,
      createdBy: request.authUser!.id,
      updatedBy: request.authUser!.id
    }).returning();

    return reply.code(201).send(toProductResponse(product));
  });

  app.patch('/products/:id', {
    schema: {
      params: productParamsSchema,
      body: updateProductSchema,
      response: { 200: productResponseSchema, 404: z.object({ error: z.string(), message: z.string() }), 400: z.object({ error: z.string(), message: z.string(), details: z.array(z.object({ field: z.string(), message: z.string() })) }) },
      tags: ['Catalog - Products'],
      summary: 'Update product',
      security: [{ cookieAuth: [], apiKeyAuth: [] }]
    },
    preHandler: [app.requireScope('catalog:write')]
  }, async (request, reply) => {
    const [product] = await db.select().from(schema.products).where(eq(schema.products.id, request.params.id)).limit(1);
    if (!product) return reply.code(404).send({ error: 'Not Found', message: 'Product not found' });

    if (request.body.sku && request.body.sku !== product.sku) {
      const existing = await db.select().from(schema.products).where(eq(schema.products.sku, request.body.sku)).limit(1);
      if (existing.length > 0) return reply.code(400).send({ error: 'Validation Error', message: 'SKU already exists', details: [{ field: 'sku', message: 'SKU already exists' }] });
    }
    if (request.body.barcode && request.body.barcode !== product.barcode) {
      const existing = await db.select().from(schema.products).where(eq(schema.products.barcode, request.body.barcode)).limit(1);
      if (existing.length > 0) return reply.code(400).send({ error: 'Validation Error', message: 'Barcode already exists', details: [{ field: 'barcode', message: 'Barcode already exists' }] });
    }

    const [updated] = await db.update(schema.products).set({
      ...request.body,
      updatedBy: request.authUser!.id,
      updatedAt: new Date()
    }).where(eq(schema.products.id, request.params.id)).returning();

    return toProductResponse(updated);
  });

  app.delete('/products/:id', {
    schema: {
      params: productParamsSchema,
      response: { 204: z.null(), 404: z.object({ error: z.string(), message: z.string() }) },
      tags: ['Catalog - Products'],
      summary: 'Delete product',
      security: [{ cookieAuth: [], apiKeyAuth: [] }]
    },
    preHandler: [app.requireScope('catalog:write')]
  }, async (request, reply) => {
    const result = await db.delete(schema.products).where(eq(schema.products.id, request.params.id)).returning();
    if (result.length === 0) return reply.code(404).send({ error: 'Not Found', message: 'Product not found' });
    return reply.code(204).send();
  });
};