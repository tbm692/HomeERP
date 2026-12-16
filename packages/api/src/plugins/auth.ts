import { FastifyPluginAsync, FastifyRequest, FastifyReply } from 'fastify';
import { createHash } from 'crypto';
import { db, schema } from '@homeerp/db-postgres';
import { eq, and } from '@homeerp/db-postgres';

interface AuthUser {
  id: string;
  email: string;
  name: string;
  isAdmin: boolean;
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
    const [apiKey] = await db
      .select()
      .from(schema.apiKeys)
      .where(and(
        eq(schema.apiKeys.keyHash, keyHash),
        eq(schema.apiKeys.isActive, true)
      ))
      .limit(1);
    
    if (!apiKey) return null;
    if (apiKey.expiresAt && new Date(apiKey.expiresAt) < new Date()) return null;
    
    return apiKey;
  };

  const verifyJwtToken = async (token: string) => {
    try {
      const decoded = app.jwt.verify<{ id: string; email: string; name: string; isAdmin: boolean }>(token);
      const [user] = await db
        .select()
        .from(schema.users)
        .where(and(
          eq(schema.users.id, decoded.id),
          eq(schema.users.isActive, true)
        ))
        .limit(1);
      
      if (!user) return null;
      
      const roles = await db
        .select({ permissions: schema.roles.permissions })
        .from(schema.userRoles)
        .innerJoin(schema.roles, eq(schema.userRoles.roleId, schema.roles.id))
        .where(eq(schema.userRoles.userId, user.id));
      
      const scopes: string[] = roles.flatMap((r: { permissions: unknown }) => 
        Array.isArray(r.permissions) ? (r.permissions as string[]) : []
      );
      
      const authUser: AuthUser = {
        id: user.id,
        email: user.email,
        name: user.name,
        isAdmin: user.isAdmin,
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
        await db.update(schema.apiKeys)
          .set({ lastUsedAt: new Date() })
          .where(eq(schema.apiKeys.id, keyData.id));
        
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