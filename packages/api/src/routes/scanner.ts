// Barcode/GTIN scanner endpoint.
// Scanning a code (EAN/UPC/GTIN) returns almost nothing from the code itself
// (just a GS1 country prefix + check digit), so we enrich via Open Food Facts
// (free, no API key) and fall back to manual entry if the code is unknown.
//
// Flow:
// 1. POST /scanner/lookup — read-only: find product by barcode or enrich from Open Food Facts.
//    Returns product info incl. nutrition per 100g (sugar/salt/fat/…) and current stock qty.
//    Does NOT write anything to the database.
// 2. POST /scanner/confirm — only writes when action is 'purchase':
//    create product (if missing, with nutrition + custom fields stored in metadata)
//    and book +quantity into stock, record movement.
//    action 'discard' writes nothing (e.g. we already have it at home or it's too sugary).
//
// Auth: cookie or API key, scope stock:write.
import { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { z } from 'zod';
import { randomUUID } from 'crypto';
import { pgPool } from '@homeerp/db-postgres';

const OPENFOODFACTS_URL = process.env.OPENFOODFACTS_BASE_URL ?? 'https://world.openfoodfacts.org';

// --- nutrition extraction from Open Food Facts nutriments -------------------
function extractNutrition(nutriments: any = {}) {
  const get = (key: string) => {
    const v = nutriments[key];
    if (v === null || v === undefined || v === '') return null;
    const n = Number(v);
    return Number.isFinite(n) ? n : null;
  };
  return {
    sugar_per_100g: get('sugars_100g') ?? get('sugar_100g'),
    salt_per_100g: get('salt_100g'),
    fat_per_100g: get('fat_100g'),
    saturated_fat_per_100g: get('saturated-fat_100g'),
    carbohydrates_per_100g: get('carbohydrates_100g'),
    proteins_per_100g: get('proteins_100g'),
    energy_kcal_per_100g: get('energy-kcal_100g'),
    fiber_per_100g: get('fiber_100g'),
  };
}

// --- JSONB metadata helpers ------------------------------------------------
function parseMetadata(value: any) {
  if (!value) return {};
  if (typeof value === 'string') {
    try { return JSON.parse(value); } catch { return {}; }
  }
  return value;
}

// --- Open Food Facts enrichment (read-only) --------------------------------
const lookupBodySchema = z.object({
  barcode: z.string().min(1).max(100).trim(),
});

const lookupResponseSchema = z.object({
  exists: z.boolean(),
  barcode: z.string(),
  name: z.string(),
  brand: z.string().nullable(),
  imageUrl: z.string().nullable(),
  quantity: z.string().nullable(),
  categories: z.string().nullable(),
  nutrition: z.object({
    sugar_per_100g: z.number().nullable(),
    salt_per_100g: z.number().nullable(),
    fat_per_100g: z.number().nullable(),
    saturated_fat_per_100g: z.number().nullable(),
    carbohydrates_per_100g: z.number().nullable(),
    proteins_per_100g: z.number().nullable(),
    energy_kcal_per_100g: z.number().nullable(),
    fiber_per_100g: z.number().nullable(),
  }).nullable(),
  stock_quantity: z.number().default(0),
  customFields: z.record(z.string(), z.string()).nullable(),
});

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
      nutrition: extractNutrition(p.nutriments ?? {}),
    };
  } catch {
    return null;
  }
}

// --- confirm endpoint schemas ----------------------------------------------
const confirmBodySchema = z.object({
  barcode: z.string().min(1).max(100).trim(),
  locationId: z.string().uuid().optional(),
  quantity: z.string().regex(/^\d+(\.\d{1,3})?$/).default('1'),
  unitId: z.string().uuid().optional(),
  action: z.enum(['purchase', 'discard']),
  customFields: z.record(z.string(), z.string()).default({}),
});

