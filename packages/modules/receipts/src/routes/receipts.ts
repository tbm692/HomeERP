// @ts-nocheck
// type extensions in ./global.d.ts
import { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { z } from 'zod';
import { db, schema, eq, desc, and, ilike, or, count, gte, lte, sql } from '@homeerp/db-postgres';

const receiptParamsSchema = z.object({
  id: z.string().uuid()
});

const receiptQuerySchema = z.object({
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().positive().max(100).default(20),
  storeId: z.string().uuid().optional(),
  status: z.enum(['draft', 'completed', 'cancelled', 'returned']).optional(),
  dateFrom: z.string().datetime().optional(),
  dateTo: z.string().datetime().optional(),
  search: z.string().optional(),
  sortBy: z.enum(['purchaseDate', 'totalAmount', 'receiptNumber', 'createdAt']).default('purchaseDate'),
  sortOrder: z.enum(['asc', 'desc']).default('desc')
});

const createReceiptSchema = z.object({
  receiptNumber: z.string().min(1).max(50).optional(),
  storeId: z.string().uuid().optional(),
  status: z.enum(['draft', 'completed', 'cancelled', 'returned']).default('draft'),
  purchaseDate: z.string().datetime(),
  totalAmount: z.string().regex(/^\d+(\.\d{1,2})?$/),
  taxAmount: z.string().regex(/^\d+(\.\d{1,2})?$/).default('0'),
  discountAmount: z.string().regex(/^\d+(\.\d{1,2})?$/).default('0'),
  paymentMethod: z.enum(['cash', 'card', 'mobile', 'voucher', 'other']).default('cash'),
  currency: z.string().length(3).default('EUR'),
  exchangeRate: z.string().regex(/^\d+(\.\d{1,6})?$/).default('1'),
  notes: z.string().optional(),
  ocrText: z.string().optional(),
  ocrConfidence: z.string().regex(/^\d+(\.\d{1,2})?$/).optional(),
  imageUrls: z.array(z.string().url()).default([]),
  items: z.array(z.object({
    productId: z.string().uuid().optional(),
    unitId: z.string().uuid().optional(),
    lineNumber: z.number().int().positive(),
    name: z.string().min(1).max(200),
    description: z.string().optional(),
    quantity: z.string().regex(/^\d+(\.\d{1,3})?$/),
    unitPrice: z.string().regex(/^\d+(\.\d{1,2})?$/),
    totalPrice: z.string().regex(/^\d+(\.\d{1,2})?$/),
    taxRate: z.string().regex(/^\d+(\.\d{1,2})?$/).default('20.00'),
    taxAmount: z.string().regex(/^\d+(\.\d{1,2})?$/).default('0'),
    discountAmount: z.string().regex(/^\d+(\.\d{1,2})?$/).default('0'),
    discountPercent: z.string().regex(/^\d+(\.\d{1,2})?$/).default('0'),
    status: z.enum(['normal', 'discounted', 'returned', 'free']).default('normal')
  })).default([])
});

const updateReceiptSchema = z.object({
  storeId: z.string().uuid().nullable().optional(),
  status: z.enum(['draft', 'completed', 'cancelled', 'returned']).optional(),
  purchaseDate: z.string().datetime().optional(),
  totalAmount: z.string().regex(/^\d+(\.\d{1,2})?$/).optional(),
  taxAmount: z.string().regex(/^\d+(\.\d{1,2})?$/).optional(),
  discountAmount: z.string().regex(/^\d+(\.\d{1,2})?$/).optional(),
  paymentMethod: z.enum(['cash', 'card', 'mobile', 'voucher', 'other']).optional(),
  currency: z.string().length(3).optional(),
  exchangeRate: z.string().regex(/^\d+(\.\d{1,6})?$/).optional(),
  notes: z.string().nullable().optional(),
  ocrText: z.string().nullable().optional(),
  ocrConfidence: z.string().regex(/^\d+(\.\d{1,2})?$/).nullable().optional(),
  imageUrls: z.array(z.string().url()).optional()
});

const receiptItemParamsSchema = z.object({
  id: z.string().uuid()
});

const createReceiptItemSchema = z.object({
  receiptId: z.string().uuid(),
  productId: z.string().uuid().optional(),
  unitId: z.string().uuid().optional(),
  lineNumber: z.number().int().positive(),
  name: z.string().min(1).max(200),
  description: z.string().optional(),
  quantity: z.string().regex(/^\d+(\.\d{1,3})?$/),
  unitPrice: z.string().regex(/^\d+(\.\d{1,2})?$/),
  totalPrice: z.string().regex(/^\d+(\.\d{1,2})?$/),
  taxRate: z.string().regex(/^\d+(\.\d{1,2})?$/).default('20.00'),
  taxAmount: z.string().regex(/^\d+(\.\d{1,2})?$/).default('0'),
  discountAmount: z.string().regex(/^\d+(\.\d{1,2})?$/).default('0'),
  discountPercent: z.string().regex(/^\d+(\.\d{1,2})?$/).default('0'),
  status: z.enum(['normal', 'discounted', 'returned', 'free']).default('normal')
});

const updateReceiptItemSchema = z.object({
  productId: z.string().uuid().nullable().optional(),
  unitId: z.string().uuid().nullable().optional(),
  lineNumber: z.number().int().positive().optional(),
  name: z.string().min(1).max(200).optional(),
  description: z.string().nullable().optional(),
  quantity: z.string().regex(/^\d+(\.\d{1,3})?$/).optional(),
  unitPrice: z.string().regex(/^\d+(\.\d{1,2})?$/).optional(),
  totalPrice: z.string().regex(/^\d+(\.\d{1,2})?$/).optional(),
  taxRate: z.string().regex(/^\d+(\.\d{1,2})?$/).optional(),
  taxAmount: z.string().regex(/^\d+(\.\d{1,2})?$/).optional(),
  discountAmount: z.string().regex(/^\d+(\.\d{1,2})?$/).optional(),
  discountPercent: z.string().regex(/^\d+(\.\d{1,2})?$/).optional(),
  status: z.enum(['normal', 'discounted', 'returned', 'free']).optional()
});

const receiptResponseSchema = z.object({
  id: z.string().uuid(),
  receiptNumber: z.string(),
  storeId: z.string().uuid().nullable(),
  status: z.enum(['draft', 'completed', 'cancelled', 'returned']),
  purchaseDate: z.string(),
  totalAmount: z.string(),
  taxAmount: z.string(),
  discountAmount: z.string(),
  paymentMethod: z.string(),
  currency: z.string(),
  exchangeRate: z.string(),
  notes: z.string().nullable(),
  ocrText: z.string().nullable(),
  ocrConfidence: z.string().nullable(),
  imageUrls: z.array(z.string()),
  createdBy: z.string().uuid(),
  updatedBy: z.string().uuid().nullable(),
  createdAt: z.string(),
  updatedAt: z.string()
});

const receiptListResponseSchema = z.object({
  data: z.array(receiptResponseSchema),
  pagination: z.object({
    page: z.number(),
    limit: z.number(),
    total: z.number(),
    totalPages: z.number()
  })
});

const receiptItemResponseSchema = z.object({
  id: z.string().uuid(),
  receiptId: z.string().uuid(),
  productId: z.string().uuid().nullable(),
  unitId: z.string().uuid().nullable(),
  lineNumber: z.number(),
  name: z.string(),
  description: z.string().nullable(),
  quantity: z.string(),
  unitPrice: z.string(),
  totalPrice: z.string(),
  taxRate: z.string(),
  taxAmount: z.string(),
  discountAmount: z.string(),
  discountPercent: z.string(),
  status: z.string(),
  createdAt: z.string(),
  updatedAt: z.string()
});

const receiptWithItemsSchema = receiptResponseSchema.extend({
  items: z.array(receiptItemResponseSchema)
});

function toReceiptResponse(receipt: { createdAt?: Date | string; updatedAt?: Date | string; purchaseDate?: Date | string; [key: string]: any }): z.infer<typeof receiptResponseSchema> {
  return {
    ...receipt,
    createdAt: receipt.createdAt?.toISOString?.() ?? receipt.createdAt,
    updatedAt: receipt.updatedAt?.toISOString?.() ?? receipt.updatedAt,
    purchaseDate: receipt.purchaseDate?.toISOString?.() ?? receipt.purchaseDate,
  };
}

function toReceiptItemResponse(item: { createdAt?: Date | string; updatedAt?: Date | string; [key: string]: any }): z.infer<typeof receiptItemResponseSchema> {
  return {
    ...item,
    createdAt: item.createdAt?.toISOString?.() ?? item.createdAt,
    updatedAt: item.updatedAt?.toISOString?.() ?? item.updatedAt,
  };
}

export const receiptRoutes: FastifyPluginAsyncZod = async (app) => {
  app.get('/receipts', {
    schema: {
      querystring: receiptQuerySchema,
      response: { 200: receiptListResponseSchema },
      tags: ['Receipts'],
      summary: 'List receipts',
      security: [{ cookieAuth: [], apiKeyAuth: [] }]
    },
    preHandler: [app.requireScope('receipts:read')]
  }, async (request, reply) => {
    const { page, limit, storeId, status, dateFrom, dateTo, search, sortBy, sortOrder } = request.query;
    const offset = (page - 1) * limit;

    const conditions = [];
    if (storeId) conditions.push(eq(schema.receipts.storeId, storeId));
    if (status) conditions.push(eq(schema.receipts.status, status));
    if (dateFrom) conditions.push(gte(schema.receipts.purchaseDate, new Date(dateFrom)));
    if (dateTo) conditions.push(lte(schema.receipts.purchaseDate, new Date(dateTo)));
    if (search) {
      conditions.push(ilike(schema.receipts.receiptNumber, `%${search}%`));
    }

    const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

    const [data, totalResult] = await Promise.all([
      db.select({
        ...schema.receipts,
        storeName: schema.stores.name
      })
        .from(schema.receipts)
        .leftJoin(schema.stores, eq(schema.receipts.storeId, schema.stores.id))
        .where(whereClause)
        .orderBy(sortOrder === 'asc' ? schema.receipts[sortBy] : desc(schema.receipts[sortBy]))
        .limit(limit)
        .offset(offset),
      db.select({ count: count() }).from(schema.receipts).where(whereClause)
    ]);

    const total = totalResult[0]?.count || 0;

    return {
      data: data.map(r => ({ ...toReceiptResponse(r.receipts), storeName: r.storeName })),
      pagination: { page, limit, total, totalPages: Math.ceil(total / limit) }
    };
  });

  app.get('/receipts/:id', {
    schema: {
      params: receiptParamsSchema,
      response: { 200: receiptWithItemsSchema, 404: z.object({ error: z.string(), message: z.string() }) },
      tags: ['Receipts'],
      summary: 'Get receipt with items',
      security: [{ cookieAuth: [], apiKeyAuth: [] }]
    },
    preHandler: [app.requireScope('receipts:read')]
  }, async (request, reply) => {
    const [receipt] = await db.select().from(schema.receipts).where(eq(schema.receipts.id, request.params.id)).limit(1);
    if (!receipt) return reply.code(404).send({ error: 'Not Found', message: 'Receipt not found' });

    const items = await db.select().from(schema.receiptItems).where(eq(schema.receiptItems.receiptId, receipt.id)).orderBy(schema.receiptItems.lineNumber);

    return { ...toReceiptResponse(receipt), items: items.map(toReceiptItemResponse) };
  });

  app.post('/receipts', {
    schema: {
      body: createReceiptSchema,
      response: { 201: receiptWithItemsSchema, 400: z.object({ error: z.string(), message: z.string(), details: z.array(z.object({ field: z.string(), message: z.string() })) }) },
      tags: ['Receipts'],
      summary: 'Create receipt with items',
      security: [{ cookieAuth: [], apiKeyAuth: [] }]
    },
    preHandler: [app.requireScope('receipts:write')]
  }, async (request, reply) => {
    const receiptNumber = request.body.receiptNumber || `REC-${Date.now()}`;

    const existing = await db.select().from(schema.receipts).where(eq(schema.receipts.receiptNumber, receiptNumber)).limit(1);
    if (existing.length > 0) {
      return reply.code(400).send({ error: 'Validation Error', message: 'Receipt number already exists', details: [{ field: 'receiptNumber', message: 'Receipt number already exists' }] });
    }

    const { items, ...receiptData } = request.body;

    const [receipt] = await db.insert(schema.receipts).values({
      ...receiptData,
      receiptNumber,
      purchaseDate: new Date(receiptData.purchaseDate),
      createdBy: request.authUser!.id
    }).returning();

    // Create items
    const createdItems = [];
    for (const item of items) {
      const { receiptId: _, ...itemData } = item;
      const [created] = await db.insert(schema.receiptItems).values({
        ...itemData,
        receiptId: receipt.id,
        quantity: itemData.quantity,
        unitPrice: itemData.unitPrice,
        totalPrice: itemData.totalPrice,
        taxRate: itemData.taxRate,
        taxAmount: itemData.taxAmount,
        discountAmount: itemData.discountAmount,
        discountPercent: itemData.discountPercent
      }).returning();
      createdItems.push(created);
    }

    // If completed, create stock movements
    if (receiptData.status === 'completed') {
      for (const item of createdItems) {
        const product = item.productId ? await db.select().from(schema.products).where(eq(schema.products.id, item.productId)).limit(1) : null;
        
        await db.insert(schema.stockMovements).values({
          movementNumber: `RCV-${receipt.receiptNumber}-${item.lineNumber}`,
          type: 'receipt',
          reason: 'purchase',
          productId: item.productId || product?.[0]?.id || '',
          toLocationId: receipt.storeId || null,
          quantity: item.quantity,
          unitCost: item.unitPrice,
          totalCost: item.totalPrice,
          batchNumber: null,
          receiptId: receipt.id,
          receiptItemId: item.id,
          notes: `Receipt: ${receipt.receiptNumber}`,
          createdBy: request.authUser!.id
        });

        // Update stock
        if (item.productId && receipt.storeId) {
          const [existingStock] = await db.select()
            .from(schema.stock)
            .where(
              and(
                eq(schema.stock.productId, item.productId),
                eq(schema.stock.locationId, receipt.storeId!)
              )
            )
            .limit(1);

          if (existingStock.length > 0) {
            await db.update(schema.stock)
              .set({
                quantity: sql`${schema.stock.quantity} + ${item.quantity}`,
                updatedAt: new Date()
              })
              .where(eq(schema.stock.id, existingStock[0].id));
          } else {
            await db.insert(schema.stock).values({
              productId: item.productId,
              locationId: receipt.storeId!,
              quantity: item.quantity,
              status: 'available'
            });
          }
        }
      }
    }

    return { ...toReceiptResponse(receipt), items: createdItems.map(toReceiptItemResponse) } as z.infer<typeof receiptWithItemsSchema>;
  });

  app.patch('/receipts/:id', {
    schema: {
      params: receiptParamsSchema,
      body: updateReceiptSchema,
      response: { 200: receiptResponseSchema, 404: z.object({ error: z.string(), message: z.string() }) },
      tags: ['Receipts'],
      summary: 'Update receipt',
      security: [{ cookieAuth: [], apiKeyAuth: [] }]
    },
    preHandler: [app.requireScope('receipts:write')]
  }, async (request, reply) => {
    const [receipt] = await db.select().from(schema.receipts).where(eq(schema.receipts.id, request.params.id)).limit(1);
    if (!receipt) return reply.code(404).send({ error: 'Not Found', message: 'Receipt not found' });

    const updateData: any = { ...request.body, updatedAt: new Date(), updatedBy: request.authUser!.id };
    if (updateData.purchaseDate) updateData.purchaseDate = new Date(updateData.purchaseDate);

    const [updated] = await db.update(schema.receipts).set(updateData).where(eq(schema.receipts.id, request.params.id)).returning();
    return toReceiptResponse(updated) as z.infer<typeof receiptResponseSchema>;
  });

  app.post('/receipts/:id/complete', {
    schema: {
      params: receiptParamsSchema,
      response: { 200: receiptResponseSchema, 400: z.object({ error: z.string(), message: z.string() }), 404: z.object({ error: z.string(), message: z.string() }) },
      tags: ['Receipts'],
      summary: 'Complete receipt (create stock movements)',
      security: [{ cookieAuth: [], apiKeyAuth: [] }]
    },
    preHandler: [app.requireScope('receipts:write')]
  }, async (request, reply) => {
    const [receipt] = await db.select().from(schema.receipts).where(eq(schema.receipts.id, request.params.id)).limit(1);
    if (!receipt) return reply.code(404).send({ error: 'Not Found', message: 'Receipt not found' });
    if (receipt.status === 'completed') return reply.code(400).send({ error: 'Validation Error', message: 'Receipt already completed' });

    const items = await db.select().from(schema.receiptItems).where(eq(schema.receiptItems.receiptId, receipt.id));

    for (const item of items) {
      await db.insert(schema.stockMovements).values({
        movementNumber: `RCV-${receipt.receiptNumber}-${item.lineNumber}`,
        type: 'receipt',
        reason: 'purchase',
        productId: item.productId || '',
        toLocationId: receipt.storeId || null,
        quantity: item.quantity,
        unitCost: item.unitPrice,
        totalCost: item.totalPrice,
        receiptId: receipt.id,
        receiptItemId: item.id,
        notes: `Receipt: ${receipt.receiptNumber}`,
        createdBy: request.authUser!.id
      });

      if (item.productId && receipt.storeId) {
        const [existingStock] = await db.select()
          .from(schema.stock)
          .where(
            and(
              eq(schema.stock.productId, item.productId),
              eq(schema.stock.locationId, receipt.storeId!)
            )
          )
          .limit(1);

        if (existingStock.length > 0) {
          await db.update(schema.stock)
            .set({
              quantity: sql`${schema.stock.quantity} + ${item.quantity}`,
              updatedAt: new Date()
            })
            .where(eq(schema.stock.id, existingStock[0].id));
        } else {
          await db.insert(schema.stock).values({
            productId: item.productId,
            locationId: receipt.storeId!,
            quantity: item.quantity,
            status: 'available'
          });
        }
      }
    }

    const [updated] = await db.update(schema.receipts)
      .set({ status: 'completed', updatedAt: new Date(), updatedBy: request.authUser!.id })
      .where(eq(schema.receipts.id, request.params.id))
      .returning();

    return toReceiptResponse(updated) as z.infer<typeof receiptResponseSchema>;
  });

  app.delete('/receipts/:id', {
    schema: {
      params: receiptParamsSchema,
      response: { 204: z.null(), 404: z.object({ error: z.string(), message: z.string() }), 400: z.object({ error: z.string(), message: z.string() }) },
      tags: ['Receipts'],
      summary: 'Delete receipt',
      security: [{ cookieAuth: [], apiKeyAuth: [] }]
    },
    preHandler: [app.requireScope('receipts:write')]
  }, async (request, reply) => {
    const [receipt] = await db.select().from(schema.receipts).where(eq(schema.receipts.id, request.params.id)).limit(1);
    if (!receipt) return reply.code(404).send({ error: 'Not Found', message: 'Receipt not found' });
    if (receipt.status === 'completed') {
      return reply.code(400).send({ error: 'Validation Error', message: 'Cannot delete completed receipt' });
    }

    await db.delete(schema.receiptItems).where(eq(schema.receiptItems.receiptId, request.params.id));
    await db.delete(schema.receipts).where(eq(schema.receipts.id, request.params.id));
    return reply.code(204).send();
  });

  // Receipt items sub-routes
  app.get('/receipts/:receiptId/items', {
    schema: {
      params: z.object({ receiptId: z.string().uuid() }),
      response: { 200: z.array(receiptItemResponseSchema) },
      tags: ['Receipts - Items'],
      summary: 'List receipt items',
      security: [{ cookieAuth: [], apiKeyAuth: [] }]
    },
    preHandler: [app.requireScope('receipts:read')]
  }, async (request, reply) => {
    const items = await db.select().from(schema.receiptItems).where(eq(schema.receiptItems.receiptId, request.params.receiptId)).orderBy(schema.receiptItems.lineNumber);
    return items.map(toReceiptItemResponse);
  });

  app.post('/receipts/:receiptId/items', {
    schema: {
      params: z.object({ receiptId: z.string().uuid() }),
      body: createReceiptItemSchema.omit({ receiptId: true }),
      response: { 201: receiptItemResponseSchema, 400: z.object({ error: z.string(), message: z.string(), details: z.array(z.object({ field: z.string(), message: z.string() })) }) },
      tags: ['Receipts - Items'],
      summary: 'Add item to receipt',
      security: [{ cookieAuth: [], apiKeyAuth: [] }]
    },
    preHandler: [app.requireScope('receipts:write')]
  }, async (request, reply) => {
    const [receipt] = await db.select().from(schema.receipts).where(eq(schema.receipts.id, request.params.receiptId)).limit(1);
    if (!receipt) return reply.code(404).send({ error: 'Not Found', message: 'Receipt not found' });
    if (receipt.status !== 'draft') return reply.code(400).send({ error: 'Validation Error', message: 'Can only add items to draft receipts' });

    const maxLine = await db.select({ max: sql<number>`COALESCE(MAX(${schema.receiptItems.lineNumber}), 0)` })
      .from(schema.receiptItems)
      .where(eq(schema.receiptItems.receiptId, request.params.receiptId));

    const [item] = await db.insert(schema.receiptItems).values({
      ...request.body,
      receiptId: request.params.receiptId,
      lineNumber: maxLine[0].max + 1,
      quantity: request.body.quantity,
      unitPrice: request.body.unitPrice,
      totalPrice: request.body.totalPrice,
      taxRate: request.body.taxRate,
      taxAmount: request.body.taxAmount,
      discountAmount: request.body.discountAmount,
      discountPercent: request.body.discountPercent
    }).returning();

    return reply.code(201).send(item);
  });

  app.patch('/receipts/:receiptId/items/:id', {
    schema: {
      params: z.object({ receiptId: z.string().uuid(), id: z.string().uuid() }),
      body: updateReceiptItemSchema,
      response: { 200: receiptItemResponseSchema, 404: z.object({ error: z.string(), message: z.string() }) },
      tags: ['Receipts - Items'],
      summary: 'Update receipt item',
      security: [{ cookieAuth: [], apiKeyAuth: [] }]
    },
    preHandler: [app.requireScope('receipts:write')]
  }, async (request, reply) => {
    const [item] = await db.select()
      .from(schema.receiptItems)
      .where(
        and(
          eq(schema.receiptItems.id, request.params.id),
          eq(schema.receiptItems.receiptId, request.params.receiptId)
        )
      )
      .limit(1);
    if (!item) return reply.code(404).send({ error: 'Not Found', message: 'Receipt item not found' });

    const [receipt] = await db.select().from(schema.receipts).where(eq(schema.receipts.id, request.params.receiptId)).limit(1);
    if (receipt?.status !== 'draft') return reply.code(400).send({ error: 'Validation Error', message: 'Can only update items in draft receipts' });

    const updateData: any = { ...request.body, updatedAt: new Date() };
    const [updated] = await db.update(schema.receiptItems).set(updateData).where(eq(schema.receiptItems.id, request.params.id)).returning();
    return toReceiptItemResponse(updated);
  });

  app.delete('/receipts/:receiptId/items/:id', {
    schema: {
      params: z.object({ receiptId: z.string().uuid(), id: z.string().uuid() }),
      response: { 204: z.null(), 404: z.object({ error: z.string(), message: z.string() }), 400: z.object({ error: z.string(), message: z.string() }) },
      tags: ['Receipts - Items'],
      summary: 'Delete receipt item',
      security: [{ cookieAuth: [], apiKeyAuth: [] }]
    },
    preHandler: [app.requireScope('receipts:write')]
  }, async (request, reply) => {
    const [item] = await db.select()
      .from(schema.receiptItems)
      .where(
        and(
          eq(schema.receiptItems.id, request.params.id),
          eq(schema.receiptItems.receiptId, request.params.receiptId)
        )
      )
      .limit(1);
    if (!item) return reply.code(404).send({ error: 'Not Found', message: 'Receipt item not found' });

    const [receipt] = await db.select().from(schema.receipts).where(eq(schema.receipts.id, request.params.receiptId)).limit(1);
    if (receipt?.status !== 'draft') return reply.code(400).send({ error: 'Validation Error', message: 'Can only delete items in draft receipts' });

    await db.delete(schema.receiptItems).where(eq(schema.receiptItems.id, request.params.id));
    return reply.code(204).send();
  });
};