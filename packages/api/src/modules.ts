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

// Use globalThis as the registry so src (tsx) and dist (compiled) share one
// instance regardless of which module graph loaded this file.
const REGISTRY_KEY = Symbol.for('homeerp.moduleRegistry');
const g = globalThis as any;
if (!g[REGISTRY_KEY]) g[REGISTRY_KEY] = [] as Module[];
const modules: Module[] = g[REGISTRY_KEY];

export function registerModule(module: Module) {
  if (!module || !module.name) return; // defensive: ignore undefined imports
  if (!modules.some(m => m.name === module.name)) modules.push(module);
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
