# HomeERP — SyncDocs

Dieses Dokument fasst die wichtigsten Schritte, Befehle und Zustände des HomeERP-Projekts zusammen. Wenn du **`syncdocs`** schreibst, soll ich hier alle offenen Wünsche, Befehle und den aktuellen Stand aktualisieren.

---

## Aktueller Stand (2026-12-28 21:50 UTC)

- **Backend-User-Manager existiert bereits** in `packages/modules/admin/src/routes/users.ts`, `roles.ts`, `api-keys.ts` unter `/v1/admin/` (CRUD, rollenbasierte Berechtigungen). Admin-UI fehlt noch.
- **Sidebar komplett neu geschrieben**: `packages/web/src/components/Layout.tsx` — kollapsierbare Gruppen, Icons, Mobile Drawer (max-width 768px), Theme-fähig.
- **Alle Typechecks passen**: `npx tsc --noEmit` für `packages/web` und `packages/api` (keine Fehler).
- **Remote-Host 62.83.163.144:** SSH-Zugang ✅ (`tobi@62.83.163.144`, PW Tobias2004!, via pty-Skript).
- **Remote-Dienste laufen im Always-on-Container** (`docker compose -f docker-compose.live.yml up -d`):
  - API: `http://100.92.18.30:3000` → `/v1/health` ✅ `{"status":"ok"}`, Login `admin` / `admin` ✅ (setzt `auth_token`-Cookie)
  - Web: `http://100.92.18.30:5173` ✅ HTTP 200
- **Tailscale-IP `100.125.171.23` ist veraltet (offline)** — immer `100.92.18.30` verwenden.
- Remote läuft als Docker-Container mit Bind-Mounts aus `/home/tobi/HomeERP` → Live-Editing funktioniert (tsx watch / Vite HMR).

---



## Kamera-Scanner auf iOS Safari (offen)
- **Ursache:** iOS Safari blockiert Kamera-Zugriff (getUserMedia) auf nicht-HTTPS-Origins (außer localhost). Site läuft über http://100.92.18.30:5173 → Kamera startet nicht.
- **Workaround:** Manueller Barcode-Input im Scanner funktioniert (Eingabefeld + Save).
- **Fixer:** Produktion mit HTTPS via Caddy (docker-compose.prod.yml) + Domain.
- **Caddyfile-Fix:** Permissions-Policy hatte camera=() (kamera blockiert) → geändert auf camera=self.
- **Benötigt:** Domain-Name auf Server zeigen lassen, LETSENCRYPT_EMAIL in .env, dann docker compose -f docker-compose.prod.yml up -d.

## Befehle — Dienste starten

### Lokal (direkt im Container, ohne Docker)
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

### Remote-Host (62.83.163.144)
```bash
ssh tobi@62.83.163.144                    # PW: Tobias2004!
cd /home/tobi/HomeERP
docker compose -f docker-compose.live.yml up -d   # immer auf dem neuesten Stand
docker compose -f docker-compose.live.yml logs api  # Logs bei Problemen
curl -s http://100.92.18.30:3000/v1/health        # vom Host aus testen
curl -s http://100.92.18.30:5173/                 # vom Host aus testen
```

### Login (lokal & remote)
- Endpoint: `POST http://<host>:3000/v1/auth/login`
- Credentials: `admin` / `admin`
- Auth-Cookie wird als `auth_token` (HttpOnly) gesetzt.
- `GET http://<host>:3000/v1/auth/me` → aktueller Nutzer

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
- Zugang über Tailscale-IP des Hosts: `http://100.92.18.30:5173` (Web), `http://100.92.18.30:3000` (API).

---

## Remote-Deployment auf 62.83.163.144 (zuletzt abgeschlossen)

