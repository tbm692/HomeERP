# Build stage
FROM node:22-alpine AS builder

WORKDIR /app

# Install pnpm
RUN corepack enable && corepack prepare pnpm@9.12.0 --activate

# Copy workspace files
COPY package.json pnpm-workspace.yaml pnpm-lock.yaml* ./
COPY packages/db-postgres/package.json packages/db-postgres/
COPY packages/api/package.json packages/api/
COPY packages/modules/admin/package.json packages/modules/admin/
COPY packages/modules/catalog/package.json packages/modules/catalog/
COPY packages/modules/stock/package.json packages/modules/stock/
COPY packages/modules/receipts/package.json packages/modules/receipts/
COPY packages/modules/alerts/package.json packages/modules/alerts/

# Install dependencies
RUN pnpm install --frozen-lockfile

# Copy source code
COPY packages/db-postgres/src packages/db-postgres/src
COPY packages/db-postgres/tsconfig.json packages/db-postgres/
COPY packages/db-postgres/drizzle.config.ts packages/db-postgres/
COPY packages/api/src packages/api/src
COPY packages/api/tsconfig.json packages/api/
COPY packages/modules/admin/src packages/modules/admin/src
COPY packages/modules/admin/tsconfig.json packages/modules/admin/
COPY packages/modules/catalog/src packages/modules/catalog/src
COPY packages/modules/catalog/tsconfig.json packages/modules/catalog/
COPY packages/modules/stock/src packages/modules/stock/src
COPY packages/modules/stock/tsconfig.json packages/modules/stock/
COPY packages/modules/receipts/src packages/modules/receipts/src
COPY packages/modules/receipts/tsconfig.json packages/modules/receipts/
COPY packages/modules/alerts/src packages/modules/alerts/src
COPY packages/modules/alerts/tsconfig.json packages/modules/alerts/
COPY tsconfig.base.json ./

# Build all packages
RUN pnpm run build

# Production stage
FROM node:22-alpine AS runner

WORKDIR /app

# Install pnpm
RUN corepack enable && corepack prepare pnpm@9.12.0 --activate

# Copy package files
COPY package.json pnpm-workspace.yaml pnpm-lock.yaml* ./
COPY packages/db-postgres/package.json packages/db-postgres/
COPY packages/api/package.json packages/api/
COPY packages/modules/admin/package.json packages/modules/admin/
COPY packages/modules/catalog/package.json packages/modules/catalog/

# Install production dependencies only
RUN pnpm install --frozen-lockfile --prod

# Copy built files
COPY --from=builder /app/packages/db-postgres/dist ./packages/db-postgres/dist
COPY --from=builder /app/packages/api/dist ./packages/api/dist
COPY --from=builder /app/packages/modules/admin/dist ./packages/modules/admin/dist
COPY --from=builder /app/packages/modules/catalog/dist ./packages/modules/catalog/dist
COPY --from=builder /app/packages/modules/stock/dist ./packages/modules/stock/dist
COPY --from=builder /app/packages/modules/receipts/dist ./packages/modules/receipts/dist
COPY --from=builder /app/packages/modules/alerts/dist ./packages/modules/alerts/dist

# Copy drizzle migrations
COPY --from=builder /app/packages/db-postgres/drizzle ./packages/db-postgres/drizzle

# Create non-root user
RUN addgroup -g 1000 -S nodejs && adduser -S nodejs -u 1000
USER nodejs

EXPOSE 3000

CMD ["node", "packages/api/dist/index.js"]