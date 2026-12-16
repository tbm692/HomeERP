import type { FastifyInstance } from 'fastify';
interface ModuleContext { env: any }
export interface Module {
  name: string;
  version: string;
  register: (app: FastifyInstance, ctx: ModuleContext) => Promise<void>;
}
import { stockRoutes } from './routes/stock';
import { movementRoutes } from './routes/movements';

export const stockModule: Module = {
  name: 'stock',
  version: '1.0.0',
  async register(app, ctx) {
    await app.register(stockRoutes, { prefix: '/v1/stock' });
    await app.register(movementRoutes, { prefix: '/v1/stock' });
  }
};

