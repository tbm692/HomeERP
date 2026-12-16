/// <reference types="@homeerp/api" />
import '@homeerp/api';
import { Module } from '@homeerp/api';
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

import { registerModule } from '@homeerp/api';
registerModule(adminModule);