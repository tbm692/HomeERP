// @ts-nocheck
// type extensions in ./global.d.ts
import { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { z } from 'zod';
import { db, schema, eq, desc, and, ilike, count, sql } from '@homeerp/db-postgres';

const categoryParamsSchema = z.object({
  id: z.string().uuid()
});

const categoryQuerySchema = z.object({
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().positive().max(100).default(20),
  search: z.string().optional(),
  parentId: z.string().uuid().nullable().optional(),
  isActive: z.coerce.boolean().optional(),
  sortBy: z.enum(['createdAt', 'name', 'sortOrder']).default('sortOrder'),
  sortOrder: z.enum(['asc', 'desc']).default('asc')
});

const createCategorySchema = z.object({
  parentId: z.string().uuid().nullable().optional(),
  name: z.string().min(1).max(100),
  slug: z.string().min(1).max(120).regex(/^[a-z0-9-]+$/),
  description: z.string().optional(),
  icon: z.string().max(50).optional(),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/).optional(),
  sortOrder: z.number().int().default(0),
  isActive: z.boolean().default(true)
});

const updateCategorySchema = createCategorySchema.partial();

const categoryResponseSchema = z.object({
  id: z.string().uuid(),
  parentId: z.string().uuid().nullable(),
  name: z.string(),
  slug: z.string(),
  description: z.string().nullable(),
  icon: z.string().nullable(),
  color: z.string().nullable(),
  sortOrder: z.number(),
  isActive: z.boolean(),
  createdBy: z.string().uuid(),
  updatedBy: z.string().uuid().nullable(),
  createdAt: z.string(),
  updatedAt: z.string()
});

const categoriesListResponseSchema = z.object({
  data: z.array(categoryResponseSchema),
  pagination: z.object({ page: z.number(), limit: z.number(), total: z.number(), totalPages: z.number() })
});

function toCategoryResponse(cat: any) {
  return {
    ...cat,
    createdAt: cat.createdAt?.toISOString?.() ?? cat.createdAt,
    updatedAt: cat.updatedAt?.toISOString?.() ?? cat.updatedAt,
  };
}

function toCategoryTreeResponse(cat: any) {
  return {
    ...toCategoryResponse(cat),
    children: cat.children?.map(toCategoryTreeResponse) ?? [],
  };
}

