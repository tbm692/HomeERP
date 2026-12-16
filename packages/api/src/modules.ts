import { FastifyInstance } from 'fastify';

export interface Module {
  name: string;
  version: string;
  register: (app: FastifyInstance, ctx: ModuleContext) => Promise<void>;
}

export interface ModuleContext {
  env: ReturnType<typeof import('../config/env').env>;
}

const modules: Module[] = [];

export function registerModule(module: Module) {
  modules.push(module);
}

export async function registerModules(app: FastifyInstance) {
  const ctx: ModuleContext = {
    env: (await import('../config/env')).env
  };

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