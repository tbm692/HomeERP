import type { FastifyInstance } from 'fastify';
interface ModuleContext { env: any }
export interface Module {
  name: string;
  version: string;
  register: (app: FastifyInstance, ctx: ModuleContext) => Promise<void>;
}
import { alertRoutes } from './routes/alerts';

export const alertsModule: Module = {
  name: 'alerts',
  version: '1.0.0',
  async register(app, ctx) {
    await app.register(alertRoutes, { prefix: '/v1/alerts' });
  }
};

