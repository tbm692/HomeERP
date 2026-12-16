// type extensions in ./global.d.ts
import { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { z } from 'zod';
import { db, schema, eq, desc, and, ilike, or, count } from '@homeerp/db-postgres';
import bcrypt from 'bcryptjs';

const userParamsSchema = z.object({
  id: z.string().uuid()
});

const userQuerySchema = z.object({
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().positive().max(100).default(20),
  search: z.string().optional(),
  isActive: z.coerce.boolean().optional(),
  isAdmin: z.coerce.boolean().optional(),
  sortBy: z.enum(['createdAt', 'email', 'name', 'lastLoginAt']).default('createdAt'),
  sortOrder: z.enum(['asc', 'desc']).default('desc')
});

const createUserSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8).max(128),
  name: z.string().min(1).max(100),
  locale: z.string().max(10).optional(),
  timezone: z.string().max(50).optional(),
  isAdmin: z.boolean().default(false)
});

const updateUserSchema = z.object({
  name: z.string().min(1).max(100).optional(),
  locale: z.string().max(10).optional(),
  timezone: z.string().max(50).optional(),
  isActive: z.boolean().optional(),
  isAdmin: z.boolean().optional()
});

const changePasswordSchema = z.object({
  currentPassword: z.string().min(1),
  newPassword: z.string().min(8).max(128)
});

const userResponseSchema = z.object({
  id: z.string().uuid(),
  email: z.string().email(),
  name: z.string(),
  avatarUrl: z.string().nullable(),
  locale: z.string(),
  timezone: z.string(),
  isActive: z.boolean(),
  isAdmin: z.boolean(),
  lastLoginAt: z.string().nullable(),
  createdAt: z.string(),
  updatedAt: z.string()
});

const usersListResponseSchema = z.object({
  data: z.array(userResponseSchema),
  pagination: z.object({
    page: z.number(),
    limit: z.number(),
    total: z.number(),
    totalPages: z.number()
  })
});

function toUserResponse(user: any) {
  return {
    ...user,
    passwordHash: undefined,
    createdAt: user.createdAt?.toISOString?.() ?? user.createdAt,
    updatedAt: user.updatedAt?.toISOString?.() ?? user.updatedAt,
    lastLoginAt: user.lastLoginAt?.toISOString?.() ?? user.lastLoginAt,
  };
}

