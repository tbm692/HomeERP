import { FastifyInstance } from 'fastify';
import type { Env } from './config/env.js';

export interface Module {
  name: string;
  version: string;
  register: (app: FastifyInstance, ctx: ModuleContext) => Promise<void>;
}

export interface ModuleContext {
  env: Env;
}

const modules: Module[] = [];

export function registerModule(module: Module) {
  modules.push(module);
}

export async function registerModules(app: FastifyInstance) {
  const mod = await import('./config/env.js');
  const ctx: ModuleContext = { env: mod.env };

  for (const module of modules) {
    app.log.info({ module: module.name }, 'Registering module');
    try {
      await module.register(app, ctx);
    } catch (err) {
      app.log.error({ err, module: module.name }, 'Failed to register module');
      throw err;
    }
  }
}

export { modules };