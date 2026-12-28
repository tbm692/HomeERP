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
import { randomUUID } from 'crypto';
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

const defaultLocationId = '00000000-0000-0000-0000-000000000001';
const defaultUnitId = '00000000-0000-0000-0000-000000000002';
const defaultCategoryId = '00000000-0000-0000-0000-000000000003';
const adminEmail = 'admin@example.com';

async function ensureDevSchema() {
  // pg-mem dev only creates login tables lazily; make sure the tables the
  // scanner need exist. Minimal column definitions (pg-mem does not support
  // defaults/constraints in CREATE TABLE yet) — idempotent and harmless on
  // real Postgres.
  await pgPool.query(`
    CREATE TABLE IF NOT EXISTS locations (
      id UUID PRIMARY KEY,
      code VARCHAR(50),
      name VARCHAR(100),
      type VARCHAR(20),
      is_active BOOLEAN,
      is_default BOOLEAN,
      created_by UUID,
      created_at TIMESTAMPTZ,
      updated_at TIMESTAMPTZ
    )`);
  await pgPool.query(`
    CREATE TABLE IF NOT EXISTS units (
      id UUID PRIMARY KEY,
      code VARCHAR(20),
      name VARCHAR(50),
      symbol VARCHAR(10),
      is_base_unit BOOLEAN,
      conversion_factor NUMERIC(15,6),
      is_active BOOLEAN,
      sort_order INTEGER,
      created_by UUID,
      created_at TIMESTAMPTZ,
      updated_at TIMESTAMPTZ
    )`);
  await pgPool.query(`
    CREATE TABLE IF NOT EXISTS categories (
      id UUID PRIMARY KEY,
      name VARCHAR(100),
      slug VARCHAR(120),
      is_active BOOLEAN,
      created_by UUID,
      created_at TIMESTAMPTZ,
      updated_at TIMESTAMPTZ
    )`);
  await pgPool.query(`
    CREATE TABLE IF NOT EXISTS products (
      id UUID PRIMARY KEY,
      barcode VARCHAR(100),
      name VARCHAR(200),
      description TEXT,
      category_id UUID,
      unit_id UUID,
      default_purchase_price NUMERIC(10,2),
      default_sales_price NUMERIC(10,2),
      tax_rate NUMERIC(5,2),
      min_stock_level INTEGER,
      max_stock_level INTEGER,
      status VARCHAR(20),
      image_url VARCHAR(500),
      metadata JSONB,
      created_by UUID,
      updated_by UUID,
      created_at TIMESTAMPTZ,
      updated_at TIMESTAMPTZ
    )`);
  await pgPool.query(`
    CREATE TABLE IF NOT EXISTS stock (
      id UUID PRIMARY KEY,
      product_id UUID,
      location_id UUID,
      unit_id UUID,
      batch_number VARCHAR(100),
      serial_number VARCHAR(100),
      quantity NUMERIC(15,3),
      reserved_quantity NUMERIC(15,3),
      available_quantity NUMERIC(15,3),
      status VARCHAR(20),
      expiry_date TIMESTAMPTZ,
      manufacture_date TIMESTAMPTZ,
      purchase_price NUMERIC(10,2),
      notes TEXT,
      metadata JSONB,
      last_counted_at TIMESTAMPTZ,
      counted_by UUID,
      created_at TIMESTAMPTZ,
      updated_at TIMESTAMPTZ
    )`);
  await pgPool.query(`
    CREATE TABLE IF NOT EXISTS stock_movements (
      id UUID PRIMARY KEY,
      movement_number VARCHAR(50),
      type VARCHAR(20),
      reason VARCHAR(30),
      product_id UUID,
      from_location_id UUID,
      to_location_id UUID,
      unit_id UUID,
      quantity NUMERIC(15,3),
      unit_cost NUMERIC(10,2),
      total_cost NUMERIC(12,2),
      batch_number VARCHAR(100),
      serial_number VARCHAR(100),
      expiry_date TIMESTAMPTZ,
      reference_type VARCHAR(50),
      reference_id UUID,
      receipt_id UUID,
      receipt_item_id UUID,
      notes TEXT,
      metadata JSONB,
      created_by UUID,
      created_at TIMESTAMPTZ
    )`);

  const adminResult = await pgPool.query('SELECT id FROM users WHERE email = $1 LIMIT 1', [adminEmail]);
  const createdBy = adminResult.rows[0]?.id ?? randomUUID();

  // Seed defaults only if absent
  await pgPool.query(
    `INSERT INTO locations (id, code, name, type, is_active, is_default, created_by, created_at, updated_at)
     SELECT $1, 'MAIN', 'Hauptlager', 'warehouse', true, true, $2, NOW(), NOW()
     WHERE NOT EXISTS (SELECT 1 FROM locations WHERE code = 'MAIN')`,
    [defaultLocationId, createdBy]
  );
  await pgPool.query(
    `INSERT INTO units (id, code, name, symbol, is_base_unit, conversion_factor, is_active, sort_order, created_by, created_at, updated_at)
     SELECT $1, 'ST', 'Stück', 'Stk', true, 1, true, 10, $2, NOW(), NOW()
     WHERE NOT EXISTS (SELECT 1 FROM units WHERE code = 'ST')`,
    [defaultUnitId, createdBy]
  );
  await pgPool.query(
    `INSERT INTO categories (id, name, slug, is_active, created_by, created_at, updated_at)
     SELECT $1, 'Sonstiges', 'sonstiges', true, $2, NOW(), NOW()
     WHERE NOT EXISTS (SELECT 1 FROM categories WHERE slug = 'sonstiges')`,
    [defaultCategoryId, createdBy]
  );
  return createdBy;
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
      categories: p.categories || null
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
    const authUser = request.authUser;

    if (!authUser) {
      return reply.code(401).send({
        error: 'ERR_AUTH_REQUIRED',
        code: 'ERR_AUTH_REQUIRED',
        message: 'Authenticated user required'
      });
    }

    const createdBy = await ensureDevSchema();
    const targetLocationId = locationId ?? defaultLocationId;
    const targetUnitId = unitId ?? defaultUnitId;

    // 1. Local product lookup
    const existingResult = await pgPool.query(
      'SELECT id, name FROM products WHERE barcode = $1 LIMIT 1',
      [barcode]
    );

    let productId: string;
    let productCreated = false;
    let productName: string;

    if (existingResult.rows[0]) {
      productId = existingResult.rows[0].id;
      productName = existingResult.rows[0].name;
    } else {
      // 2. Enrich via Open Food Facts
      const enriched = await lookupOpenFoodFacts(barcode);
      productName = enriched?.name ?? `Produkt ${barcode}`;

      // 3. Create product
      const productInsertResult = await pgPool.query(
        `INSERT INTO products (id, barcode, name, category_id, unit_id, metadata, created_by, updated_by, created_at, updated_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $7, NOW(), NOW())
         RETURNING id, barcode, name`,
        [randomUUID(), barcode, productName, defaultCategoryId, targetUnitId,
          JSON.stringify(enriched ? {
            source: 'openfoodfacts',
            brand: enriched.brand,
            quantity: enriched.quantity,
            categories: enriched.categories,
            imageUrl: enriched.imageUrl
          } : { source: 'manual' }),
          authUser.id]
      );
      productId = productInsertResult.rows[0].id;
      productCreated = true;
    }

    // 4. Book into stock at the target location (upsert: increment if exists)
    const stockResult = await pgPool.query(
      'SELECT id, quantity FROM stock WHERE product_id = $1 AND location_id = $2 LIMIT 1',
      [productId, targetLocationId]
    );

    const newQty = (parseFloat(stockResult.rows[0]?.quantity ?? '0') + parseFloat(quantity)).toFixed(3);
    const nowISO = new Date().toISOString();
    let stockId: string;

    if (stockResult.rows[0]) {
      await pgPool.query(
        'UPDATE stock SET quantity = $1, available_quantity = $1, updated_at = NOW() WHERE id = $2',
        [newQty, stockResult.rows[0].id]
      );
      stockId = stockResult.rows[0].id;
    } else {
      const stockInsertResult = await pgPool.query(
        `INSERT INTO stock (id, product_id, location_id, unit_id, quantity, reserved_quantity, available_quantity, status, created_at, updated_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
         RETURNING id`,
        [randomUUID(), productId, targetLocationId, targetUnitId, newQty, '0', '0', 'available', nowISO, nowISO]
      );
      stockId = stockInsertResult.rows[0].id;
    }

    // 5. Record movement
    const movementResult = await pgPool.query(
      `INSERT INTO stock_movements (id, movement_number, type, reason, product_id, to_location_id, unit_id, quantity, notes, created_by, created_at)
       VALUES ($1, $2, 'receipt', 'purchase', $3, $4, $5, $6, $7, $8, NOW())
       RETURNING id, type, reason, quantity`,
      [randomUUID(), `SCN-${Date.now()}`, productId, targetLocationId, targetUnitId, quantity, `Barcode scan: ${barcode}`, createdBy]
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
        id: movementResult.rows[0].id,
        type: movementResult.rows[0].type,
        reason: movementResult.rows[0].reason,
        quantity: String(movementResult.rows[0].quantity)
      }
    };
  });
};
