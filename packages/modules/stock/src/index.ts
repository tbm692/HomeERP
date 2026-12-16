/// <reference types="@homeerp/api" />
import '@homeerp/api';
import { Module } from '@homeerp/api';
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

import { registerModule } from '@homeerp/api';
registerModule(stockModule);