const confirmResponseSchema = z.object({
  action: z.enum(['purchase', 'discard']),
  product: z.object({
    id: z.string().uuid(),
    barcode: z.string(),
    name: z.string()
  }).nullable(),
  stock: z.object({
    id: z.string().uuid(),
    productId: z.string().uuid(),
    locationId: z.string().uuid(),
    quantity: z.string()
  }).nullable(),
  movement: z.object({
    id: z.string().uuid(),
    type: z.string(),
    reason: z.string(),
    quantity: z.string()
  }).nullable(),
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
      id UUID,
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
      id UUID,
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
      id UUID,
      name VARCHAR(100),
      slug VARCHAR(120),
      is_active BOOLEAN,
      created_by UUID,
      created_at TIMESTAMPTZ,
      updated_at TIMESTAMPTZ
    )`);
  await pgPool.query(`
    CREATE TABLE IF NOT EXISTS products (
      id UUID,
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
      id UUID,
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
      id UUID,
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

export const scannerRoutes: FastifyPluginAsyncZod = async (app) => {
  // 1. LOOKUP — read-only, nothing written to the database.
  app.post('/scanner/lookup', {
    schema: {
      body: lookupBodySchema,
      response: { 200: lookupResponseSchema },
      tags: ['Scanner'],
      summary: 'Look up product by barcode without writing anything',
      security: [{ cookieAuth: [] }, { apiKeyAuth: [] }]
    },
    preHandler: [app.requireScope('stock:write')]
  }, async (request, reply) => {
    const { barcode } = request.body;
    await ensureDevSchema();

    // 1a. Local product lookup
    const existing = await pgPool.query(
      'SELECT id, barcode, name, metadata FROM products WHERE barcode = $1 LIMIT 1',
      [barcode]
    );

    if (existing.rows[0]) {
      const row = existing.rows[0];
      const meta = parseMetadata(row.metadata);
      const nutr = meta.nutrition ?? {};
      // Current stock quantity across all locations
      const stockResult = await pgPool.query(
        'SELECT quantity FROM stock WHERE product_id = $1',
        [row.id]
      );
      let stockQty = 0;
      for (const s of stockResult.rows) {
        stockQty += Number(s.quantity ?? 0);
      }
      // customFields: meta entries excluding known OFF-derived keys
      const KNOWN = ['source','brand','quantity','categories','imageUrl','nutrition'];
      const customFields: Record<string, string> = {};
      for (const [k, v] of Object.entries(meta)) {
        if (!KNOWN.includes(k) && typeof v === 'string') customFields[k] = v;
      }
      return {
        exists: true,
        barcode,
        name: row.name,
        brand: meta.brand ?? null,
        imageUrl: meta.imageUrl ?? null,
        quantity: meta.quantity ?? null,
        categories: meta.categories ?? null,
        nutrition: {
          sugar_per_100g: nutr.sugar_per_100g ?? null,
          salt_per_100g: nutr.salt_per_100g ?? null,
          fat_per_100g: nutr.fat_per_100g ?? null,
          saturated_fat_per_100g: nutr.saturated_fat_per_100g ?? null,
          carbohydrates_per_100g: nutr.carbohydrates_per_100g ?? null,
          proteins_per_100g: nutr.proteins_per_100g ?? null,
          energy_kcal_per_100g: nutr.energy_kcal_per_100g ?? null,
          fiber_per_100g: nutr.fiber_per_100g ?? null,
        },
        stock_quantity: stockQty,
        customFields,
      };
    }

    // 1b. Not local — enrich via Open Food Facts (read-only, no writes)
    const enriched = await lookupOpenFoodFacts(barcode);
    if (!enriched) {
      return {
        exists: false,
        barcode,
        name: `Produkt ${barcode}`,
        brand: null,
        imageUrl: null,
        quantity: null,
        categories: null,
        nutrition: null,
        stock_quantity: 0,
        customFields: {},
      };
    }

    return {
      exists: false,
      barcode,
      name: enriched.name ?? `Produkt ${barcode}`,
      brand: enriched.brand ?? null,
      imageUrl: enriched.imageUrl ?? null,
      quantity: enriched.quantity ?? null,
      categories: enriched.categories ?? null,
      nutrition: enriched.nutrition ?? null,
      stock_quantity: 0,
      customFields: {},
    };
  });

  // 2. CONFIRM — only writes on 'purchase'; 'discard' writes nothing.
  app.post('/scanner/confirm', {
    schema: {
      body: confirmBodySchema,
      response: { 200: confirmResponseSchema },
      tags: ['Scanner'],
      summary: 'Confirm (purchase) or discard a scanned product',
      security: [{ cookieAuth: [] }, { apiKeyAuth: [] }]
    },
    preHandler: [app.requireScope('stock:write')]
  }, async (request, reply) => {
    const { barcode, locationId, quantity, unitId, action, customFields } = request.body;
    const authUser = request.authUser;

    if (!authUser) {
      return reply.code(401).send({
        error: 'ERR_AUTH_REQUIRED',
        code: 'ERR_AUTH_REQUIRED',
        message: 'Authenticated user required'
      });
    }

    await ensureDevSchema();
    const targetLocationId = locationId ?? defaultLocationId;
    const targetUnitId = unitId ?? defaultUnitId;

    if (action === 'discard') {
      return { action: 'discard', product: null, stock: null, movement: null };
    }

    // action === 'purchase'
    // Find or create product
    const existing = await pgPool.query(
      'SELECT id, name FROM products WHERE barcode = $1 LIMIT 1',
      [barcode]
    );
    let productId: string;
    let productName: string;
    let enriched: any = null;
    if (existing.rows[0]) {
      productId = existing.rows[0].id;
      productName = existing.rows[0].name;
    } else {
      enriched = await lookupOpenFoodFacts(barcode);
      const meta: any = {
        source: 'openfoodfacts',
        brand: enriched?.brand ?? null,
        quantity: enriched?.quantity ?? null,
        categories: enriched?.categories ?? null,
        imageUrl: enriched?.imageUrl ?? null,
        nutrition: enriched?.nutrition ?? null,
        ...customFields,
      };
      const productInsertResult = await pgPool.query(
        `INSERT INTO products (id, barcode, name, category_id, unit_id, metadata, created_by, updated_by, created_at, updated_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $7, NOW(), NOW())
         RETURNING id, barcode, name`,
        [randomUUID(), barcode, enriched?.name ?? `Produkt ${barcode}`, defaultCategoryId, targetUnitId,
          JSON.stringify(meta), authUser.id]
      );
      productId = productInsertResult.rows[0].id;
      productName = productInsertResult.rows[0].name;
    }

    // Book into stock at the target location (upsert: increment if exists)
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

    // Record movement
    const movementResult = await pgPool.query(
      `INSERT INTO stock_movements (id, movement_number, type, reason, product_id, to_location_id, unit_id, quantity, notes, created_by, created_at)
       VALUES ($1, $2, 'receipt', 'purchase', $3, $4, $5, $6, $7, $8, NOW())
       RETURNING id, type, reason, quantity`,
      [randomUUID(), `SCN-${Date.now()}`, productId, targetLocationId, targetUnitId, quantity, `Barcode scan: ${barcode}`, authUser.id]
    );

    return {
      action: 'purchase',
      product: { id: productId, barcode, name: productName },
      stock: { id: stockId, productId, locationId: targetLocationId, quantity: newQty },
      movement: {
        id: movementResult.rows[0].id,
        type: movementResult.rows[0].type,
        reason: movementResult.rows[0].reason,
        quantity: String(movementResult.rows[0].quantity),
      },
    };
  });
};