export const userRoutes: FastifyPluginAsyncZod = async (app) => {
  app.get('/users', {
    schema: {
      querystring: userQuerySchema,
      response: { 200: usersListResponseSchema },
      tags: ['Admin - Users'],
      summary: 'List users',
      security: [{ cookieAuth: [], apiKeyAuth: [] }]
    },
    preHandler: [app.requireScope('admin:read')]
  }, async (request, reply) => {
    const { page, limit, search, isActive, isAdmin, sortBy, sortOrder } = request.query;
    const offset = (page - 1) * limit;

    const conditions = [];
    if (search) {
      conditions.push(or(
        ilike(schema.users.email, `%${search}%`),
        ilike(schema.users.name, `%${search}%`)
      )!);
    }
    if (isActive !== undefined) conditions.push(eq(schema.users.isActive, isActive));
    if (isAdmin !== undefined) conditions.push(eq(schema.users.isAdmin, isAdmin));

    const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

    const [data, totalResult] = await Promise.all([
      db.select()
        .from(schema.users)
        .where(whereClause)
        .orderBy(sortOrder === 'asc' ? schema.users[sortBy] : desc(schema.users[sortBy]))
        .limit(limit)
        .offset(offset),
      db.select({ count: count() }).from(schema.users).where(whereClause)
    ]);

    const total = totalResult[0]?.count || 0;

    return {
      data: data.map(toUserResponse),
      pagination: { page, limit, total, totalPages: Math.ceil(total / limit) }
    };
  });

  app.get('/users/:id', {
    schema: {
      params: userParamsSchema,
      response: { 200: userResponseSchema, 404: z.object({ error: z.string(), code: z.string().optional(), message: z.string(), requestId: z.string().optional() }) },
      tags: ['Admin - Users'],
      summary: 'Get user by ID',
      security: [{ cookieAuth: [], apiKeyAuth: [] }]
    },
    preHandler: [app.requireScope('admin:read')]
  }, async (request, reply) => {
    const [user] = await db.select().from(schema.users).where(eq(schema.users.id, request.params.id)).limit(1);
    if (!user) return reply.code(404).send({ error: 'ERR_NOT_FOUND', code: 'ERR_NOT_FOUND', message: 'User not found' });
    return toUserResponse(user);
  });

  app.post('/users', {
    schema: {
      body: createUserSchema,
      response: { 201: userResponseSchema, 400: z.object({ error: z.string(), code: z.string().optional(), message: z.string(), details: z.array(z.object({ field: z.string(), message: z.string() })) }) },
      tags: ['Admin - Users'],
      summary: 'Create user',
      security: [{ cookieAuth: [], apiKeyAuth: [] }]
    },
    preHandler: [app.requireScope('admin:write')]
  }, async (request, reply) => {
    const existing = await db.select().from(schema.users).where(eq(schema.users.email, request.body.email)).limit(1);
    if (existing.length > 0) {
      return reply.code(400).send({ error: 'Validation Error', message: 'Email already exists', details: [{ field: 'email', message: 'Email already exists' }] });
    }

    const passwordHash = await bcrypt.hash(request.body.password, 12);
    const [user] = await db.insert(schema.users).values({
      email: request.body.email,
      passwordHash,
      name: request.body.name,
      locale: request.body.locale,
      timezone: request.body.timezone,
      isAdmin: request.body.isAdmin
    }).returning();

    return reply.code(201).send(toUserResponse(user));
  });

  app.patch('/users/:id', {
    schema: {
      params: userParamsSchema,
      body: updateUserSchema,
      response: { 200: userResponseSchema, 404: z.object({ error: z.string(), code: z.string().optional(), message: z.string(), requestId: z.string().optional() }) },
      tags: ['Admin - Users'],
      summary: 'Update user',
      security: [{ cookieAuth: [], apiKeyAuth: [] }]
    },
    preHandler: [app.requireScope('admin:write')]
  }, async (request, reply) => {
    const [user] = await db.select().from(schema.users).where(eq(schema.users.id, request.params.id)).limit(1);
    if (!user) return reply.code(404).send({ error: 'ERR_NOT_FOUND', code: 'ERR_NOT_FOUND', message: 'User not found' });

    const updateData: any = { ...request.body, updatedAt: new Date() };
    const [updated] = await db.update(schema.users).set(updateData).where(eq(schema.users.id, request.params.id)).returning();
    return toUserResponse(updated);
  });

  app.post('/users/:id/change-password', {
    schema: {
      params: userParamsSchema,
      body: changePasswordSchema,
      response: { 200: z.object({ success: z.boolean() }), 400: z.object({ error: z.string(), code: z.string().optional(), message: z.string(), requestId: z.string().optional() }), 404: z.object({ error: z.string(), code: z.string().optional(), message: z.string(), requestId: z.string().optional() }) },
      tags: ['Admin - Users'],
      summary: 'Change user password',
      security: [{ cookieAuth: [], apiKeyAuth: [] }]
    },
    preHandler: [app.requireScope('admin:write')]
  }, async (request, reply) => {
    const [user] = await db.select().from(schema.users).where(eq(schema.users.id, request.params.id)).limit(1);
    if (!user) return reply.code(404).send({ error: 'ERR_NOT_FOUND', code: 'ERR_NOT_FOUND', message: 'User not found' });

    const valid = await bcrypt.compare(request.body.currentPassword, user.passwordHash);
    if (!valid) return reply.code(400).send({ error: 'ERR_VALIDATION', code: 'ERR_VALIDATION', message: 'Current password is incorrect' });

    const passwordHash = await bcrypt.hash(request.body.newPassword, 12);
    await db.update(schema.users).set({ passwordHash, updatedAt: new Date() }).where(eq(schema.users.id, request.params.id));

    return { success: true };
  });

  app.delete('/users/:id', {
    schema: {
      params: userParamsSchema,
      response: { 204: z.null(), 404: z.object({ error: z.string(), code: z.string().optional(), message: z.string(), requestId: z.string().optional() }), 400: z.object({ error: z.string(), code: z.string().optional(), message: z.string(), requestId: z.string().optional() }) },
      tags: ['Admin - Users'],
      summary: 'Delete user',
      security: [{ cookieAuth: [], apiKeyAuth: [] }]
    },
    preHandler: [app.requireScope('admin:write')]
  }, async (request, reply) => {
    const [user] = await db.select().from(schema.users).where(eq(schema.users.id, request.params.id)).limit(1);
    if (!user) return reply.code(404).send({ error: 'ERR_NOT_FOUND', code: 'ERR_NOT_FOUND', message: 'User not found' });
    if (user.id === request.authUser?.id) return reply.code(400).send({ error: 'Validation Error', message: 'Cannot delete yourself' });

    await db.delete(schema.users).where(eq(schema.users.id, request.params.id));
    return reply.code(204).send();
  });
};