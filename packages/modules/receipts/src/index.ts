import type { FastifyInstance } from 'fastify';
interface ModuleContext { env: any }
export interface Module {
  name: string;
  version: string;
  register: (app: FastifyInstance, ctx: ModuleContext) => Promise<void>;
}
import { receiptRoutes } from './routes/receipts';

export const receiptsModule: Module = {
  name: 'receipts',
  version: '1.0.0',
  async register(app, ctx) {
    await app.register(receiptRoutes, { prefix: '/v1/receipts' });
  }
};