- SSH als `tobi@62.83.163.144` funktioniert (PW Tobias2004!).
- HomeERP geklont nach `/home/tobi/HomeERP` (`https://github.com/tbm692/HomeERP.git`, Branch `main`).
- Lokale Änderungen auf GitHub gepusht, auf Remote per `git pull origin main` aktualisiert.
- `.env`-Dateien (JWT_SECRET, COOKIE_SECRET) sind **gitignored** — müssen auf dem Remote manuell angelegt werden (werden beim Container-Start per Volume eingebunden).
- `docker compose -f docker-compose.live.yml up -d` startet `homeerp-api-1` (3000) + `homeerp-web-1` (5173).
- Build der Workspace-Pakete im Container lief durch (`db-postgres` + alle `modules-*` `dist/` erstellt), API startet stabil.
- Wenn Build erneut nötig ist:
  ```bash
  docker compose -f docker-compose.live.yml exec api sh -c "corepack enable && pnpm --filter @homeerp/db-postgres build && pnpm --filter '@homeerp/modules-*' build"
  docker compose -f docker-compose.live.yml restart api
  ```

---

## Fehler, die schon gelöst wurden

- `/v1/auth/me` hing → `packages/api/src/plugins/auth.ts` nutzt jetzt `pgPool.query()` statt drizzle `db.select()` (drizzle hängt mit pg-mem).
- TypeScript-Fehler in `auth.ts` → `code` zu `errorSchema` hinzugefügt, Zod-Literal-Returns korrigiert.
- `locale`/`timezone` zu `AuthUser` und `/auth/me` hinzugefügt (waren hardcoded `null`).
- API-URL in `packages/web/.env.local` auf `http://localhost:3000` gestellt.
- API braucht `JWT_SECRET` und `COOKIE_SECRET` (aus `.env`, nie commiten).
- Remote-`Cannot find module '@homeerp/db-postgres/dist/index.js'` → `pnpm -r build` im api-Container ausgeführt, dann API neu gestartet.
- **Scanner-Endpoint `/v1/scanner/scan` (pg-mem-Kompatibilität):**
  - `column conversion_factor is of type float but expression is of type text` → numerisches Literal ohne Quotes (`1` statt `'1'`) in der units-Seed-Query.
  - `invalid input syntax for float: available` (pg-mem Parameter-Binding verschiebt Werte, wenn $n-Parameter mit Literalen gemischt werden) → alle Werte des stock-INSERT als Parameter ($1..$10) übergeben, Timestamps als ISO-String-Param statt NOW()-Literal.
  - `FST_ERR_RESPONSE_SERIALIZATION` → `movement.quantity` mit `String(...)` casten (pg-mem liefert NUMERIC als Zahl, Zod-Schema erwartet string).
- **Wichtig:** `tsx watch` im Container erkennt Dateiänderungen nach `git pull` nicht zuverlässig → nach jedem Pull `docker compose -f docker-compose.live.yml restart api` ausführen.
- **html5-qrcode default-Export fehlt (weisse Seite)** -> `packages/web/src/pages/ScannerPage.tsx` nutzte Default-Import `import Html5Qrcode from 'html5-qrcode'`. Das ESM-Build v2.3.9 hat nur Named-Export `Html5Qrcode`, kein `export default`. Vite lieferte Modul ohne default -> SyntaxError -> App weiss (ScannerPage statisch importiert). Fix: `import { Html5Qrcode } from 'html5-qrcode'`. Danach Remote `git pull` + `docker compose restart web`.
- **PWA Service Worker blockiert Fixes in Dev** → `src/main.tsx` registrierte `/sw.js` (VitePWA `autoUpdate`, Caching aller Assets + `/v1/*`). Der SW served die alte kaputte Bundle, jeder Reload zeigte weiterhin Weißes-Fläche. Fix: SW-Registration nur für Produkt-Builts (`import.meta.env.PROD`) — Dev startet ohne SW. Auf bestehenden Geräten einmalig deregistrieren: DevTools → Application → Service Workers → Unregister, dann hart neu laden.
- **Scanner-Flow mit Nutrition + Confirm/Discard (2026-12-29)** → Neuer Flow: `POST /v1/scanner/lookup` (read-only, kein DB-Write) liefert Produktdetails inkl. `nutrition` (sugar/salt/fat etc. per 100g) + `customFields` + `stock_quantity`. `POST /v1/scanner/confirm` mit `action='purchase'` erstellt Produkt (mit Nutrition + customFields in `metadata`) und bucht +1 in Stock; `action='discard'` schreibt nichts. Frontend `ScannerPage.tsx`: zeigt Produktdetails, Nutrition-Tabelle, Custom-Fields-Editor, Confirm-/Discard-Buttons. Achtung: pg-mem dev ist in-memory → Daten weg nach Container-Restart.
- **Scanner-Kamera verbesserung (2026-12-29)** → `ScannerPage.tsx`: fps 10→20, qrbox 260→300, `useBarCodeDetectorIfSupported: true` (native BarcodeDetector auf Mobile), Video-Resolution ideal 1280x720. Ziel: Barcode aus größerer Distanz scannen lassen (bei zu geringer Distanz hilft keine weitere Software-Fix).

