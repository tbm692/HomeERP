import type { FastifyInstance } from 'fastify';
interface ModuleContext { env: any }
export interface Module {
  name: string;
  version: string;
  register: (app: FastifyInstance, ctx: ModuleContext) => Promise<void>;
}
import { productRoutes } from './routes/products';
import { categoryRoutes } from './routes/categories';
import { unitRoutes } from './routes/units';
import { storeRoutes } from './routes/stores';

export const catalogModule: Module = {
  name: 'catalog',
  version: '1.0.0',
  async register(app, ctx) {
    await app.register(productRoutes, { prefix: '/v1/catalog' });
    await app.register(categoryRoutes, { prefix: '/v1/catalog' });
    await app.register(unitRoutes, { prefix: '/v1/catalog' });
    await app.register(storeRoutes, { prefix: '/v1/catalog' });
  }
};

