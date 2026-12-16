# HomeERP Deployment Guide

## Prerequisites

- Domain name with DNS access
- Server with Docker + Docker Compose (2GB+ RAM)
- SMTP credentials for emails (optional)
- Let's Encrypt rate limits awareness

## Quick Start (Production)

```bash
# 1. Clone repo
git clone https://github.com/tbm692/HomeERP.git
cd HomeERP

# 2. Configure environment
cp .env.example .env
# Edit .env with your values (see below)

# 3. Deploy
docker compose -f docker-compose.prod.yml up -d

# 4. Run migrations
docker compose -f docker-compose.prod.yml exec api pnpm run migrate

# 5. Create initial admin user
docker compose -f docker-compose.prod.yml exec api pnpm run create-admin
```

## Environment Variables (`.env`)

| Variable | Description | Required | Example |
|----------|-------------|----------|---------|
| `DOMAIN` | Your domain (no protocol) | Yes | `homeerp.example.com` |
| `LETSENCRYPT_EMAIL` | Email for TLS certs | Yes | `admin@example.com` |
| `POSTGRES_PASSWORD` | Strong random password | Yes | `changeme123` |
| `JWT_SECRET` | 64-char random string | Yes | `openssl rand -hex 32` |
| `COOKIE_SECRET` | 64-char random string | Yes | `openssl rand -hex 32` |
| `MQTT_USERNAME` | Mosquitto username | Yes | `homeerp` |
| `MQTT_PASSWORD` | Mosquitto password | Yes | `changeme123` |
| `LOG_LEVEL` | Log level | No | `info` |
| `SMTP_HOST` | SMTP server | No | `smtp.example.com` |
| `SMTP_PORT` | SMTP port | No | `587` |
| `SMTP_USER` | SMTP username | No | `noreply@example.com` |
| `SMTP_PASS` | SMTP password | No | `changeme` |
| `EMAIL_FROM` | From address | No | `HomeERP <noreply@example.com>` |

### Generate Secrets
```bash
# JWT_SECRET & COOKIE_SECRET (run twice)
openssl rand -hex 32

# POSTGRES_PASSWORD, MQTT_PASSWORD
openssl rand -base64 24
```

## Docker Compose Files

### Production (`docker-compose.prod.yml`)
- Caddy (reverse proxy + TLS)
- API (Node.js)
- Web (Nginx + React build)
- PostgreSQL
- Mosquitto

All with health checks, restart policies, and named volumes.

### Development (`docker-compose.dev.yml`)
- PostgreSQL (port 5432)
- Mosquitto (ports 1883, 9001)

No Caddy, no Web container — run API and Web locally via `pnpm dev`.

## Caddy Configuration

Automatic HTTPS via Let's Encrypt:
- Redirects `www` → apex
- Security headers (HSTS, CSP, etc.)
- API routes (`/v1/*`) → `api:3000`
- Web routes (`/*`) → `web:80`

Customize `Caddyfile` for additional domains or headers.

## Database Migrations

```bash
# Run migrations
docker compose -f docker-compose.prod.yml exec api pnpm run migrate

# Create new migration (dev)
pnpm --filter @homeerp/db-postgres run migrate:create --name "add_feature"

# View migration status
docker compose -f docker-compose.prod.yml exec postgres psql -U homeerp -d homeerp -c "\d drizzle_migrations"
```

## Initial Admin User

```bash
# Via CLI (after migrations)
docker compose -f docker-compose.prod.yml exec api pnpm run create-admin -- --email admin@example.com --password "securepass"

# Or via API
curl -X POST https://your-domain.com/v1/admin/users \
  -H "Content-Type: application/json" \
  -d '{"email":"admin@example.com","password":"securepass","name":"Admin","isAdmin":true}'
```

## Backup Strategy

### PostgreSQL
```bash
# Backup
docker compose -f docker-compose.prod.yml exec -T postgres pg_dump -U homeerp homeerp > backup-$(date +%F).sql

# Restore
cat backup-2026-12-15.sql | docker compose -f docker-compose.prod.yml exec -T postgres psql -U homeerp homeerp
```

### Volumes
```bash
# Backup all volumes
docker run --rm -v homeerp_postgres_data:/data -v $(pwd):/backup alpine tar czf /backup/postgres-backup.tar.gz /data
docker run --rm -v homeerp_mosquitto_data:/data -v $(pwd):/backup alpine tar czf /backup/mosquitto-backup.tar.gz /data
```

## Monitoring & Logs

```bash
# View logs
docker compose -f docker-compose.prod.yml logs -f api
docker compose -f docker-compose.prod.yml logs -f web
docker compose -f docker-compose.prod.yml logs -f postgres

# Health checks
curl https://your-domain.com/v1/health
curl https://your-domain.com/v1/health/ready
```

## Scaling Considerations

### Horizontal Scaling (API)
- Run multiple API replicas behind Caddy
- Shared PostgreSQL + Redis for sessions
- Sticky sessions not needed (stateless JWT)

### Database
- Read replicas for heavy read workloads
- Connection pooling (PgBouncer)
- Partitioning for `stock_movements`, `audit_log`

### MQTT
- Mosquitto clustering (future)
- Or migrate to EMQX/VerneMQ for HA

## Troubleshooting

| Issue | Check |
|-------|-------|
| TLS not working | DNS A record points to server; port 80/443 open |
| API 502 | `docker logs homeerp-api` — check DB connection |
| Web blank page | `docker logs homeerp-web` — check nginx config |
| MQTT connection refused | `docker logs homeerp-mosquitto`; check credentials |
| Migrations fail | Run manually: `docker compose exec api pnpm migrate` |

## Updating

```bash
# Pull latest
git pull origin main

# Rebuild & restart (zero-downtime for API if multiple replicas)
docker compose -f docker-compose.prod.yml build --pull
docker compose -f docker-compose.prod.yml up -d

# Run migrations
docker compose -f docker-compose.prod.yml exec api pnpm run migrate
```

## Rollback

```bash
# Git rollback
git revert <commit>
git push origin main

# Or Docker image rollback
docker compose -f docker-compose.prod.yml up -d --scale api=0
docker tag homeerp/api:previous homeerp/api:latest
docker compose -f docker-compose.prod.yml up -d
```

## Security Checklist (Pre-Production)

- [ ] Strong `POSTGRES_PASSWORD`, `JWT_SECRET`, `COOKIE_SECRET`
- [ ] `MQTT_USERNAME`/`MQTT_PASSWORD` set
- [ ] Caddy email is monitored
- [ ] `CORS_ORIGIN` = your domain only
- [ ] Firewall: only 80, 443, 22 (SSH) open
- [ ] Fail2ban on SSH
- [ ] Regular backup schedule configured
- [ ] Log aggregation (optional: Loki, Datadog)
