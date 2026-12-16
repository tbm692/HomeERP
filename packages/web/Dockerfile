# Build stage
FROM node:22-alpine AS builder

WORKDIR /app

# Install pnpm
RUN corepack enable && corepack prepare pnpm@9.12.0 --activate

# Copy workspace files
COPY package.json pnpm-workspace.yaml pnpm-lock.yaml* ./
COPY packages/web/package.json packages/web/

# Install dependencies
RUN pnpm install --frozen-lockfile

# Copy source code
COPY packages/web/src packages/web/src
COPY packages/web/public packages/web/public
COPY packages/web/index.html packages/web/
COPY packages/web/vite.config.ts packages/web/
COPY packages/web/tsconfig.json packages/web/
COPY packages/web/tsconfig.node.json packages/web/

# Build web
RUN pnpm --filter @homeerp/web run build

# Production stage - nginx
FROM nginx:alpine AS runner

# Copy built files
COPY --from=builder /app/packages/web/dist /usr/share/nginx/html

# Copy nginx config
COPY packages/web/nginx.conf /etc/nginx/conf.d/default.conf

EXPOSE 80

CMD ["nginx", "-g", "daemon off;"]