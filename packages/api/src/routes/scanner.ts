// Barcode/GTIN scanner endpoint.
// Scanning a code (EAN/UPC/GTIN) returns almost nothing from the code itself
// (just a GS1 country prefix + check digit), so we enrich via Open Food Facts
// (free, no API key) and fall back to manual entry if the code is unknown.
//
// Flow:
// 1. Look up product by barcode in local DB.
// 2. If missing, query Open Food Facts for name/brand/image/quantity.
// 3. Create product if still missing (category "Sonstiges", unit "Stück").
// 4. Book +1 (or requested quantity) into stock at the default location.
// 5. Record a stock movement (receipt / purchase).
//
// Auth: cookie or API key, scope stock:write.
import { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { z } from 'zod';
import { pgPool } from '@homeerp/db-postgres';

const OPENFOODFACTS_URL = process.env.OPENFOODFACTS_BASE_URL ?? 'https://world.openfoodfacts.org';

const scanBodySchema = z.object({
  barcode: z.string().min(1).max(100).trim(),
  locationId: z.string().uuid().optional(),
  quantity: z.string().regex(/^\d+(\.\d{1,3})?$/).default('1'),
  unitId: z.string().uuid().optional()
});

const scanResponseSchema = z.object({
  product: z.object({
    id: z.string().uuid(),
    barcode: z.string(),
    name: z.string(),
    created: z.boolean()
  }),
  stock: z.object({
    id: z.string().uuid(),
    productId: z.string().uuid(),
    locationId: z.string().uuid(),
    quantity: z.string()
  }),
  movement: z.object({
    id: z.string().uuid(),
    type: z.string(),
    reason: z.string(),
    quantity: z.string()
  })
});

async function getDefaultIds() {
  const [loc] = await pgPool.query(
    'SELECT id FROM locations WHERE is_default = true AND is_active = true LIMIT 1'
  );
  if (!loc.rows[0]) throw new Error('No default location found. Create one in Settings first.');
  const locationId = loc.rows[0].id;

  const [unit] = await pgPool.query(
    "SELECT id FROM units WHERE is_base_unit = true AND is_active = true ORDER BY sort_order LIMIT 1"
  );
  if (!unit.rows[0]) throw new Error('No base unit found. Create one in Settings first.');
  const unitId = unit.rows[0].id;

  const [cat] = await pgPool.query(
    "SELECT id FROM categories WHERE slug = 'sonstiges' AND is_active = true LIMIT 1"
  );
  const categoryId = cat.rows[0]?.id ?? null;

  return { locationId, unitId, categoryId };
}

async function lookupOpenFoodFacts(barcode: string) {
  try {
    const res = await fetch(`${OPENFOODFACTS_URL}/api/v0/product/${barcode}.json`, {
      signal: AbortSignal.timeout(8000)
    });
    if (!res.ok) return null;
    const data: any = await res.json();
    if (data.status !== 1 || !data.product) return null;
    const p = data.product;
    return {
      name: p.product_name || p.product_name_de || p.product_name_en || null,
      brand: p.brands || null,
      quantity: p.quantity || null,
      imageUrl: p.image_url || p.image_front_url || null,
      categories: p.categories || null,
      metadata: { source: 'openfoodfacts', code: barcode }
    };
  } catch {
    return null;
  }
}

export const scannerRoutes: FastifyPluginAsyncZod = async (app) => {
  app.post('/scanner/scan', {
    schema: {
      body: scanBodySchema,
      response: {
        200: scanResponseSchema,
        400: z.object({ error: z.string(), message: z.string() }),
        401: z.object({ error: z.string(), code: z.string(), message: z.string() }),
        403: z.object({ error: z.string(), code: z.string(), message: z.string() })
      },
      tags: ['Scanner'],
      summary: 'Scan a barcode and book the product into stock',
      security: [{ cookieAuth: [] }, { apiKeyAuth: [] }]
    },
    preHandler: [app.requireScope('stock:write')]
  }, async (request, reply) => {
    const { barcode, locationId, quantity, unitId } = request.body;
    const createdBy = request.authUser?.id;

    if (!createdBy) {
      return reply.code(401).send({
        error: 'ERR_AUTH_REQUIRED',
        code: 'ERR_AUTH_REQUIRED',
        message: 'Authenticated user required'
      });
    }

    const { locationId: defaultLocationId, unitId: defaultUnitId, categoryId } = await getDefaultIds();
    const targetLocationId = locationId ?? defaultLocationId;
    const targetUnitId = unitId ?? defaultUnitId;

    // 1. Local product lookup
    const [existing] = await pgPool.query(
      'SELECT id, barcode, name, category_id, unit_id FROM products WHERE barcode = $1 LIMIT 1',
      [barcode]
    );

    let productId: string;
    let productCreated = false;
    let productName: string;

    if (existing.rows[0]) {
      productId = existing.rows[0].id;
      productName = existing.rows[0].name;
    } else {
      // 2. Enrich via Open Food Facts
      const enriched = await lookupOpenFoodFacts(barcode);
      productName = enriched?.name ?? `Produkt ${barcode}`;

      // 3. Create product
      const [inserted] = await pgPool.query(
        `INSERT INTO products (barcode, name, category_id, unit_id, metadata, created_by, updated_by, created_at, updated_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, NOW(), NOW())
         RETURNING id, barcode, name`,
        [barcode, productName, categoryId, targetUnitId,
          JSON.stringify(enriched ? {
            source: 'openfoodfacts',
            brand: enriched.brand,
            quantity: enriched.quantity,
            categories: enriched.categories,
            imageUrl: enriched.imageUrl
          } : { source: 'manual' }),
          createdBy, createdBy]
      );
      productId = inserted.rows[0].id;
      productCreated = true;
    }

    // 4. Book into stock at the target location (upsert: increment if exists)
    const [stockRow] = await pgPool.query(
      'SELECT id, quantity FROM stock WHERE product_id = $1 AND location_id = $2 LIMIT 1',
      [productId, targetLocationId]
    );

    const newQty = (parseFloat(stockRow.rows[0]?.quantity ?? '0') + parseFloat(quantity)).toFixed(3);
    let stockId: string;

    if (stockRow.rows[0]) {
      await pgPool.query(
        'UPDATE stock SET quantity = $1, available_quantity = $1, updated_at = NOW() WHERE id = $2',
        [newQty, stockRow.rows[0].id]
      );
      stockId = stockRow.rows[0].id;
    } else {
      const [inserted] = await pgPool.query(
        `INSERT INTO stock (product_id, location_id, unit_id, quantity, reserved_quantity, available_quantity, status, created_at, updated_at)
         VALUES ($1, $2, $3, $4, '0', $4, 'available', NOW(), NOW())
         RETURNING id`,
        [productId, targetLocationId, targetUnitId, newQty]
      );
      stockId = inserted.rows[0].id;
    }

    // 5. Record movement
    const [movement] = await pgPool.query(
      `INSERT INTO stock_movements (movement_number, type, reason, product_id, to_location_id, unit_id, quantity, notes, created_by, created_at)
       VALUES ($1, 'receipt', 'purchase', $2, $3, $4, $5, $6, $7, NOW())
       RETURNING id, type, reason, quantity`,
      [`SCN-${Date.now()}`, productId, targetLocationId, targetUnitId, quantity, `Barcode scan: ${barcode}`, createdBy]
    );

    return {
      product: {
        id: productId,
        barcode,
        name: productName,
        created: productCreated
      },
      stock: {
        id: stockId,
        productId,
        locationId: targetLocationId,
        quantity: newQty
      },
      movement: {
        id: movement.rows[0].id,
        type: movement.rows[0].type,
        reason: movement.rows[0].reason,
        quantity: movement.rows[0].quantity
      }
    };
  });
};
