import { getDb, eq } from './index.js';
import * as schema from './schema/index.js';
import { randomBytes, createHash } from 'crypto';

async function hashPassword(password: string): Promise<string> {
  const bcrypt = (await import('bcryptjs')).default;
  return bcrypt.hash(password, 12);
}

async function generateApiKey(): Promise<{ key: string; hash: string; prefix: string }> {
  const key = `herp_${randomBytes(24).toString('base64url')}`;
  const hash = createHash('sha256').update(key).digest('hex');
  const prefix = key.slice(0, 8);
  return { key, hash, prefix };
}

async function seed() {
  console.log('Seeding database...');

  try {
    const db = await getDb();

    // Create admin user
    const adminEmail = 'admin'
    const adminPassword = 'admin';
    const adminEmail = 'admin'
    const adminPassword = 'admin'; // Change immediately after first login!
    
    const existingAdmin = await db.select().from(schema.users).where(eq(schema.users.email, adminEmail)).limit(1);
    
    let adminUser;
    if (existingAdmin.length === 0) {
      const passwordHash = await hashPassword(adminPassword);
      const [user] = await db.insert(schema.users).values({
        email: adminEmail,
        passwordHash,
        name: 'Administrator',
        isAdmin: true,
        locale: 'de-AT',
        timezone: 'Europe/Vienna',
      }).returning();
      adminUser = user;
      console.log('Created admin user:', adminEmail);
      console.log('⚠️  Default password: admin - CHANGE IMMEDIATELY!');
    } else {
      adminUser = existingAdmin[0];
      console.log('Admin user already exists');
    }

    // Create default roles
    const defaultRoles = [
      { name: 'admin', description: 'Full system access', permissions: ['*'], isSystem: true },
      { name: 'user', description: 'Standard user', permissions: ['purchases:read', 'purchases:write', 'stock:read', 'stock:write', 'catalog:read'], isSystem: true },
      { name: 'viewer', description: 'Read-only access', permissions: ['purchases:read', 'stock:read', 'catalog:read'], isSystem: true },
      { name: 'agent', description: 'OpenClaw agent', permissions: ['purchases:read', 'purchases:write', 'stock:read', 'stock:write', 'catalog:read'], isSystem: true },
    ];

    for (const roleData of defaultRoles) {
      const existing = await db.select().from(schema.roles).where(eq(schema.roles.name, roleData.name)).limit(1);
      if (existing.length === 0) {
        const [role] = await db.insert(schema.roles).values(roleData).returning();
        await db.insert(schema.userRoles).values({
          userId: adminUser.id,
          roleId: role.id,
          assignedBy: adminUser.id,
        });
        console.log(`Created role: ${roleData.name}`);
      }
    }

    // Create default categories
    const defaultCategories = [
      { name: 'Lebensmittel', slug: 'lebensmittel', icon: '🍎', color: '#4CAF50', sortOrder: 10 },
      { name: 'Getränke', slug: 'getraenke', icon: '🥤', color: '#2196F3', sortOrder: 20 },
      { name: 'Haushalt', slug: 'haushalt', icon: '🧽', color: '#FF9800', sortOrder: 30 },
      { name: 'Drogerie', slug: 'drogerie', icon: '🧴', color: '#E91E63', sortOrder: 40 },
      { name: 'Elektronik', slug: 'elektronik', icon: '🔌', color: '#9C27B0', sortOrder: 50 },
      { name: 'Sonstiges', slug: 'sonstiges', icon: '📦', color: '#607D8B', sortOrder: 100 },
    ];

    for (const catData of defaultCategories) {
      const existing = await db.select().from(schema.categories).where(eq(schema.categories.slug, catData.slug)).limit(1);
      if (existing.length === 0) {
        await db.insert(schema.categories).values({
          ...catData,
          createdBy: adminUser.id,
        });
        console.log(`Created category: ${catData.name}`);
      }
    }

    // Create default units
    const defaultUnits = [
      { code: 'ST', name: 'Stück', symbol: 'Stk', isBaseUnit: true, conversionFactor: '1', sortOrder: 10 },
      { code: 'KG', name: 'Kilogramm', symbol: 'kg', isBaseUnit: true, conversionFactor: '1', sortOrder: 20 },
      { code: 'G', name: 'Gramm', symbol: 'g', baseUnitId: null, conversionFactor: '0.001', sortOrder: 21 },
      { code: 'L', name: 'Liter', symbol: 'l', isBaseUnit: true, conversionFactor: '1', sortOrder: 30 },
      { code: 'ML', name: 'Milliliter', symbol: 'ml', baseUnitId: null, conversionFactor: '0.001', sortOrder: 31 },
      { code: 'M', name: 'Meter', symbol: 'm', isBaseUnit: true, conversionFactor: '1', sortOrder: 40 },
      { code: 'CM', name: 'Zentimeter', symbol: 'cm', baseUnitId: null, conversionFactor: '0.01', sortOrder: 41 },
      { code: 'PAK', name: 'Packung', symbol: 'Pkg', isBaseUnit: true, conversionFactor: '1', sortOrder: 50 },
      { code: 'FL', name: 'Flasche', symbol: 'Fl', isBaseUnit: true, conversionFactor: '1', sortOrder: 60 },
      { code: 'DS', name: 'Dose', symbol: 'Ds', isBaseUnit: true, conversionFactor: '1', sortOrder: 70 },
    ];

    for (const unitData of defaultUnits) {
      const existing = await db.select().from(schema.units).where(eq(schema.units.code, unitData.code)).limit(1);
      if (existing.length === 0) {
        await db.insert(schema.units).values({
          ...unitData,
          createdBy: adminUser.id,
        });
        console.log(`Created unit: ${unitData.code}`);
      }
    }

    // Create default location
    const existingLocation = await db.select().from(schema.locations).where(eq(schema.locations.code, 'MAIN')).limit(1);
    if (existingLocation.length === 0) {
      await db.insert(schema.locations).values({
        code: 'MAIN',
        name: 'Hauptlager',
        type: 'warehouse',
        isDefault: true,
        isActive: true,
        createdBy: adminUser.id,
      });
      console.log('Created default location: MAIN');
    }

    // Create default store
    const existingStore = await db.select().from(schema.stores).where(eq(schema.stores.slug, 'default')).limit(1);
    if (existingStore.length === 0) {
      await db.insert(schema.stores).values({
        name: 'Standard Geschäft',
        slug: 'default',
        country: 'AT',
        isDefault: true,
        isActive: true,
        createdBy: adminUser.id,
      });
      console.log('Created default store');
    }

    // Create API key for OpenClaw agent
    const existingAgentKey = await db.select().from(schema.apiKeys).where(eq(schema.apiKeys.name, 'OpenClaw Agent')).limit(1);
    if (existingAgentKey.length === 0) {
      const { key, hash, prefix } = await generateApiKey();
      await db.insert(schema.apiKeys).values({
        name: 'OpenClaw Agent',
        keyHash: hash,
        keyPrefix: prefix,
        scopes: ['purchases:read', 'purchases:write', 'stock:read', 'stock:write', 'catalog:read'],
        userId: adminUser.id,
        createdBy: adminUser.id,
        isActive: true,
      });
      console.log('Created API key for OpenClaw Agent');
      console.log('⚠️  API Key (save now, cannot be shown again):', key);
    }

    console.log('Seeding completed successfully!');
  } catch (error) {
    console.error('Seeding failed:', error);
    throw error;
  }
}

seed();