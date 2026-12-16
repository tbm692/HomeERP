/// <reference types="@homeerp/api" />
import '@homeerp/api';
import { Module } from '@homeerp/api';
import { alertRoutes } from './routes/alerts';

export const alertsModule: Module = {
  name: 'alerts',
  version: '1.0.0',
  async register(app, ctx) {
    await app.register(alertRoutes, { prefix: '/v1/alerts' });
  }
};

import { registerModule } from '@homeerp/api';
registerModule(alertsModule);