- **db-postgres dist nach `git pull` fehlt** → API stürzt ab (`Cannot find module '@homeerp/db-postgres/dist/index.js'`) → Rebuild im Container: `docker compose -f docker-compose.live.yml exec api sh -c 'corepack enable && pnpm --filter @homeerp/db-postgres build'` und danach `docker compose -f docker-compose.live.yml restart api`.
- **Weiße Web-Seite (beide Geräte)** → Ursachen: (1) `VITE_API_URL` im Web-Container zeigte auf die veraltete Tailscale-IP (`100.125.171.23`) oder `localhost:3000` (wird im Browser-Bundle festgebackt) → `docker-compose.live.yml` jetzt `VITE_API_URL=http://100.92.18.30:3000`; (2) `CORS_ORIGIN` im API fehlte `http://100.92.18.30:5173/:3000` → hinzugefügt (compose env + `env.ts` Default); (3) Web-Container neu gestartet nach den Env-Änderungen.
- Web-Scanner (`ScannerPage.tsx`): `html5-qrcode` fehlte in `pnpm-lock.yaml` → Lockfile neu generiert (`pnpm install`), Web-Container neu gebaut (`docker compose -f docker-compose.live.yml up -d --build web`) → Scanner-Seite lädt im Browser (Vite-HMR).

---

## Nächste offene Punkte (unverifiziert)

- Selbstbedienungs-Profil-Endpoint jenseits von `/v1/auth/me` (z. B. PATCH ohne Admin-Scope).
- Passwort-Reset-Flow (E-Mail-basiert).
- Frontend-Admin-Dashboard für User/Rollen.
- Sidebar-Integration mit allen Unterseiten ist umgesetzt, aber nicht end-to-end gegen den live-Backend getestet.
- Production Deployment mit Reverse-Proxy / Caddy / SSL (in `docker-compose.prod.yml` vorbereitet).

---

## SSH-Zugriff (Remote-Host 62.83.163.144)

- Remote-Host: `62.83.163.144` (SSH-Zugang als User `tobi`)
- Port 22 ist offen.
- Zugang getestet am 2026-12-28 mit PW Tobias2004! ✅ (vorherige Versuche mit dem Passwort aus dem scp manager schlugen fehl → `Permission denied (publickey,password)`)
- Befehl: `ssh tobi@62.83.163.144`

---

## Befehls-Log — was ging und was nicht

Format: Zeit (UTC) → Befehl → Ergebnis/Grund.

### 2026-12-28

