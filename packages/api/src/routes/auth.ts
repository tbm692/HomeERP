import { FastifyPluginAsync } from 'fastify';
import { z } from 'zod';
import { db, schema, eq } from '@homeerp/db-postgres';
import bcrypt from 'bcryptjs';

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1)
});

const userResponseSchema = z.object({
  id: z.string(),
  email: z.string(),
  name: z.string(),
  isAdmin: z.boolean(),
  locale: z.string().nullable(),
  timezone: z.string().nullable()
});

export const authRoutes: FastifyPluginAsync = async (app) => {
  // POST /v1/auth/login — sets HttpOnly cookie, returns user
  app.post('/auth/login', {
    schema: {
      body: loginSchema,
      response: { 200: userResponseSchema, 401: z.object({ error: z.string(), message: z.string() }) },
      tags: ['Auth'],
      summary: 'Login with email and password'
    }
  }, async (request, reply) => {
    const { email, password } = request.body as { email: string; password: string };

    const [user] = await db.select().from(schema.users)
      .where(eq(schema.users.email, email.toLowerCase()))
      .limit(1);

    if (!user || !user.isActive) {
      return reply.code(401).send({ error: 'ERR_AUTH_REQUIRED', code: 'ERR_AUTH_REQUIRED', message: 'Ungültige Anmeldedaten' });
    }

    const valid = await bcrypt.compare(password, user.passwordHash);
    if (!valid) {
      return reply.code(401).send({ error: 'ERR_AUTH_REQUIRED', code: 'ERR_AUTH_REQUIRED', message: 'Ungültige Anmeldedaten' });
    }

    await db.update(schema.users)
      .set({ lastLoginAt: new Date() })
      .where(eq(schema.users.id, user.id));

    const token = app.jwt.sign(
      { id: user.id, email: user.email, name: user.name, isAdmin: user.isAdmin },
      { expiresIn: '7d' }
    );

    reply.setCookie('auth_token', token, {
      httpOnly: true,
      secure: false, // set true in production behind HTTPS
      sameSite: 'lax',
      path: '/',
      maxAge: 7 * 24 * 60 * 60
    });

    return {
      id: user.id,
      email: user.email,
      name: user.name,
      isAdmin: user.isAdmin,
      locale: user.locale,
      timezone: user.timezone
    };
  });

  // GET /v1/auth/me — current user from cookie
  app.get('/auth/me', {
    schema: {
      response: { 200: userResponseSchema, 401: z.object({ error: z.string(), message: z.string() }) },
      tags: ['Auth'],
      summary: 'Get current authenticated user',
      security: [{ cookieAuth: [] }]
    }
  }, async (request, reply) => {
    if (!request.authUser) {
      return reply.code(401).send({ error: 'ERR_AUTH_REQUIRED', code: 'ERR_AUTH_REQUIRED', message: 'Nicht angemeldet' });
    }
    return {
      id: request.authUser.id,
      email: request.authUser.email,
      name: request.authUser.name,
      isAdmin: request.authUser.isAdmin,
      locale: null,
      timezone: null
    };
  });

  // POST /v1/auth/logout — clears cookie
  app.post('/auth/logout', {
    schema: {
      response: { 200: z.object({ ok: z.literal(true) }) },
      tags: ['Auth'],
      summary: 'Logout'
    }
  }, async (_request, reply) => {
    reply.clearCookie('auth_token', { path: '/' });
    return { ok: true };
  });

  // POST /v1/auth/refresh — re-issue cookie if still valid
  app.post('/auth/refresh', {
    schema: {
      response: { 200: z.object({ ok: z.literal(true) }), 401: z.object({ error: z.string(), message: z.string() }) },
      tags: ['Auth'],
      summary: 'Refresh session'
    }
  }, async (request, reply) => {
    if (!request.authUser) {
      return reply.code(401).send({ error: 'ERR_AUTH_REQUIRED', code: 'ERR_AUTH_REQUIRED', message: 'Nicht angemeldet' });
    }
    const token = app.jwt.sign(
      { id: request.authUser.id, email: request.authUser.email, name: request.authUser.name, isAdmin: request.authUser.isAdmin },
      { expiresIn: '7d' }
    );
    reply.setCookie('auth_token', token, {
      httpOnly: true,
      secure: false,
      sameSite: 'lax',
      path: '/',
      maxAge: 7 * 24 * 60 * 60
    });
    return { ok: true };
  });
};
