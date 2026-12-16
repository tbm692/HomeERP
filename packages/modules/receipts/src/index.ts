/// <reference types="@homeerp/api" />
import '@homeerp/api';
import { Module } from '@homeerp/api';
import { receiptRoutes } from './routes/receipts';

export const receiptsModule: Module = {
  name: 'receipts',
  version: '1.0.0',
  async register(app, ctx) {
    await app.register(receiptRoutes, { prefix: '/v1/receipts' });
  }
};

import { registerModule } from '@homeerp/api';
registerModule(receiptsModule);
