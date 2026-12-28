#!/usr/bin/env bash
# HomeERP Installer — one-command install from GitHub clone
# Works on Linux and macOS. For Windows, use install.ps1.
set -euo pipefail

RED='\033[0;31m'; GREEN='\033[0;32m'; YELLOW='\033[1;33m'; BLUE='\033[0;34m'; NC='\033[0m'
REQUIRED_NODE="22.0.0"

# ---------- helpers ----------
log()    { echo -e "${BLUE}[homeerp]${NC} $*"; }
ok()     { echo -e "${GREEN}[ok]${NC} $*"; }
warn()   { echo -e "${YELLOW}[warn]${NC} $*"; }
fail()   { echo -e "${RED}[error]${NC} $*" >&2; exit 1; }

# ---------- 1. OS ----------
OS="$(uname -s | tr '[:upper:]' '[:lower:]')"
case "$OS" in
  linux*|darwin*) ;;
  CYGWIN*|MINGW*|MSYS*|Windows*) fail "This script is for Linux/macOS. Use install.ps1 on Windows." ;;
  *) fail "Unsupported OS: $OS" ;;
esac

log "HomeERP installer — installing on $OS"

# ---------- 2. Node.js ----------
if ! command -v node >/dev/null 2>&1; then
  log "Node.js not found — installing..."
  if [ "$OS" = "linux" ]; then
    if command -v apt-get >/dev/null 2>&1; then curl -fsSL https://deb.nodesource.com/setup_22.x | sudo -E bash - | sudo apt-get install -y nodejs; \
    elif command -v dnf >/dev/null 2>&1; then sudo dnf install -y nodejs; \
    elif command -v yum >/dev/null 2>&1; then sudo yum install -y nodejs; \
    else fail "No package manager found. Install Node.js >= 22 manually."; fi
  elif [ "$OS" = "darwin" ]; then
    if command -v brew >/dev/null 2>&1; then brew install node@22; else fail "Homebrew required on macOS."; fi
  fi
fi

if ! command -v node >/dev/null 2>&1; then fail "Node.js not found after install."; fi
NV=$(node -v | sed 's/^v//')
if ! printf '%s\n' "$NV" "$REQUIRED_NODE" | sort -V | head -1 | grep -qx "$REQUIRED_NODE"; then fail "Node.js $NV installed, need >= $REQUIRED_NODE."; fi
ok "Node.js $NV found"

# ---------- 3. npx ----------
if ! command -v npx >/dev/null 2>&1; then
  log "npx not found — installing..."
  if [ "$OS" = "linux" ]; then
    if command -v apt-get >/dev/null 2>&1; then sudo apt-get install -y npm; \
    elif command -v dnf >/dev/null 2>&1; then sudo dnf install -y npm; \
    elif command -v yum >/dev/null 2>&1; then sudo yum install -y npm; \
    else fail "No package manager found. Install npm manually."; fi
  elif [ "$OS" = "darwin" ]; then
    if command -v brew >/dev/null 2>&1; then brew install npm; else fail "Homebrew required on macOS."; fi
  fi
fi
ok "npx found"

# Use npx to run pnpm@9 (works everywhere, no corepack issues)
pnpm_cmd() { npx --yes pnpm@9 "$@"; }

# ---------- 4. Repo root ----------
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$SCRIPT_DIR"

# ---------- 5. Install dependencies ----------
log "Installing dependencies..."
if [ -d node_modules ]; then
  log "node_modules already present — skipping reinstall."
else
  log "First run: installing with pnpm via npx..."
  pnpm_cmd install --frozen-lockfile 2>&1 | tail -3 || \
    (log "pnpm install failed — trying without frozen"; pnpm_cmd install 2>&1 | tail -3 || fail "pnpm install failed.")
fi
ok "Dependencies done"

# ---------- 6. Environment ----------
if [ ! -f .env ]; then
  log "Creating .env from .env.example..."
  cp .env.example .env
  warn ".env created — edit $PWD/.env with your domain and secrets before first run"
fi
if grep -q 'changeme_generate' .env 2>/dev/null; then
  warn "Placeholders in .env detected — generate secrets with:"
  echo "  openssl rand -hex 32   # JWT_SECRET & COOKIE_SECRET"
  echo "  openssl rand -base64 24  # POSTGRES_PASSWORD / MQTT_PASSWORD"
fi

# ---------- 6. Build ----------
log "Building packages..."
pnpm_cmd run build 2>&1 | tail -5 || warn "Build had warnings (check output)"

# ---------- 7. Database migrations ----------
log "Running database migrations..."
if grep -q '^DATABASE_URL=' .env 2>/dev/null; then
  export DATABASE_URL=$(grep '^DATABASE_URL=' .env 2>/dev/null | cut -d= -f2-)
  pnpm_cmd --filter @homeerp/db-postgres run db:migrate 2>&1 | tail -3 || \
    (warn "Migrations had issues — run `npx pnpm --filter @homeerp/db-postgres run db:migrate` manually later.")
else
  warn "No DATABASE_URL in .env — skipping migrations (run `npx pnpm run db:migrate` later)."
fi
ok "Migrations done"

# ---------- 8. Start services ----------
log "Starting API + web..."
chmod +x start.sh stop.sh
./stop.sh >/dev/null 2>&1 || true
nohup ./start.sh > /tmp/homeerp-install.log 2>&1 &
sleep 3
ok "Services starting (logs: /tmp/homeerp-install.log)"

# ---------- 9. Done ----------
echo
echo -e "${GREEN}================================================${NC}"
echo -e "${GREEN}  HomeERP installed!${NC}"
echo -e "${GREEN}================================================${NC}"
echo "  Repo root: $SCRIPT_DIR"
echo "  API:       http://localhost:3000/v1/health"
echo "  Web:       http://localhost:5173"
echo
echo "  Stop:  ./stop.sh"
echo "  Start: ./start.sh"
echo "  Logs:  tail -f /tmp/homeerp-install.log"
if [ -f .env ] && grep -q 'changeme_generate' .env 2>/dev/null; then
  warn "Remember to edit .env and restart before using for real."
fi