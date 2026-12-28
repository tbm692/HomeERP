# MEMORY.md

Durable facts and decisions for the HomeERP project.

## Project structure
- Repo: `/home/node/HomeERP` (monorepo, pnpm workspaces)
- Web: `packages/web` (React/Vite, PWA), API: `packages/api` (Fastify), DB: `packages/db-postgres` (pg-mem in dev, drizzle schema), modules: `packages/modules/{admin,catalog,stock,receipts,alerts}`
- Dev services: `start-services.sh` (idempotent, checks ports 3000/5173)
- API requires `JWT_SECRET` and `COOKIE_SECRET` env vars (loaded from `packages/api/.env`)
- Use `pgPool.query()` (pg-mem Pool adapter) in dev instead of drizzle `db.select()` — drizzle hangs with pg-mem
- Test login: `admin@example.com` / `admin123`
- Container IP is `172.18.0.2`; Tailscale IP `100.125.171.23` is on the host machine's network, not this container. Ports must be forwarded or Docker must run on the Tailscale host.
- User rule: never work longer than one hour per session; cut work into pieces.

## Remote host (62.83.163.144)
- SSH: `tobi@62.83.163.144` (PW: Tobias2004!)
- HomeERP at `/home/tobi/HomeERP` (branch `main`, GitHub: `tbm692/HomeERP`)
- Always-on container: `docker compose -f docker-compose.live.yml up -d`
- Tailscale IP: `100.92.18.30` (API: :3000, Web: :5173)
- Old Tailscale IP `100.125.171.23` is offline — always use `100.92.18.30`
- `.env` files (JWT_SECRET, COOKIE_SECRET) are gitignored — create manually on remote
- After `git pull` on remote: `docker compose -f docker-compose.live.yml restart api` (tsx watch doesn't reload after pull)
- After `git pull`: rebuild web image: `docker compose -f docker-compose.live.yml up -d --build web`

## Known issues & fixes

### Camera scanner on iOS Safari ✅ FIXED
- HTTPS via Caddy + Let's Encrypt at `https://homeerp.duckdns.org`
- Caddyfile: `Permissions-Policy` `camera=()` → `camera=self`
- Vite: `allowedHosts: ['homeerp.duckdns.org']` in vite.config.ts
- API: package.json `main` → `src/index.ts` (for tsx resolution in container)
- Access: `https://homeerp.duckdns.org` (Web), `https://homeerp.duckdns.org/v1/health` (API)
- Login: `admin@example.com` / `admin123`

### CORS / VITE_API_URL
- `packages/web/.env.local`: `VITE_API_URL=http://100.92.18.30:3000`
- API `CORS_ORIGIN` must include `http://100.92.18.30:5173` and `:3000`

### PWA Service Worker
- Dev mode: SW registration disabled (`import.meta.env.PROD` check in `src/main.tsx`)
- On existing devices: deregister SW via DevTools → Application → Service Workers → Unregister, then hard reload

## git workflow
- Local branch: `agent/phase-0`
- Push from host machine (container lacks git push auth): `git push -f origin agent/phase-0`
- Create PR from `agent/phase-0` to `main`