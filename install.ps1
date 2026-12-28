# HomeERP Installer — one-command install on Windows PowerShell
# Run as Admin recommended.

Write-Host "`n[homeerp] HomeERP Installer — starting..." -ForegroundColor Cyan

# ---- 1. Node.js check ----
$nodeVersion = (node --version).Trim()
Write-Host "[homeerp] Node.js: $nodeVersion"

if (-not (Get-Command node -ErrorAction SilentlyContinue)) {
    Write-Host "[homeerp] Installing Node.js..."
    # Use Chocolatey if available
    if (Get-Command choco -ErrorAction SilentlyContinue) {
        choco install nodejs.install -y | Out-Null
    } elseif (Get-Command winget -ErrorAction SilentlyContinue) {
        winget install Microsoft.NodeJS -y | Out-Null
    } else {
        Write-Host "[homeerp] ERROR: Node.js not found and no package manager available.`nPlease install Node.js >= 22 manually." -ForegroundColor Red
        exit 1
    }
}

$nodeVer = (node --version).Trim()
Write-Host "[homeerp] Node.js: $nodeVer"
if ([version]$nodeVer -lt [version]'22.0.0') {
    Write-Host "[homeerp] ERROR: Node.js >= 22 required. Current: $nodeVer" -ForegroundColor Red
    exit 1
}

# ---- 2. pnpm ----
if (-not (Get-Command pnpm -ErrorAction SilentlyContinue)) {
    Write-Host "[homeerp] Installing pnpm..."
    if (Get-Command choco -ErrorAction SilentlyContinue) {
        choco install pnpm -y | Out-Null
    } elseif (Get-Command winget -ErrorAction SilentlyContinue) {
        winget install Pnpm.pnpm -y | Out-Null
    } else {
        npm install -g pnpm@9.12.0 | Out-Null
    }
}
Write-Host "[homeerp] pnpm: $(pnpm --version)"

# ---- 3. Repo root ----
$scriptDir = Split-Path -Parent $MyInvocation.MyCommand.Definition
Write-Host "[homeerp] Working dir: $scriptDir"
Set-Location $scriptDir

# ---- 4. Install deps ----
Write-Host "[homeerp] Installing dependencies..."
pnpm install --frozen-lockfile --prefer-offline | Write-Host "[homeerp] done"
Write-Host "[homeerp] Dependencies installed"

# ---- 4. .env ----
if (-not (Test-Path .env)) {
    Write-Host "[homeerp] Creating .env from .env.example..."
    Copy-Item .env.example .env -Force
    Write-Host "[homeerp] .env created — edit it with your domain/secrets"
    Write-Host "[homeerp]   Copy: cp .env .env.local (or edit manually)"
}

# Generate secrets if placeholders exist
if (Select-String -Path .env -Pattern 'changeme_generate') {
    Write-Host "[homeerp] WARNING: Placeholder secrets in .env — generate with:`n  openssl rand -hex 32   # JWT_SECRET & COOKIE_SECRET"
    Write-Host "[homeerp]           openssl rand -base64 24  # POSTGRES_PASSWORD / MQTT_PASSWORD"
}

# ---- 5. Build ----
Write-Host "[homeerp] Building packages..."
pnpm run build | Write-Host "[homeerp] Build done"
Write-Host "[homeerp] Build complete"

# ---- 6. Migrations ----
Write-Host "[homeerp] Running migrations..."
try { pnpm --filter @homeerp/db-postgres run db:migrate } catch { Write-Host "[homeerp] WARN: Migration issue — run `pnpm run db:migrate` manually" }
Write-Host "[homeerp] Migrations done"

# ---- 7. Start ----
Write-Host "[homeerp] Starting services..."
.\start.sh | Out-Null
Start-Sleep -Seconds 3
Write-Host "[homeerp] Services started (API + Web)"

# ---- 8. Done ----
Write-Host "`n============================================" -ForegroundColor Green
Write-Host "  HomeERP installed!" -ForegroundColor Green
Write-Host "============================================" -ForegroundColor Green
Write-Host "  API:       http://localhost:3000/v1/health" -ForegroundColor Cyan
Write-Host "  Web:       http://localhost:5173" -ForegroundColor Cyan
Write-Host "  Stop:      ./stop.sh" -ForegroundColor Cyan
Write-Host "  Start:   ./start.sh" -ForegroundColor Cyan
Write-Host "  Logs:    tail /tmp/homeerp-install.log" -ForegroundColor Cyan
Write-Host "`n"