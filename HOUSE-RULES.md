# HomeERP House Rules

## Code Style

### TypeScript
- **Strict mode**: Always enabled (`"strict": true` in tsconfig)
- **No `any`**: Use `unknown` or proper types
- **Explicit returns**: For public APIs and complex functions
- **Zod schemas**: For all API inputs/outputs (single source of truth)

### Naming Conventions
| Type | Convention | Example |
|------|------------|---------|
| Files | kebab-case | `user-routes.ts` |
| Classes | PascalCase | `UserService` |
| Functions/Variables | camelCase | `getUserById` |
| Constants | UPPER_SNAKE_CASE | `MAX_RETRY_ATTEMPTS` |
| Types/Interfaces | PascalCase | `UserResponse` |
| Zod Schemas | PascalCase + `Schema` | `CreateUserSchema` |
| Database Tables | snake_case plural | `users`, `stock_movements` |
| Database Columns | snake_case | `created_at`, `is_active` |

### Imports
```typescript
// External first
import { FastifyInstance } from 'fastify';
import { z } from 'zod';

// Internal (workspace packages)
import { db, schema } from '@homeerp/db-postgres';

// Relative last
import { userRoutes } from './routes/users';
```

## Git Workflow

### Branch Naming
- `feature/{scope}-{description}` — new functionality
- `fix/{scope}-{description}` — bug fixes
- `refactor/{scope}-{description}` — code improvements
- `docs/{description}` — documentation only
- `chore/{description}` — maintenance

### Commit Messages (Conventional Commits)
```
<type>(<scope>): <description>

[optional body]

[optional footer]
```

Types: `feat`, `fix`, `refactor`, `docs`, `chore`, `test`, `ci`, `perf`

Example:
```
feat(catalog): add product barcode scanning endpoint

Adds POST /v1/catalog/products/{id}/scan for mobile barcode input.
Integrates with QuaggaJS on frontend.

Closes #42
```

### Pull Requests
- Target `main` branch
- Require: CI pass, 1 approval, up-to-date
- Squash merge preferred
- Delete branch after merge

## API Design Rules

### REST Conventions
- Plural nouns: `/users`, `/products`
- Nested resources: `/users/{id}/api-keys`
- Actions as sub-resources: `/users/{id}/change-password`

### HTTP Status Codes
| Code | Use Case |
|------|----------|
| 200 | Successful GET, PATCH |
| 201 | Successful POST (returns created resource) |
| 204 | Successful DELETE, no content |
| 400 | Validation error (with details) |
| 401 | Unauthenticated |
| 403 | Forbidden (insufficient scope) |
| 404 | Not found |
| 409 | Conflict (e.g., duplicate email) |
| 422 | Unprocessable (semantic error) |
| 429 | Rate limited |
| 500 | Server error |

### Error Response Format
```json
{
  "error": "Validation Error",
  "message": "Invalid input",
  "details": [
    { "field": "email", "message": "Invalid email format" }
  ]
}
```

### Versioning
- URL prefix: `/v1/`
- Breaking changes → new version (`/v2/`)
- Deprecation notice 3 months before removal

## Database Rules

### Migrations
- **Never edit applied migrations** — create new ones
- Use descriptive names: `add_product_barcode_column`
- Test rollback locally before committing

### Schema Design
- UUID primary keys (`uuid_generate_v4()`)
- `created_at` / `updated_at` on all tables
- `deleted_at` for soft deletes (optional)
- Foreign keys with `ON DELETE CASCADE` where appropriate
- Indexes on frequently queried columns

### Drizzle Patterns
```typescript
// Use schema object for type-safe queries
const users = await db.select().from(schema.users).where(eq(schema.users.email, email));

// Relations via explicit joins (not automatic)
const usersWithRoles = await db.select()
  .from(schema.users)
  .leftJoin(schema.userRoles, eq(schema.users.id, schema.userRoles.userId))
  .leftJoin(schema.roles, eq(schema.userRoles.roleId, schema.roles.id));
```

## Security Rules

### Secrets
- **Never commit secrets** — use `.env` (gitignored)
- `.env.example` documents required variables
- Rotate secrets quarterly

### Input Validation
- **All inputs validated** via Zod schemas
- Sanitize user content before storage
- Rate limit all endpoints

### CORS
- Explicit origins in production (`CORS_ORIGIN=https://domain.com`)
- Credentials allowed only for trusted origins

### Headers (via Helmet + Caddy)
- CSP: restrictive, nonce-based for scripts
- HSTS: 1 year, includeSubDomains, preload
- X-Frame-Options: DENY
- X-Content-Type-Options: nosniff
- Referrer-Policy: strict-origin-when-cross-origin

## Testing Rules

### Test Types
| Type | Location | Command |
|------|----------|---------|
| Unit | `*.test.ts` alongside source | `pnpm test` |
| Integration | `tests/integration/` | `pnpm test:integration` |
| E2E | `tests/e2e/` | `pnpm test:e2e` |

### Coverage Targets
- **Unit**: >80% for business logic
- **Integration**: Critical paths (auth, payments)
- **E2E**: Happy paths only

## Documentation Rules
- Update docs with code changes (same PR)
- OpenAPI spec is source of truth for API
- Architecture decisions → ADRs in `docs/adr/`
- Runbooks for operational procedures

## Dependency Rules
- **Lockfile**: `pnpm-lock.yaml` committed
- **Audit**: `pnpm audit` in CI
- **Updates**: Monthly minor/patch, quarterly major
- **No circular deps** between workspace packages
