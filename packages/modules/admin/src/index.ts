import type { FastifyInstance } from 'fastify';
interface ModuleContext { env: any }
export interface Module {
  name: string;
  version: string;
  register: (app: FastifyInstance, ctx: ModuleContext) => Promise<void>;
}
import { userRoutes } from './routes/users';
import { roleRoutes } from './routes/roles';
import { apiKeyRoutes } from './routes/api-keys';
import { auditLogRoutes } from './routes/audit-log';

export const adminModule: Module = {
  name: 'admin',
  version: '1.0.0',
  async register(app, ctx) {
    await app.register(userRoutes, { prefix: '/v1/admin' });
    await app.register(roleRoutes, { prefix: '/v1/admin' });
    await app.register(apiKeyRoutes, { prefix: '/v1/admin' });
    await app.register(auditLogRoutes, { prefix: '/v1/admin' });
  }
};

