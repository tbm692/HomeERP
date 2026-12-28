import { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { pgPool } from '@homeerp/db-postgres';
import { z } from 'zod';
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

const errorSchema = z.object({
  error: z.string(),
  code: z.string(),
  message: z.string()
});

const okSchema = z.object({
  ok: z.literal(true)
});

export const authRoutes: FastifyPluginAsyncZod = async (app) => {
  // POST /v1/auth/login — sets HttpOnly cookie, returns user
  app.post('/auth/login', {
    schema: {
      body: loginSchema,
      response: { 200: userResponseSchema, 401: errorSchema },
      tags: ['Auth'],
      summary: 'Login with email and password'
    }
  }, async (request, reply) => {
    const { email, password } = request.body as { email: string; password: string };

    // Use pgPool (pg-mem Pool adapter) for raw query
    const result = await pgPool.query(
      'SELECT id, email, password_hash, name, is_admin, locale, timezone, is_active FROM users WHERE email = $1',
      [email.toLowerCase()]
    );
    const user = result.rows[0];

    if (!user || !user.is_active) {
      return reply.code(401).send({ error: 'ERR_AUTH_REQUIRED', code: 'ERR_AUTH_REQUIRED', message: 'Ungültige Anmeldedaten' });
    }

    const valid = await bcrypt.compare(password, user.password_hash);
    if (!valid) {
      return reply.code(401).send({ error: 'ERR_AUTH_REQUIRED', code: 'ERR_AUTH_REQUIRED', message: 'Ungültige Anmeldedaten' });
    }

    await pgPool.query(
      'UPDATE users SET last_login_at = NOW() WHERE id = $1',
      [user.id]
    );

    const token = app.jwt.sign(
      { id: user.id, email: user.email, name: user.name, isAdmin: user.is_admin },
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
      isAdmin: user.is_admin,
      locale: user.locale,
      timezone: user.timezone
    };
  });

  // GET /v1/auth/me — current user from cookie
  app.get('/auth/me', {
    schema: {
      response: { 200: userResponseSchema, 401: errorSchema },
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
      locale: request.authUser.locale ?? null,
      timezone: request.authUser.timezone ?? null
    };
  });

  // POST /v1/auth/logout — clears cookie
  app.post('/auth/logout', {
    schema: {
      response: { 200: okSchema },
      tags: ['Auth'],
      summary: 'Logout'
    }
  }, async (_request, reply) => {
    reply.clearCookie('auth_token', { path: '/' });
    return { ok: true as true };
  });

  // POST /v1/auth/refresh — re-issue cookie if still valid
  app.post('/auth/refresh', {
    schema: {
      response: { 200: okSchema, 401: errorSchema },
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
    return { ok: true as true };
  });
};