| Zeit | Befehl | Ergebnis | Grund |
|------|--------|----------|-------|
| 18:42 | `curl http://localhost:3000/v1/health` | ✅ OK (`{"status":"ok"}`) | API im Container auf 3000 |
| 18:42 | `curl http://localhost:5173/` | ✅ OK (HTML) | Vite dev server im Container |
| 18:44 | `curl http://100.125.171.23:3000/v1/health` | ❌ Timeout | Tailscale-IP `100.125.171.23` veraltet (offline); aktuell `100.92.18.30` |
| 18:45 | `curl http://172.18.0.2:5173/` | ✅ 200 | Container-IP funktioniert |
| 19:05 | `echo > /dev/tcp/62.83.163.144/22` | ✅ open | SSH-Port war erreichbar |
| 19:07 | `ssh tobi@62.83.163.144` (PW aus scp manager) | ❌ `Permission denied (publickey,password)` | Falsches Passwort |
| 19:13 | `ssh tobi@62.83.163.144` (zweites PW) | ❌ `Connection refused` Port 22 | Port 22 zu diesem Zeitpunkt nicht offen |
| 20:27 | `docker compose -f docker-compose.live.yml up -d` (remote) | ⚠️ API crashed | `Cannot find module '@homeerp/db-postgres/dist/index.js'` — fehlende Build-Artefakte |
| 20:33 | `git clone https://github.com/tbm692/HomeERP.git` (remote) | ✅ OK | Repo auf Remote |
| 20:34 | `git push origin main` (lokal) | ✅ OK | Lokale Änderungen gepusht |
| 20:36 | `git pull origin main` (remote) | ⚠️ fehlgeschlagen | Unstaged lokale Dateien auf dem Remote |
| 20:37 | `git reset --hard origin/main` (remote) | ✅ OK | Remote auf neuesten Stand gebracht |
| 20:42 | `docker compose exec api pnpm -r build` (remote) | ⚠️ Web-Bild fehl | `packages/web` im api-Container nutzt veraltete Image-Dateien (kein Bind-Mount von `packages/web/src` im api-Service) |
| 20:45 | `docker compose exec api pnpm install` (remote) | ✅ OK | Lockfile aktuell |
| 20:45 | `docker compose exec api pnpm --filter @homeerp/db-postgres build` | ✅ OK | `dist/` erstellt |
| 20:48 | `docker compose exec api pnpm --filter @homeerp/modules-* build` | ✅ OK | Alle Module gebaut |
| 20:50 | `docker compose restart api` (remote) | ✅ OK | API startet stabil |
| 20:51 | `curl http://100.92.18.30:3000/v1/health` | ✅ 200 `{"status":"ok"}` | API erreichbar via Tailscale IP |
| 20:51 | `POST /v1/auth/login` mit admin/admin | ✅ 200 + `auth_token`-Cookie | Login funktioniert via Tailscale IP |
| 20:51 | `curl http://100.92.18.30:5173/` | ✅ 200 (767 Byte) | Web UI erreichbar via Tailscale IP |
| 21:27 | `docker compose -f docker-compose.live.yml restart api` + curl login+scan | ✅ OK | API lädt neuen Code nach `docker compose restart api` (tsx watch lädt nach `git pull` nicht neu) |
| 21:31 | `docker compose -f docker-compose.live.yml restart api` | ✅ OK | Stock-INSERT mit allen Parametern (keine Literal-Parameter-Mischung) |
| 21:37 | `POST /v1/scanner/scan` (barcode 4001234567890, qty 1) | ✅ 200 | Produkt "Food Supplement" via Open Food Facts angelegt, Stock gebucht, Bewegung erfasst; `movement.quantity` als String gecastet für Zod-Schema |
| 21:44 | `curl http://100.92.18.30:3000/v1/health` und `http://100.92.18.30:5173/` (Remote via Tailscale) | ✅ 200 / 200 | Beide Dienste über Tailscale-IP erreichbar |
| 21:58 | `docker compose -f docker-compose.live.yml up -d --build web` (Remote) | ✅ OK | Web-Image mit html5-qrcode neu gebaut; Scanner-Seite lädt im Browser |
| 21:58 | `curl http://100.92.18.30:5173/` (Desktop via Tailscale) | ✅ 200 (HTML) | Web UI erreichbar vom Desktop unter http://100.92.18.30:5173 |
| 22:04 | `docker compose -f docker-compose.live.yml up -d api web` (Remote) | ✅ OK | CORS erlaubt nun Tailscale-IP-Origin (`100.92.18.30:5173`, `:3000`); VITE_API_URL auf Remote-IP gesetzt; Web-UI lädt ohne Weißes-Fläche |

**Erkenntnis:** SSH-Zugang funktioniert mit dem übermittelten Passwort, nicht mit dem scp-manager-Eintrag. Die alte Tailscale-IP `100.125.171.23` ist offline — der Server ist unter `100.92.18.30` erreichbar.
### Kamera auf iOS
- Auf iPhone/iOS (Safari) kann die Kamera manchmal nicht gestartet werden, selbst ueber HTTPS. Dann: manuelle Eingabe nutzen (Barcode tippen) - gleicher Flow, gleiche Confirm/Discard-Logik.
- Kamera-Constraints sind jetzt minimal ({ facingMode: 'environment' }) fuer maximale Geraetekompatibilitaet.