export const categoryRoutes: FastifyPluginAsyncZod = async (app) => {
  app.get('/categories', {
    schema: {
      querystring: categoryQuerySchema,
      response: { 200: categoriesListResponseSchema },
      tags: ['Catalog - Categories'],
      summary: 'List categories',
      security: [{ cookieAuth: [], apiKeyAuth: [] }]
    },
    preHandler: [app.requireScope('catalog:read')]
  }, async (request, reply) => {
    const { page, limit, search, parentId, isActive, sortBy, sortOrder } = request.query;
    const offset = (page - 1) * limit;

    const conditions = [];
    if (search) conditions.push(ilike(schema.categories.name, `%${search}%`));
    if (parentId !== undefined) conditions.push(parentId ? eq(schema.categories.parentId, parentId) : sql`${schema.categories.parentId} IS NULL`);
    if (isActive !== undefined) conditions.push(eq(schema.categories.isActive, isActive));

    const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

    const [data, totalResult] = await Promise.all([
      db.select().from(schema.categories).where(whereClause).orderBy(sortOrder === 'asc' ? schema.categories[sortBy] : desc(schema.categories[sortBy])).limit(limit).offset(offset),
      db.select({ count: count() }).from(schema.categories).where(whereClause)
    ]);

    const total = totalResult[0]?.count || 0;
    return { data: data.map(toCategoryResponse), pagination: { page, limit, total, totalPages: Math.ceil(total / limit) } };
  });

  app.get('/categories/tree', {
    schema: {
      response: { 200: z.array(categoryResponseSchema.extend({ children: z.array(z.any()).default([]) })) },
      tags: ['Catalog - Categories'],
      summary: 'Get category tree',
      security: [{ cookieAuth: [], apiKeyAuth: [] }]
    },
    preHandler: [app.requireScope('catalog:read')]
  }, async (request, reply) => {
    const categories = await db.select().from(schema.categories).where(eq(schema.categories.isActive, true)).orderBy(schema.categories.sortOrder);
    
    const map = new Map(categories.map(c => [c.id, { ...c, children: [] as any[] }]));
    const roots: any[] = [];
    
    for (const cat of categories) {
      const node = map.get(cat.id)!;
      if (cat.parentId && map.has(cat.parentId)) {
        map.get(cat.parentId)!.children.push(node);
      } else {
        roots.push(node);
      }
    }
    
    return roots.map(toCategoryTreeResponse);
  });

  app.get('/categories/:id', {
    schema: {
      params: categoryParamsSchema,
      response: { 200: categoryResponseSchema, 404: z.object({ error: z.string(), message: z.string() }) },
      tags: ['Catalog - Categories'],
      summary: 'Get category by ID',
      security: [{ cookieAuth: [], apiKeyAuth: [] }]
    },
    preHandler: [app.requireScope('catalog:read')]
  }, async (request, reply) => {
    const [category] = await db.select().from(schema.categories).where(eq(schema.categories.id, request.params.id)).limit(1);
    if (!category) return reply.code(404).send({ error: 'Not Found', message: 'Category not found' });
    return toCategoryResponse(category);
  });

  app.post('/categories', {
    schema: {
      body: createCategorySchema,
      response: { 201: categoryResponseSchema, 400: z.object({ error: z.string(), message: z.string(), details: z.array(z.object({ field: z.string(), message: z.string() })) }) },
      tags: ['Catalog - Categories'],
      summary: 'Create category',
      security: [{ cookieAuth: [], apiKeyAuth: [] }]
    },
    preHandler: [app.requireScope('catalog:write')]
  }, async (request, reply) => {
    const existing = await db.select().from(schema.categories).where(eq(schema.categories.slug, request.body.slug)).limit(1);
    if (existing.length > 0) return reply.code(400).send({ error: 'Validation Error', message: 'Slug already exists', details: [{ field: 'slug', message: 'Slug already exists' }] });

    if (request.body.parentId) {
      const [parent] = await db.select().from(schema.categories).where(eq(schema.categories.id, request.body.parentId)).limit(1);
      if (!parent) return reply.code(400).send({ error: 'Validation Error', message: 'Parent category not found', details: [{ field: 'parentId', message: 'Parent category not found' }] });
    }

    const [category] = await db.insert(schema.categories).values({
      ...request.body,
      createdBy: request.authUser!.id,
      updatedBy: request.authUser!.id
    }).returning();

    return reply.code(201).send(toCategoryResponse(category));
  });

  app.patch('/categories/:id', {
    schema: {
      params: categoryParamsSchema,
      body: updateCategorySchema,
      response: { 200: categoryResponseSchema, 404: z.object({ error: z.string(), message: z.string() }), 400: z.object({ error: z.string(), message: z.string(), details: z.array(z.object({ field: z.string(), message: z.string() })) }) },
      tags: ['Catalog - Categories'],
      summary: 'Update category',
      security: [{ cookieAuth: [], apiKeyAuth: [] }]
    },
    preHandler: [app.requireScope('catalog:write')]
  }, async (request, reply) => {
    const [category] = await db.select().from(schema.categories).where(eq(schema.categories.id, request.params.id)).limit(1);
    if (!category) return reply.code(404).send({ error: 'Not Found', message: 'Category not found' });

    if (request.body.slug && request.body.slug !== category.slug) {
      const existing = await db.select().from(schema.categories).where(eq(schema.categories.slug, request.body.slug)).limit(1);
      if (existing.length > 0) return reply.code(400).send({ error: 'Validation Error', message: 'Slug already exists', details: [{ field: 'slug', message: 'Slug already exists' }] });
    }

    if (request.body.parentId && request.body.parentId !== category.parentId) {
      if (request.body.parentId === request.params.id) {
        return reply.code(400).send({ error: 'Validation Error', message: 'Category cannot be its own parent', details: [{ field: 'parentId', message: 'Category cannot be its own parent' }] });
      }
      const [parent] = await db.select().from(schema.categories).where(eq(schema.categories.id, request.body.parentId)).limit(1);
      if (!parent) return reply.code(400).send({ error: 'Validation Error', message: 'Parent category not found', details: [{ field: 'parentId', message: 'Parent category not found' }] });
    }

    const [updated] = await db.update(schema.categories).set({
      ...request.body,
      updatedBy: request.authUser!.id,
      updatedAt: new Date()
    }).where(eq(schema.categories.id, request.params.id)).returning();

    return toCategoryResponse(updated);
  });

  app.delete('/categories/:id', {
    schema: {
      params: categoryParamsSchema,
      response: { 204: z.null(), 404: z.object({ error: z.string(), message: z.string() }), 400: z.object({ error: z.string(), message: z.string() }) },
      tags: ['Catalog - Categories'],
      summary: 'Delete category',
      security: [{ cookieAuth: [], apiKeyAuth: [] }]
    },
    preHandler: [app.requireScope('catalog:write')]
  }, async (request, reply) => {
    const children = await db.select().from(schema.categories).where(eq(schema.categories.parentId, request.params.id)).limit(1);
    if (children.length > 0) return reply.code(400).send({ error: 'Validation Error', message: 'Category has children, delete them first' });

    const products = await db.select().from(schema.products).where(eq(schema.products.categoryId, request.params.id)).limit(1);
    if (products.length > 0) return reply.code(400).send({ error: 'Validation Error', message: 'Category has products, reassign them first' });

    const result = await db.delete(schema.categories).where(eq(schema.categories.id, request.params.id)).returning();
    if (result.length === 0) return reply.code(404).send({ error: 'Not Found', message: 'Category not found' });
    return reply.code(204).send();
  });
};