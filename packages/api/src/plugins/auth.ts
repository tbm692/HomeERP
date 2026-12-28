import { FastifyPluginAsync, FastifyRequest, FastifyReply } from 'fastify';
import { createHash } from 'crypto';
import { pgPool } from '@homeerp/db-postgres';

interface AuthUser {
  id: string;
  email: string;
  name: string;
  isAdmin: boolean;
  locale: string | null;
  timezone: string | null;
  scopes: string[];
}

interface AuthApiKey {
  id: string;
  name: string;
  scopes: string[];
  userId: string;
}

declare module 'fastify' {
  interface FastifyRequest {
    authUser?: AuthUser;
    authApiKey?: AuthApiKey;
  }
  interface FastifyInstance {
    requireScope: (scope: string) => (request: FastifyRequest, reply: FastifyReply) => Promise<void>;
    requireAdmin: () => (request: FastifyRequest, reply: FastifyReply) => Promise<void>;
  }
}

import fp from 'fastify-plugin';

export const authPlugin: FastifyPluginAsync = async (app) => {
  app.decorateRequest('authUser', undefined);
  app.decorateRequest('authApiKey', undefined);

  const verifyApiKey = async (key: string) => {
    const keyHash = createHash('sha256').update(key).digest('hex');
    const result = await pgPool.query(
      'SELECT id, name, key_hash, key_prefix, scopes, user_id, created_by, last_used_at, expires_at, is_active FROM api_keys WHERE key_hash = $1 AND is_active = true',
      [keyHash]
    );
    const apiKey = result.rows[0];
    
    if (!apiKey) return null;
    if (apiKey.expiresAt && new Date(apiKey.expiresAt) < new Date()) return null;
    
    return apiKey;
  };

  const verifyJwtToken = async (token: string) => {
    try {
      const decoded = app.jwt.verify<{ id: string; email: string; name: string; isAdmin: boolean }>(token);
      const result = await pgPool.query(
        'SELECT id, email, name, is_admin, locale, timezone FROM users WHERE id = $1 AND is_active = true',
        [decoded.id]
      );
      const user = result.rows[0];
      
      if (!user) return null;
      
      const rolesResult = await pgPool.query(
        'SELECT r.name, r.permissions FROM user_roles ur JOIN roles r ON ur.role_id = r.id WHERE ur.user_id = $1',
        [user.id]
      );
      
      const scopes: string[] = rolesResult.rows.flatMap((r: any) => 
        Array.isArray(r.permissions) ? r.permissions : []
      );
      
      const authUser: AuthUser = {
        id: user.id,
        email: user.email,
        name: user.name,
        isAdmin: user.is_admin,
        locale: user.locale,
        timezone: user.timezone,
        scopes: [...new Set(scopes)]
      };
      return authUser;
    } catch {
      return null;
    }
  };

  app.addHook('preHandler', async (request, reply) => {
    const publicPaths = ['/v1/health', '/v1/ready', '/v1/auth/login', '/docs', '/documentation'];
    if (publicPaths.some(p => request.url.startsWith(p))) return;

    const apiKey = request.headers['x-api-key'] as string | undefined;
    if (apiKey) {
      const keyData = await verifyApiKey(apiKey);
      if (keyData) {
        await pgPool.query(
          'UPDATE api_keys SET last_used_at = NOW() WHERE id = $1',
          [keyData.id]
        );
        
        request.authApiKey = {
          id: keyData.id,
          name: keyData.name,
          scopes: keyData.scopes,
          userId: keyData.userId
        };
        return;
      }
    }

    const token = request.cookies?.auth_token;
    if (token) {
      const user = await verifyJwtToken(token);
      if (user) {
        request.authUser = user;
        return;
      }
    }

    if (request.url.startsWith('/v1/')) {
      return reply.code(401).send({
        error: 'ERR_AUTH_REQUIRED',
        code: 'ERR_AUTH_REQUIRED',
        message: 'Valid authentication required'
      });
    }
  });

  app.decorate('requireScope', (scope: string) => {
    return async (request: any, reply: any) => {
      const scopes = request.authUser?.scopes || request.authApiKey?.scopes || [];
      if (!scopes.includes(scope) && !scopes.includes('*') && !request.authUser?.isAdmin) {
        return reply.code(403).send({
          error: 'ERR_FORBIDDEN',
          code: 'ERR_FORBIDDEN',
          message: `Required scope: ${scope}`
        });
      }
    };
  });

  app.decorate('requireAdmin', () => {
    return async (request: any, reply: any) => {
      if (!request.authUser?.isAdmin) {
        return reply.code(403).send({
          error: 'ERR_FORBIDDEN',
          code: 'ERR_FORBIDDEN',
          message: 'Admin access required'
        });
      }
    };
  });
};

// fastify-plugin: skip encapsulation so requireScope/requireAdmin are
// available on the root instance where modules register their routes.
export default fp(authPlugin, { name: 'auth-plugin', fastify: '5.x' });