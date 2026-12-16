import { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify';

declare module 'fastify' {
  interface FastifyInstance {
    requireScope: (scope: string) => (request: FastifyRequest, reply: FastifyReply) => Promise<void>;
    requireAdmin: () => (request: FastifyRequest, reply: FastifyReply) => Promise<void>;
  }
  interface FastifyRequest {
    authUser?: {
      id: string;
      email: string;
      name: string;
      isAdmin: boolean;
      scopes: string[];
    };
    authApiKey?: {
      id: string;
      name: string;
      scopes: string[];
      userId: string;
    };
    auditContext?: {
      requestId: string;
      startTime: number;
    };
  }
}
