# MEMORY.md — pointers only

## Key files
- `SYNCDOCS.md` — full project status, commands, history
- `packages/web/vite.config.ts` — Vite dev server config (allowedHosts: homeerp.duckdns.org)
- `packages/web/.env.local` — VITE_API_URL (gitignored, set on remote only)
- `packages/api/.env` — JWT_SECRET, COOKIE_SECRET (gitignored)
- `Caddyfile` — reverse proxy + Permissions-Policy camera=self
- `docker-compose.prod.yml` — HTTPS stack (Caddy + API + Web + Postgres + Mosquitto)
- `docker-compose.live.yml` — dev stack (tsx watch + Vite HMR)

## Remote host
- `tobi@62.83.163.144` (PW: Tobias2004!)
- `/home/tobi/HomeERP` — repo clone, branch `main`
- `docker compose -f docker-compose.live.yml up -d` — start dev stack
- `docker compose -f docker-compose.prod.yml up -d` — start HTTPS stack

## Access
- `https://homeerp.duckdns.org` — Web UI (HTTPS, camera works on iOS)
- `https://homeerp.duckdns.org/v1/health` — API health
- Login: `admin@example.com` / `admin123` ✅ working

## Known issues (all resolved)
- VITE_API_URL → https://homeerp.duckdns.org/v1 (was internal IP)
- CORS_ORIGIN → added https://homeerp.duckdns.org
- Duplicate /v1/ prefix in frontend API calls → removed from useAuth.tsx, api.ts, ScannerPage.tsx
- Scanner stop camera → removed cameraStarted from stopCamera deps + condition (stale closure)
- pg-mem PRIMARY KEY → removed from scanner.ts CREATE TABLE statements
- API module resolution → main: src/index.ts in container node_modules
- Browser cache: clear iPhone Safari cache to pick up fixed JS