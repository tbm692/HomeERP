// type extensions in ./global.d.ts
import { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { z } from 'zod';
import { db, schema, eq, desc, and, ilike, count } from '@homeerp/db-postgres';

const roleParamsSchema = z.object({
  id: z.string().uuid()
});

const roleQuerySchema = z.object({
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().positive().max(100).default(20),
  search: z.string().optional(),
  isSystem: z.coerce.boolean().optional(),
  sortBy: z.enum(['createdAt', 'name']).default('createdAt'),
  sortOrder: z.enum(['asc', 'desc']).default('desc')
});

const createRoleSchema = z.object({
  name: z.string().min(1).max(50).regex(/^[a-z_]+$/),
  description: z.string().optional(),
  permissions: z.array(z.string()).default([])
});

const updateRoleSchema = z.object({
  description: z.string().optional(),
  permissions: z.array(z.string()).optional()
});

const assignRoleSchema = z.object({
  userId: z.string().uuid(),
  roleId: z.string().uuid()
});

const roleResponseSchema = z.object({
  id: z.string().uuid(),
  name: z.string(),
  description: z.string().nullable(),
  permissions: z.array(z.string()),
  isSystem: z.boolean(),
  createdAt: z.string(),
  updatedAt: z.string()
});

const rolesListResponseSchema = z.object({
  data: z.array(roleResponseSchema),
  pagination: z.object({ page: z.number(), limit: z.number(), total: z.number(), totalPages: z.number() })
});

function toRoleResponse(role: any) {
  return {
    ...role,
    createdAt: role.createdAt?.toISOString?.() ?? role.createdAt,
    updatedAt: role.updatedAt?.toISOString?.() ?? role.updatedAt,
  };
}

function toUserRoleResponse(userRole: any) {
  return {
    ...userRole,
    assignedAt: userRole.assignedAt?.toISOString?.() ?? userRole.assignedAt,
  };
}

export const roleRoutes: FastifyPluginAsyncZod = async (app) => {
  app.get('/roles', {
    schema: {
      querystring: roleQuerySchema,
      response: { 200: rolesListResponseSchema },
      tags: ['Admin - Roles'],
      summary: 'List roles',
      security: [{ cookieAuth: [], apiKeyAuth: [] }]
    },
    preHandler: [app.requireScope('admin:read')]
  }, async (request, reply) => {
    const { page, limit, search, isSystem, sortBy, sortOrder } = request.query;
    const offset = (page - 1) * limit;

    const conditions = [];
    if (search) conditions.push(ilike(schema.roles.name, `%${search}%`));
    if (isSystem !== undefined) conditions.push(eq(schema.roles.isSystem, isSystem));

    const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

    const [data, totalResult] = await Promise.all([
      db.select().from(schema.roles).where(whereClause).orderBy(sortOrder === 'asc' ? schema.roles[sortBy] : desc(schema.roles[sortBy])).limit(limit).offset(offset),
      db.select({ count: count() }).from(schema.roles).where(whereClause)
    ]);

    const total = totalResult[0]?.count || 0;
    return { data: data.map(toRoleResponse), pagination: { page, limit, total, totalPages: Math.ceil(total / limit) } };
  });

  app.get('/roles/:id', {
    schema: {
      params: roleParamsSchema,
      response: { 200: roleResponseSchema, 404: z.object({ error: z.string(), message: z.string() }) },
      tags: ['Admin - Roles'],
      summary: 'Get role by ID',
      security: [{ cookieAuth: [], apiKeyAuth: [] }]
    },
    preHandler: [app.requireScope('admin:read')]
  }, async (request, reply) => {
    const [role] = await db.select().from(schema.roles).where(eq(schema.roles.id, request.params.id)).limit(1);
    if (!role) return reply.code(404).send({ error: 'Not Found', message: 'Role not found' });
    return toRoleResponse(role);
  });

  app.post('/roles', {
    schema: {
      body: createRoleSchema,
      response: { 201: roleResponseSchema, 400: z.object({ error: z.string(), message: z.string(), details: z.array(z.object({ field: z.string(), message: z.string() })) }) },
      tags: ['Admin - Roles'],
      summary: 'Create role',
      security: [{ cookieAuth: [], apiKeyAuth: [] }]
    },
    preHandler: [app.requireScope('admin:write')]
  }, async (request, reply) => {
    const existing = await db.select().from(schema.roles).where(eq(schema.roles.name, request.body.name)).limit(1);
    if (existing.length > 0) {
      return reply.code(400).send({ error: 'Validation Error', message: 'Role name already exists', details: [{ field: 'name', message: 'Role name already exists' }] });
    }

    const { name, description, permissions } = request.body;
    const [role] = await db.insert(schema.roles).values({ name, description: description ?? null, permissions: permissions ?? [] }).returning();
    return reply.code(201).send(toRoleResponse(role));
  });

  app.patch('/roles/:id', {
    schema: {
      params: roleParamsSchema,
      body: updateRoleSchema,
      response: { 200: roleResponseSchema, 404: z.object({ error: z.string(), message: z.string() }), 400: z.object({ error: z.string(), message: z.string() }) },
      tags: ['Admin - Roles'],
      summary: 'Update role',
      security: [{ cookieAuth: [], apiKeyAuth: [] }]
    },
    preHandler: [app.requireScope('admin:write')]
  }, async (request, reply) => {
    const [role] = await db.select().from(schema.roles).where(eq(schema.roles.id, request.params.id)).limit(1);
    if (!role) return reply.code(404).send({ error: 'Not Found', message: 'Role not found' });
    if (role.isSystem) return reply.code(400).send({ error: 'Validation Error', message: 'Cannot modify system roles' });

    const [updated] = await db.update(schema.roles).set({ ...request.body, updatedAt: new Date() }).where(eq(schema.roles.id, request.params.id)).returning();
    return toRoleResponse(updated);
  });

  app.delete('/roles/:id', {
    schema: {
      params: roleParamsSchema,
      response: { 204: z.null(), 404: z.object({ error: z.string(), message: z.string() }), 400: z.object({ error: z.string(), message: z.string() }) },
      tags: ['Admin - Roles'],
      summary: 'Delete role',
      security: [{ cookieAuth: [], apiKeyAuth: [] }]
    },
    preHandler: [app.requireScope('admin:write')]
  }, async (request, reply) => {
    const [role] = await db.select().from(schema.roles).where(eq(schema.roles.id, request.params.id)).limit(1);
    if (!role) return reply.code(404).send({ error: 'Not Found', message: 'Role not found' });
    if (role.isSystem) return reply.code(400).send({ error: 'Validation Error', message: 'Cannot delete system roles' });

    await db.delete(schema.roles).where(eq(schema.roles.id, request.params.id));
    return reply.code(204).send();
  });

  app.post('/user-roles', {
    schema: {
      body: assignRoleSchema,
      response: { 201: z.object({ userId: z.string().uuid(), roleId: z.string().uuid(), assignedAt: z.string() }), 400: z.object({ error: z.string(), message: z.string() }), 404: z.object({ error: z.string(), message: z.string() }) },
      tags: ['Admin - Roles'],
      summary: 'Assign role to user',
      security: [{ cookieAuth: [], apiKeyAuth: [] }]
    },
    preHandler: [app.requireScope('admin:write')]
  }, async (request, reply) => {
    const [user] = await db.select().from(schema.users).where(eq(schema.users.id, request.body.userId)).limit(1);
    if (!user) return reply.code(404).send({ error: 'Not Found', message: 'User not found' });

    const [role] = await db.select().from(schema.roles).where(eq(schema.roles.id, request.body.roleId)).limit(1);
    if (!role) return reply.code(404).send({ error: 'Not Found', message: 'Role not found' });

    const existing = await db.select().from(schema.userRoles).where(and(eq(schema.userRoles.userId, request.body.userId), eq(schema.userRoles.roleId, request.body.roleId))).limit(1);
    if (existing.length > 0) return reply.code(400).send({ error: 'Validation Error', message: 'Role already assigned to user' });

    const [userRole] = await db.insert(schema.userRoles).values({ userId: request.body.userId, roleId: request.body.roleId, assignedBy: request.authUser?.id }).returning();
    return reply.code(201).send(toUserRoleResponse(userRole));
  });

  app.delete('/user-roles', {
    schema: {
      body: assignRoleSchema,
      response: { 204: z.null(), 404: z.object({ error: z.string(), message: z.string() }) },
      tags: ['Admin - Roles'],
      summary: 'Remove role from user',
      security: [{ cookieAuth: [], apiKeyAuth: [] }]
    },
    preHandler: [app.requireScope('admin:write')]
  }, async (request, reply) => {
    const result = await db.delete(schema.userRoles).where(and(eq(schema.userRoles.userId, request.body.userId), eq(schema.userRoles.roleId, request.body.roleId))).returning();
    if (result.length === 0) return reply.code(404).send({ error: 'Not Found', message: 'Role assignment not found' });
    return reply.code(204).send();
  });

  app.get('/users/:id/roles', {
    schema: {
      params: z.object({ id: z.string().uuid() }),
      response: { 200: z.array(roleResponseSchema) },
      tags: ['Admin - Roles'],
      summary: 'Get user roles',
      security: [{ cookieAuth: [], apiKeyAuth: [] }]
    },
    preHandler: [app.requireScope('admin:read')]
  }, async (request, reply) => {
    const roles = await db.select({ id: schema.roles.id, name: schema.roles.name, description: schema.roles.description, permissions: schema.roles.permissions, isSystem: schema.roles.isSystem, createdAt: schema.roles.createdAt, updatedAt: schema.roles.updatedAt })
      .from(schema.userRoles)
      .innerJoin(schema.roles, eq(schema.userRoles.roleId, schema.roles.id))
      .where(eq(schema.userRoles.userId, request.params.id));
    return roles.map(r => toRoleResponse(r));
  });
};