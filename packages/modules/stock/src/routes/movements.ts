// @ts-nocheck
// type extensions in ./global.d.ts
import { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { z } from 'zod';
import { db, schema, eq, desc, and, ilike, or, count, sql, gte, lte } from '@homeerp/db-postgres';

const movementParamsSchema = z.object({
  id: z.string().uuid()
});

const movementQuerySchema = z.object({
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().positive().max(100).default(20),
  productId: z.string().uuid().optional(),
  locationId: z.string().uuid().optional(),
  type: z.enum([
    'receipt', 'issue', 'transfer', 'adjustment', 'return',
    'writeoff', 'count', 'production', 'consumption'
  ]).optional(),
  reason: z.enum([
    'purchase', 'sale', 'transfer_in', 'transfer_out', 'inventory_adjustment',
    'damaged', 'expired', 'theft', 'production_input', 'production_output',
    'return_to_supplier', 'customer_return', 'initial_stock', 'correction', 'other'
  ]).optional(),
  dateFrom: z.string().datetime().optional(),
  dateTo: z.string().datetime().optional(),
  sortBy: z.enum(['createdAt', 'movementNumber', 'quantity']).default('createdAt'),
  sortOrder: z.enum(['asc', 'desc']).default('desc')
});

const createMovementSchema = z.object({
  movementNumber: z.string().min(1).max(50).optional(),
  type: z.enum([
    'receipt', 'issue', 'transfer', 'adjustment', 'return',
    'writeoff', 'count', 'production', 'consumption'
  ]),
  reason: z.enum([
    'purchase', 'sale', 'transfer_in', 'transfer_out', 'inventory_adjustment',
    'damaged', 'expired', 'theft', 'production_input', 'production_output',
    'return_to_supplier', 'customer_return', 'initial_stock', 'correction', 'other'
  ]),
  productId: z.string().uuid(),
  fromLocationId: z.string().uuid().optional(),
  toLocationId: z.string().uuid().optional(),
  unitId: z.string().uuid().optional(),
  quantity: z.string().regex(/^\d+(\.\d{1,3})?$/),
  unitCost: z.string().regex(/^\d+(\.\d{1,2})?$/).optional(),
  totalCost: z.string().regex(/^\d+(\.\d{1,2})?$/).optional(),
  batchNumber: z.string().max(100).optional(),
  serialNumber: z.string().max(100).optional(),
  expiryDate: z.string().datetime().optional(),
  notes: z.string().optional()
});

const movementResponseSchema = z.object({
  id: z.string().uuid(),
  movementNumber: z.string(),
  type: z.string(),
  reason: z.string(),
  productId: z.string().uuid(),
  fromLocationId: z.string().uuid().nullable(),
  toLocationId: z.string().uuid().nullable(),
  unitId: z.string().uuid().nullable(),
  quantity: z.string(),
  unitCost: z.string().nullable(),
  totalCost: z.string().nullable(),
  batchNumber: z.string().nullable(),
  serialNumber: z.string().nullable(),
  expiryDate: z.string().nullable(),
  referenceType: z.string().nullable(),
  referenceId: z.string().uuid().nullable(),
  receiptId: z.string().uuid().nullable(),
  receiptItemId: z.string().uuid().nullable(),
  notes: z.string().nullable(),
  createdBy: z.string().uuid(),
  createdAt: z.string()
});

const movementListResponseSchema = z.object({
  data: z.array(movementResponseSchema),
  pagination: z.object({
    page: z.number(),
    limit: z.number(),
    total: z.number(),
    totalPages: z.number()
  })
});

function toMovementResponse(movement: any) {
  return {
    ...movement,
    createdAt: movement.createdAt?.toISOString?.() ?? movement.createdAt,
    expiryDate: movement.expiryDate?.toISOString?.() ?? movement.expiryDate,
  };
}

export const movementRoutes: FastifyPluginAsyncZod = async (app) => {
  app.get('/movements', {
    schema: {
      querystring: movementQuerySchema,
      response: { 200: movementListResponseSchema },
      tags: ['Stock - Movements'],
      summary: 'List stock movements',
      security: [{ cookieAuth: [], apiKeyAuth: [] }]
    },
    preHandler: [app.requireScope('stock:read')]
  }, async (request, reply) => {
    const { page, limit, productId, locationId, type, reason, dateFrom, dateTo, sortBy, sortOrder } = request.query;
    const offset = (page - 1) * limit;

    const conditions = [];
    if (productId) conditions.push(eq(schema.stockMovements.productId, productId));
    if (locationId) {
      conditions.push(
        or(
          eq(schema.stockMovements.fromLocationId, locationId),
          eq(schema.stockMovements.toLocationId, locationId)
        )!
      );
    }
    if (type) conditions.push(eq(schema.stockMovements.type, type));
    if (reason) conditions.push(eq(schema.stockMovements.reason, reason));
    if (dateFrom) conditions.push(gte(schema.stockMovements.createdAt, new Date(dateFrom)));
    if (dateTo) conditions.push(lte(schema.stockMovements.createdAt, new Date(dateTo)));

    const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

    const orderByCol = schema.stockMovements[sortBy as keyof typeof schema.stockMovements] ?? schema.stockMovements.createdAt;
    const orderBy = sortOrder === 'asc' ? orderByCol : desc(orderByCol);

    const [data, totalResult] = await Promise.all([
      db.select()
        .from(schema.stockMovements)
        .leftJoin(schema.products, eq(schema.stockMovements.productId, schema.products.id))
        .leftJoin(schema.locations, eq(schema.stockMovements.fromLocationId, schema.locations.id))
        .leftJoin(schema.locations, eq(schema.stockMovements.toLocationId, schema.locations.id))
        .where(whereClause)
        .orderBy(sortOrder === 'asc' ? orderByCol : desc(orderByCol))
        .limit(limit)
        .offset(offset),
      db.select({ count: count() }).from(schema.stockMovements).where(whereClause)
    ]);

    const total = totalResult[0]?.count || 0;

    return {
      data: data.map(m => ({ ...toMovementResponse(m.stockMovements), productName: m.products?.name, fromLocationName: m.locations?.name, toLocationName: m.locations?.name })),
      pagination: { page, limit, total, totalPages: Math.ceil(total / limit) }
    };
  });

  app.get('/movements/:id', {
    schema: {
      params: movementParamsSchema,
      response: { 200: movementResponseSchema, 404: z.object({ error: z.string(), message: z.string() }) },
      tags: ['Stock - Movements'],
      summary: 'Get movement by ID',
      security: [{ cookieAuth: [], apiKeyAuth: [] }]
    },
    preHandler: [app.requireScope('stock:read')]
  }, async (request, reply) => {
    const [movement] = await db.select().from(schema.stockMovements).where(eq(schema.stockMovements.id, request.params.id)).limit(1);
    if (!movement) return reply.code(404).send({ error: 'Not Found', message: 'Movement not found' });
    return toMovementResponse(movement);
  });

  app.post('/movements', {
    schema: {
      body: createMovementSchema,
      response: { 201: movementResponseSchema, 400: z.object({ error: z.string(), message: z.string(), details: z.array(z.object({ field: z.string(), message: z.string() })) }) },
      tags: ['Stock - Movements'],
      summary: 'Create stock movement',
      security: [{ cookieAuth: [], apiKeyAuth: [] }]
    },
    preHandler: [app.requireScope('stock:write')]
  }, async (request, reply) => {
    const movementNumber = request.body.movementNumber || `MOV-${Date.now()}`;

    // Check if movement number exists
    const existing = await db.select().from(schema.stockMovements).where(eq(schema.stockMovements.movementNumber, movementNumber)).limit(1);
    if (existing.length > 0) {
      return reply.code(400).send({ error: 'Validation Error', message: 'Movement number already exists', details: [{ field: 'movementNumber', message: 'Movement number already exists' }] });
    }

    const [movement] = await db.insert(schema.stockMovements).values({
      ...request.body,
      movementNumber,
      quantity: request.body.quantity,
      unitCost: request.body.unitCost || null,
      totalCost: request.body.totalCost || null,
      createdBy: request.authUser!.id
    }).returning();

    return reply.code(201).send(toMovementResponse(movement));
  });
};