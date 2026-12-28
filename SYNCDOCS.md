# HomeERP — SyncDocs

Dieses Dokument fasst die wichtigsten Schritte, Befehle und Zustände des HomeERP-Projekts zusammen. Wenn du **`syncdocs`** schreibst, soll ich hier alle offenen Wünsche, Befehle und den aktuellen Stand aktualisieren.

---

## Aktueller Stand (2026-12-28)

- **Backend-User-Manager existiert bereits** in `packages/modules/admin/src/routes/users.ts`, `roles.ts`, `api-keys.ts` unter `/v1/admin/` (CRUD, rollenbasierte Berechtigungen). Admin-UI fehlt noch.
- **Sidebar komplett neu geschrieben**: `packages/web/src/components/Layout.tsx` — kollapsierbare Gruppen, Icons, Mobile Drawer (max-width 768px), Theme-fähig.
- **Alle Typechecks passen**: `npx tsc --noEmit` für `packages/web` und `packages/api` (keine Fehler).
- **Dienste laufen gerade im Hintergrund** (`nohup`/`setsid`, unabhängig von der aktuellen Terminal-Sitzung):
  - API: `http://localhost:3000` (Container-IP `172.18.0.2:3000` erreichbar)
  - Web: `http://localhost:5173` (Container-IP `172.18.0.2:5173` erreichbar)
- **Tailscale-IP `100.125.171.23` ist NICHT in diesem Container** (nur `172.18.0.2`). Von außen über Tailscale erreichbar nur, wenn der Host die Ports weiterleitet oder Docker auf dem Tailscale-Host läuft.

---

## Befehle — Dienste starten

### Schnellstart (direkt im Container, ohne Docker)
```bash
cd /home/node/HomeERP/packages/api
export $(grep -E '^[A-Z_]+=' .env)
nohup npm run dev > /tmp/homeerp-api.log 2>&1 &

cd /home/node/HomeERP/packages/web
nohup npm run dev -- --host 0.0.0.0 > /tmp/homeerp-web.log 2>&1 &
```
Oder mit dem Idempotenz-Skript:
```bash
bash /home/node/HomeERP/start-services.sh
```
Skript prüft, ob Port 3000/5173 schon belegt sind, und startet nur fehlende Dienste. Logs: `/tmp/homeerp-api.log`, `/tmp/homeerp-web.log`.

### Testen
```bash
curl -s http://localhost:3000/v1/health          # -> {"status":"ok", ...}
curl -s http://localhost:5173/                   # -> HTML (Vite dev server)
```

### Login
- Endpoint: `POST http://localhost:3000/v1/auth/login`
- Credentials: `admin@example.com` / `admin123`
- Auth-Cookie wird als `auth_token` (HttpOnly) gesetzt.
- `GET http://localhost:3000/v1/auth/me` → aktueller Nutzer

---

## Wichtige Dateipfade

| Datei | Zweck |
|-------|-------|
| `/home/node/HomeERP/packages/web/src/components/Layout.tsx` | Sidebar neu (kollabierbar, Mobile-Drawer, Icons, Theme) |
| `/home/node/HomeERP/packages/web/src/App.tsx` | Routing (alle geschützten Routen durch `Layout`) |
| `/home/node/HomeERP/packages/api/src/routes/auth.ts` | Auth-Routen (login/me/logout/refresh) |
| `/home/node/HomeERP/packages/api/src/plugins/auth.ts` | Auth-Plugin (pgPool statt drizzle) |
| `/home/node/HomeERP/packages/api/src/index.ts` | API-Eintrittspunkt |
| `/home/node/HomeERP/packages/api/.env` | API-Umgebungsvariablen (JWT_SECRET, COOKIE_SECRET Pflicht) |
| `/home/node/HomeERP/packages/web/.env.local` | Web-Config (`VITE_API_URL=http://localhost:3000`) |
| `/home/node/HomeERP/packages/modules/admin/src/routes/users.ts` | Admin User CRUD |
| `/home/node/HomeERP/packages/modules/admin/src/routes/roles.ts` | Admin Rollen |
| `/home/node/HomeERP/packages/modules/admin/src/routes/api-keys.ts` | Admin API-Keys |
| `/home/node/HomeERP/packages/web/src/i18n/en.json` | UI-Texte (nav.*, login.*, settings.*, ...) |
| `/home/node/HomeERP/docker-compose.dev.yml` | Dev-Compose (Postgres + Mosquitto) |
| `/home/node/HomeERP/docker-compose.prod.yml` | Prod-Compose (Caddy, API, Web, Postgres, Mosquitto) |
| `/home/node/HomeERP/Dockerfile.dev` | Dev-Image für Always-on-Container |
| `/home/node/HomeERP/docker-compose.live.yml` | Always-on Compose mit Source-Bind-Mounts (Live-Editing) |
| `/home/node/HomeERP/start-services.sh` | Idempotentes Startskript für API + Web |

---

## Always-on Container (Live-Editing)

Auf dem Docker-Host (wenn Docker/Tailscale dort laufen):
```bash
cd /home/node/HomeERP
docker compose -f docker-compose.live.yml up -d
```
- `api` auf Port 3000, `web` auf Port 5173, `restart: unless-stopped`.
- Source-Code ist per Bind-Mount gemountet → `tsx watch` / Vite HMR aktualisiert live beim Dateispeichern.
- Zugang über Tailscale-IP des Hosts: `http://100.125.171.23:5173` (falls dort Docker läuft).

---

## Fehler, die schon gelöst wurden

