// @ts-nocheck
// type extensions in ./global.d.ts
import { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { z } from 'zod';
import { db, schema, eq, desc, and, ilike, or, count, sql, gte, lte, isNull } from '@homeerp/db-postgres';

const stockParamsSchema = z.object({
  id: z.string().uuid()
});

const stockQuerySchema = z.object({
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().positive().max(100).default(20),
  search: z.string().optional(),
  productId: z.string().uuid().optional(),
  locationId: z.string().uuid().optional(),
  status: z.enum(['available', 'reserved', 'damaged', 'expired', 'quarantine']).optional(),
  lowStock: z.coerce.boolean().optional(),
  expiringSoon: z.coerce.boolean().optional(),
  sortBy: z.enum(['quantity', 'expiryDate', 'lastCountedAt', 'createdAt']).default('createdAt'),
  sortOrder: z.enum(['asc', 'desc']).default('desc')
});

const createStockSchema = z.object({
  productId: z.string().uuid(),
  locationId: z.string().uuid(),
  unitId: z.string().uuid().optional(),
  batchNumber: z.string().max(100).optional(),
  serialNumber: z.string().max(100).optional(),
  quantity: z.string().regex(/^\d+(\.\d{1,3})?$/),
  status: z.enum(['available', 'reserved', 'damaged', 'expired', 'quarantine']).default('available'),
  expiryDate: z.string().datetime().optional(),
  manufactureDate: z.string().datetime().optional(),
  purchasePrice: z.string().regex(/^\d+(\.\d{1,2})?$/).optional(),
  notes: z.string().optional()
});

const updateStockSchema = z.object({
  quantity: z.string().regex(/^\d+(\.\d{1,3})?$/).optional(),
  reservedQuantity: z.string().regex(/^\d+(\.\d{1,3})?$/).optional(),
  status: z.enum(['available', 'reserved', 'damaged', 'expired', 'quarantine']).optional(),
  expiryDate: z.string().datetime().nullable().optional(),
  manufactureDate: z.string().datetime().nullable().optional(),
  purchasePrice: z.string().regex(/^\d+(\.\d{1,2})?$/).nullable().optional(),
  notes: z.string().nullable().optional(),
  lastCountedAt: z.string().datetime().nullable().optional()
});

const adjustStockSchema = z.object({
  adjustment: z.string().regex(/^-?\d+(\.\d{1,3})?$/),
  reason: z.string().min(1).max(200),
  batchNumber: z.string().max(100).optional(),
  notes: z.string().optional()
});

const countStockSchema = z.object({
  countedQuantity: z.string().regex(/^\d+(\.\d{1,3})?$/),
  batchNumber: z.string().max(100).optional(),
  notes: z.string().optional()
});

const stockResponseSchema = z.object({
  id: z.string().uuid(),
  productId: z.string().uuid(),
  locationId: z.string().uuid(),
  unitId: z.string().uuid().nullable(),
  batchNumber: z.string().nullable(),
  serialNumber: z.string().nullable(),
  quantity: z.string(),
  reservedQuantity: z.string(),
  availableQuantity: z.string(),
  status: z.enum(['available', 'reserved', 'damaged', 'expired', 'quarantine']),
  expiryDate: z.string().nullable(),
  manufactureDate: z.string().nullable(),
  purchasePrice: z.string().nullable(),
  notes: z.string().nullable(),
  lastCountedAt: z.string().nullable(),
  countedBy: z.string().uuid().nullable(),
  createdAt: z.string(),
  updatedAt: z.string()
});

const stockListResponseSchema = z.object({
  data: z.array(stockResponseSchema),
  pagination: z.object({
    page: z.number(),
    limit: z.number(),
    total: z.number(),
    totalPages: z.number()
  })
});

const stockSummarySchema = z.object({
  totalProducts: z.coerce.number(),
  totalQuantity: z.string(),
  totalValue: z.string(),
  lowStockCount: z.coerce.number(),
  expiredCount: z.coerce.number(),
  expiringSoonCount: z.coerce.number()
});

function toStockResponse(stock: any) {
  return {
    ...stock,
    createdAt: stock.createdAt?.toISOString?.() ?? stock.createdAt,
    updatedAt: stock.updatedAt?.toISOString?.() ?? stock.updatedAt,
    expiryDate: stock.expiryDate?.toISOString?.() ?? stock.expiryDate,
    manufactureDate: stock.manufactureDate?.toISOString?.() ?? stock.manufactureDate,
    lastCountedAt: stock.lastCountedAt?.toISOString?.() ?? stock.lastCountedAt,
  };
}

export const stockRoutes: FastifyPluginAsyncZod = async (app) => {
  app.get('/stock', {
    schema: {
      querystring: stockQuerySchema,
      response: { 200: stockListResponseSchema },
      tags: ['Stock'],
      summary: 'List stock items',
      security: [{ cookieAuth: [], apiKeyAuth: [] }]
    },
    preHandler: [app.requireScope('stock:read')]
  }, async (request, reply) => {
    const { page, limit, search, productId, locationId, status, lowStock, expiringSoon, sortBy, sortOrder } = request.query;
    const offset = (page - 1) * limit;

    const conditions = [];
    if (search) {
      conditions.push(or(
        ilike(schema.products.name, `%${search}%`),
        ilike(schema.stock.batchNumber, `%${search}%`)
      )!);
    }
    if (productId) conditions.push(eq(schema.stock.productId, productId));
    if (locationId) conditions.push(eq(schema.stock.locationId, locationId));
    if (status) conditions.push(eq(schema.stock.status, status));
    if (lowStock) {
      conditions.push(sql`${schema.stock.quantity} - ${schema.stock.reservedQuantity} <= ${schema.products.minStockLevel}`);
    }
    if (expiringSoon) {
      const thirtyDaysFromNow = new Date();
      thirtyDaysFromNow.setDate(thirtyDaysFromNow.getDate() + 30);
      conditions.push(
        and(
          isNull(schema.stock.expiryDate),
          lte(schema.stock.expiryDate, thirtyDaysFromNow)
        )!
      );
    }

    const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

    const orderByCol = schema.stock[sortBy as keyof typeof schema.stock] ?? schema.stock.createdAt;
    const orderBy = sortOrder === 'asc' ? orderByCol : desc(orderByCol);

    const [data, totalResult] = await Promise.all([
      db.select()
        .from(schema.stock)
        .leftJoin(schema.products, eq(schema.stock.productId, schema.products.id))
        .leftJoin(schema.locations, eq(schema.stock.locationId, schema.locations.id))
        .where(whereClause)
        .orderBy(sortOrder === 'asc' ? schema.stock[sortBy as keyof typeof schema.stock] ?? schema.stock.createdAt : desc(schema.stock[sortBy as keyof typeof schema.stock] ?? schema.stock.createdAt))
        .limit(limit)
        .offset(offset),
      db.select({ count: count() }).from(schema.stock).where(whereClause)
    ]);

    const total = totalResult[0]?.count || 0;

    return {
      data: data.map(s => ({ ...toStockResponse(s.stock), productName: s.products?.name, productSku: s.products?.sku, locationName: s.locations?.name })),
      pagination: { page, limit, total, totalPages: Math.ceil(total / limit) }
    };
  });

  app.get('/stock/summary', {
    schema: {
      response: { 200: stockSummarySchema },
      tags: ['Stock'],
      summary: 'Get stock summary',
      security: [{ cookieAuth: [], apiKeyAuth: [] }]
    },
    preHandler: [app.requireScope('stock:read')]
  }, async (request, reply) => {
    const [summary] = await db.select({
      totalProducts: count(schema.stock.id),
      totalQuantity: sql<string>`COALESCE(SUM(${schema.stock.quantity}), 0)::text`,
      totalValue: sql<string>`COALESCE(SUM(${schema.stock.quantity} * ${schema.stock.purchasePrice}), 0)::text`,
      lowStockCount: sql<string>`COUNT(*) FILTER (WHERE ${schema.stock.quantity} - ${schema.stock.reservedQuantity} <= ${schema.products.minStockLevel})::text`,
      expiredCount: sql<string>`COUNT(*) FILTER (WHERE ${schema.stock.expiryDate} IS NOT NULL AND ${schema.stock.expiryDate} < NOW())::text`,
      expiringSoonCount: sql<string>`COUNT(*) FILTER (WHERE ${schema.stock.expiryDate} IS NOT NULL AND ${schema.stock.expiryDate} BETWEEN NOW() AND NOW() + INTERVAL '30 days')::text`
    })
      .from(schema.stock)
      .leftJoin(schema.products, eq(schema.stock.productId, schema.products.id));

    return {
      totalProducts: Number(summary.totalProducts),
      totalQuantity: String(summary.totalQuantity),
      totalValue: String(summary.totalValue),
      lowStockCount: Number(summary.lowStockCount),
      expiredCount: Number(summary.expiredCount),
      expiringSoonCount: Number(summary.expiringSoonCount)
    };
  });

  app.get('/stock/:id', {
    schema: {
      params: stockParamsSchema,
      response: { 200: stockResponseSchema, 404: z.object({ error: z.string(), message: z.string() }) },
      tags: ['Stock'],
      summary: 'Get stock item by ID',
      security: [{ cookieAuth: [], apiKeyAuth: [] }]
    },
    preHandler: [app.requireScope('stock:read')]
  }, async (request, reply) => {
    const [item] = await db.select().from(schema.stock).where(eq(schema.stock.id, request.params.id)).limit(1);
    if (!item) return reply.code(404).send({ error: 'Not Found', message: 'Stock item not found' });
    return toStockResponse(item);
  });

  app.post('/stock', {
    schema: {
      body: createStockSchema,
      response: { 201: stockResponseSchema, 400: z.object({ error: z.string(), message: z.string(), details: z.array(z.object({ field: z.string(), message: z.string() })) }) },
      tags: ['Stock'],
      summary: 'Create stock item',
      security: [{ cookieAuth: [], apiKeyAuth: [] }]
    },
    preHandler: [app.requireScope('stock:write')]
  }, async (request, reply) => {
    const existing = await db.select()
      .from(schema.stock)
      .where(
        and(
          eq(schema.stock.productId, request.body.productId),
          eq(schema.stock.locationId, request.body.locationId),
          eq(schema.stock.batchNumber, request.body.batchNumber || '')
        )
      )
      .limit(1);
    
    if (existing.length > 0) {
      return reply.code(400).send({ 
        error: 'Validation Error', 
        message: 'Stock item for this product/location/batch already exists',
        details: [{ field: 'batchNumber', message: 'Batch already exists at this location' }]
      });
    }

    const quantity = request.body.quantity;
    const reservedQuantity = '0';
    const availableQuantity = (parseFloat(quantity) - parseFloat(reservedQuantity)).toFixed(3);

    const [item] = await db.insert(schema.stock).values({
      productId: request.body.productId,
      locationId: request.body.locationId,
      unitId: request.body.unitId ?? null,
      batchNumber: request.body.batchNumber ?? null,
      serialNumber: request.body.serialNumber ?? null,
      quantity,
      reservedQuantity,
      availableQuantity,
      status: request.body.status ?? 'available',
      expiryDate: request.body.expiryDate ?? null,
      manufactureDate: request.body.manufactureDate ?? null,
      purchasePrice: request.body.purchasePrice ?? null,
      notes: request.body.notes ?? null
    } as any).returning();

    return reply.code(201).send(toStockResponse(item));
  });

  app.patch('/stock/:id', {
    schema: {
      params: stockParamsSchema,
      body: updateStockSchema,
      response: { 200: stockResponseSchema, 404: z.object({ error: z.string(), message: z.string() }) },
      tags: ['Stock'],
      summary: 'Update stock item',
      security: [{ cookieAuth: [], apiKeyAuth: [] }]
    },
    preHandler: [app.requireScope('stock:write')]
  }, async (request, reply) => {
    const [item] = await db.select().from(schema.stock).where(eq(schema.stock.id, request.params.id)).limit(1);
    if (!item) return reply.code(404).send({ error: 'Not Found', message: 'Stock item not found' });

    const updateData: any = { ...request.body, updatedAt: new Date() };
    if (updateData.quantity !== undefined || updateData.reservedQuantity !== undefined) {
      const qty = updateData.quantity ?? item.quantity;
      const reserved = updateData.reservedQuantity ?? item.reservedQuantity;
      updateData.availableQuantity = (parseFloat(qty) - parseFloat(reserved)).toFixed(3);
    }
    const [updated] = await db.update(schema.stock).set(updateData).where(eq(schema.stock.id, request.params.id)).returning();
    return toStockResponse(updated);
  });

  app.post('/stock/:id/adjust', {
    schema: {
      params: stockParamsSchema,
      body: adjustStockSchema,
      response: { 200: stockResponseSchema, 400: z.object({ error: z.string(), message: z.string() }), 404: z.object({ error: z.string(), message: z.string() }) },
      tags: ['Stock'],
      summary: 'Adjust stock quantity',
      security: [{ cookieAuth: [], apiKeyAuth: [] }]
    },
    preHandler: [app.requireScope('stock:write')]
  }, async (request, reply) => {
    const [item] = await db.select().from(schema.stock).where(eq(schema.stock.id, request.params.id)).limit(1);
    if (!item) return reply.code(404).send({ error: 'Not Found', message: 'Stock item not found' });

    const adjustment = parseFloat(request.body.adjustment);
    const newQuantity = parseFloat(item.quantity) + adjustment;
    
    if (newQuantity < 0) {
      return reply.code(400).send({ error: 'Validation Error', message: 'Insufficient stock for adjustment' });
    }

    const newQty = newQuantity.toFixed(3);
    const newReserved = item.reservedQuantity;
    const newAvailable = (newQuantity - parseFloat(newReserved)).toFixed(3);

    const [updated] = await db.update(schema.stock)
      .set({ 
        quantity: newQty,
        availableQuantity: newAvailable,
        updatedAt: new Date()
      })
      .where(eq(schema.stock.id, request.params.id))
      .returning();

    // Create movement record
    await db.insert(schema.stockMovements).values({
      movementNumber: `ADJ-${Date.now()}`,
      type: 'adjustment',
      reason: 'inventory_adjustment',
      productId: item.productId,
      fromLocationId: adjustment < 0 ? item.locationId : null,
      toLocationId: adjustment > 0 ? item.locationId : null,
      quantity: Math.abs(adjustment).toFixed(3),
      batchNumber: request.body.batchNumber || item.batchNumber,
      notes: request.body.notes || `Adjustment: ${request.body.reason}`,
      createdBy: request.authUser!.id
    });

    return toStockResponse(updated);
  });

  app.post('/stock/:id/count', {
    schema: {
      params: stockParamsSchema,
      body: countStockSchema,
      response: { 200: stockResponseSchema, 404: z.object({ error: z.string(), message: z.string() }) },
      tags: ['Stock'],
      summary: 'Record stock count',
      security: [{ cookieAuth: [], apiKeyAuth: [] }]
    },
    preHandler: [app.requireScope('stock:write')]
  }, async (request, reply) => {
    const [item] = await db.select().from(schema.stock).where(eq(schema.stock.id, request.params.id)).limit(1);
    if (!item) return reply.code(404).send({ error: 'Not Found', message: 'Stock item not found' });

    const countedQuantity = parseFloat(request.body.countedQuantity);
    const difference = countedQuantity - parseFloat(item.quantity);

    const newQty = countedQuantity.toFixed(3);
    const newReserved = item.reservedQuantity;
    const newAvailable = (countedQuantity - parseFloat(newReserved)).toFixed(3);

    const [updated] = await db.update(schema.stock)
      .set({ 
        quantity: newQty,
        availableQuantity: newAvailable,
        lastCountedAt: new Date(),
        countedBy: request.authUser!.id,
        updatedAt: new Date()
      })
      .where(eq(schema.stock.id, request.params.id))
      .returning();

    if (difference !== 0) {
      await db.insert(schema.stockMovements).values({
        movementNumber: `CNT-${Date.now()}`,
        type: 'count',
        reason: 'inventory_adjustment',
        productId: item.productId,
        fromLocationId: difference < 0 ? item.locationId : null,
        toLocationId: difference > 0 ? item.locationId : null,
        quantity: Math.abs(difference).toFixed(3),
        batchNumber: request.body.batchNumber || item.batchNumber,
        notes: request.body.notes || `Stock count: ${difference > 0 ? '+' : ''}${difference}`,
        createdBy: request.authUser!.id
      });
    }

    return toStockResponse(updated);
  });

  app.delete('/stock/:id', {
    schema: {
      params: stockParamsSchema,
      response: { 204: z.null(), 404: z.object({ error: z.string(), message: z.string() }), 400: z.object({ error: z.string(), message: z.string() }) },
      tags: ['Stock'],
      summary: 'Delete stock item',
      security: [{ cookieAuth: [], apiKeyAuth: [] }]
    },
    preHandler: [app.requireScope('stock:write')]
  }, async (request, reply) => {
    const [item] = await db.select().from(schema.stock).where(eq(schema.stock.id, request.params.id)).limit(1);
    if (!item) return reply.code(404).send({ error: 'Not Found', message: 'Stock item not found' });
    if (parseFloat(item.quantity) > 0) {
      return reply.code(400).send({ error: 'Validation Error', message: 'Cannot delete stock with remaining quantity' });
    }

    await db.delete(schema.stock).where(eq(schema.stock.id, request.params.id));
    return reply.code(204).send();
  });
};