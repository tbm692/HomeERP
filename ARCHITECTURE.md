# HomeERP Architecture

## Overview

HomeERP is a modular, monorepo-based personal ERP system designed for self-hosting. It follows a clean architecture with clear separation of concerns.

## Monorepo Structure

```
HomeERP/
├── packages/
│   ├── db-postgres/      # Database layer (Drizzle ORM + PostgreSQL)
│   ├── api/              # Fastify API server with module registry
│   ├── modules/
│   │   ├── admin/        # User management, roles, API keys, audit log
│   │   └── catalog/      # Products, categories, units, stores
│   └── web/              # React + Vite PWA frontend
├── docker-compose.dev.yml
├── docker-compose.prod.yml
├── Caddyfile
├── mosquitto/
└── .github/workflows/
```

## Technology Stack

| Layer | Technology |
|-------|------------|
| Runtime | Node.js 22 (LTS) |
| Package Manager | pnpm 9 |
| Language | TypeScript 5.6 |
| Database | PostgreSQL 16 + Drizzle ORM |
| API Framework | Fastify 4 + Zod validation |
| Auth | JWT (cookies) + API Keys |
| Message Broker | Mosquitto (MQTT 5 + WebSockets) |
| Reverse Proxy | Caddy 2 (auto TLS via Let's Encrypt) |
| Frontend | React 18 + Vite 5 + PWA |
| CI/CD | GitHub Actions |
| Containerization | Docker + Docker Compose |

## Module Architecture

Each module is a self-contained package that registers routes with the API:

```
Module Interface:
{
  name: string;
  version: string;
  register(app: FastifyInstance, ctx: ModuleContext): Promise<void>;
}
```

Modules are auto-discovered via side-effect imports in their `src/index.ts`.

### Current Modules

1. **admin** (`/v1/admin/*`)
   - Users CRUD + password management
   - Roles & permissions
   - API Keys with scopes
   - Audit logging

2. **catalog** (`/v1/catalog/*`)
   - Products with stock tracking
   - Hierarchical categories
   - Units of measure with conversions
   - Stores/locations

## Database Schema (Drizzle)

Key tables:
- `users` — authentication & profiles
- `roles` — RBAC roles with permissions
- `user_roles` — many-to-many user-role mapping
- `api_keys` — scoped API keys with prefixes
- `audit_log` — immutable action trail
- `products` — catalog items
- `categories` — hierarchical categorization
- `units` — units of measure with base unit conversion
- `stores` — physical locations
- `stock` — inventory levels per store
- `stock_movements` — inventory transaction log
- `receipts` + `receipt_items` — purchase receipts
- `alerts` — low stock, expiry, etc.

## Authentication & Authorization

### JWT (Cookie-based)
- HttpOnly, Secure, SameSite=Lax cookies
- Access token: 15min, Refresh token: 7 days (rotation)
- Scopes embedded in token payload

### API Keys
- Prefix + random secret (e.g., `herp_abc123...`)
- Scoped permissions (e.g., `admin:read`, `catalog:write`)
- Expiration support
- Last-used tracking

### Scopes (Permission Model)
Format: `{module}:{action}` or `{module}:{resource}:{action}`
- `admin:read`, `admin:write`
- `catalog:read`, `catalog:write`
- `stock:read`, `stock:write`

### Route Guards
- `requireAuth` — valid session required
- `requireScope(scope)` — specific scope required
- `requireAdmin` — admin role required

## MQTT Integration

Mosquitto broker for real-time events:
- Port 1883 (MQTT), 9001 (WebSockets)
- Topics: `homeerp/{module}/{event}`
- Events: `created`, `updated`, `deleted`, `stock.changed`
- Auth: anonymous in dev, username/password in prod

## Deployment Topology (Production)

```
Internet → Caddy (TLS) → [API:3000, Web:80]
                    ↓
              PostgreSQL (5432)
                    ↓
              Mosquitto (1883)
```

- Caddy handles HTTPS, HSTS, security headers
- API and Web run in separate containers
- PostgreSQL and Mosquitto with health checks
- Volumes for persistence

## Development Workflow

1. `pnpm install` — install all workspace deps
2. `docker compose -f docker-compose.dev.yml up -d` — start Postgres + Mosquitto
3. `pnpm run migrate` — run Drizzle migrations
4. `pnpm run dev` — start API (tsx watch) + Web (Vite) concurrently

## Future Extensibility

- **Module registry** allows plugins without core changes
- **Event system** (MQTT) for cross-module communication
- **Webhook support** for external integrations
- **Multi-tenancy** via organization scoping (future)