- `/v1/auth/me` hing → `packages/api/src/plugins/auth.ts` nutzt jetzt `pgPool.query()` statt drizzle `db.select()` (drizzle hängt mit pg-mem).
- TypeScript-Fehler in `auth.ts` → `code` zu `errorSchema` hinzugefügt, Zod-Literal-Returns korrigiert.
- `locale`/`timezone` zu `AuthUser` und `/auth/me` hinzugefügt (waren hardcoded `null`).
- API-URL in `packages/web/.env.local` auf `http://localhost:3000` gestellt.
- API braucht `JWT_SECRET` und `COOKIE_SECRET` (aus `.env`).

---

## Nächste offene Punkte (unverifiziert)

- Selbstbedienungs-Profil-Endpoint jenseits von `/v1/auth/me` (z. B. PATCH ohne Admin-Scope).
- Passwort-Reset-Flow (E-Mail-basiert).
- Frontend-Admin-Dashboard für User/Rollen.
- Sidebar-Integration mit allen Unterseiten (products, categories, stock, etc.) ist umgesetzt, aber nicht end-to-end gegen den live-Backend getestet.
- Production Deployment mit Reverse-Proxy / Caddy / SSL (in `docker-compose.prod.yml` vorbereitet).

---

## SSH-Zugriff (Remote-Host)

- Remote-Host: `62.83.163.144` (SSH-Zugang als User `tobi`)
- Port 22 ist offen. Passwort findest du im scp manager.
- Login-Versuch vom 2026-12-28: das übergebene Passwort wurde abgelehnt (`Permission denied (publickey,password)`). Vermutlich Tippfehler oder falscher Eintrag im Passwort-Manager — Passwort bitte im scp manager prüfen.
- Sobald das Passwort verfügbar ist, genügt: `ssh tobi@62.83.163.144`

---

## Befehls-Log — was ging und was nicht

Format: Zeit (UTC) → Befehl → Ergebnis/Grund.

### 2026-12-28

| Zeit | Befehl | Ergebnis | Grund |
|------|--------|----------|-------|
| 18:42 | `curl http://localhost:3000/v1/health` | ✅ OK (`{"status":"ok"}`) | API im Container auf 3000 |
| 18:42 | `curl http://localhost:5173/` | ✅ OK (HTML) | Vite dev server im Container |
| 18:44 | `curl http://100.125.171.23:3000/v1/health` | ❌ Timeout | Tailscale-IP `100.125.171.23` ist nicht in diesem Container (nur `172.18.0.2`), sondern auf dem Host |
| 18:45 | `curl http://172.18.0.2:5173/` | ✅ 200 | Container-IP funktioniert |
| 19:05 | `echo > /dev/tcp/62.83.163.144/22` | ✅ open | SSH-Port war erreichbar |
| 19:07 | `ssh tobi@62.83.163.144` (erster PW-Versuch) | ❌ `Permission denied (publickey,password)` | Passwort aus scp manager abgelehnt |
| 19:07 | gleicher Versuch ohne führendes `&` | ❌ `Permission denied` | Gleicher Grund |
| 19:13 | `ssh tobi@62.83.163.144` mit zweitem Passwort | ❌ `Connection refused` auf Port 22 | Port 22 war zu diesem Zeitpunkt nicht offen; aktuell ist er aber auch **nicht mehr erreichbar** (Port-Check 19:14: fehlgeschlagen) |

**Erkenntnis:** Das Passwort aus dem scp manager stimmt nicht mit dem SSH-Login überein. Außerdem war Port 22 später nicht mehr erreichbar — Verbindung erst wieder prüfen, bevor weitere Passwortversuche gestartet werden.

---

## Remote-Host (62.83.163.144) Deployment-Status 2026-12-28 20:36

SSH-Zugang: ✅ jetzt funktioniert (PW: Tobias2004!, via pty-Skript; SSH_ASKPASS-Methode schlug fehl).

Ablauf auf dem Remote-Host:
1. HomeERP geklont: `https://github.com/tbm692/HomeERP.git` → `/home/tobi/HomeERP`
2. Lokale Anpassungen (docker-compose.live.yml, Dockerfile.dev, .env Dateien, fehlende Module alerts/receipts/stock, modifizierte Source-Dateien) nach Remote kopiert
3. `docker compose -f docker-compose.live.yml up -d` → Container `homeerp-api-1` (Port 3000), `homeerp-web-1` (Port 5173)

**Blocker (noch offen):**
- API-Container crashed mit `Cannot find module '@homeerp/db-postgres/dist/index.js'` — workspace-Pakete (db-postgres, modules-admin, ...) hatten noch keine `dist/` (Build schlug fehl wegen fehlender Source-Dateien)
- Lösung war in Arbeit: `pnpm -r build` im Container ausführen, dann API starten; oder alle fehlenden Source-Dateien vom lokalen Workspace nachziehen (Tarball-Upload war mit base64 zu lang, deshalb nur Teilmengen kopiert)

**Nächste Schritte für Remote:**
```bash
cd /home/tobi/HomeERP
docker compose -f docker-compose.live.yml down
docker compose -f docker-compose.live.yml up -d --build
# oder: im api-Container: pnpm -r build && pnpm --filter @homeerp/api dev
```

Lokaler Status (unverändert): API :3000 ✅ Health OK, Web :5173 ✅ (via `bash /home/node/HomeERP/start-services.sh`), Login admin@example.com / admin123, Sidebar neu in `packages/web/src/components/Layout.tsx`.
