#!/bin/bash
# LingBase Production Deployment
# Run this on your Linux server with Docker installed.

set -e

echo "=== LingBase Deployment ==="

cd "$(dirname "$0")/.."

# 1. Generate secrets
echo "[1/6] Generating secrets..."
API_KEY_PEPPER=$(openssl rand -hex 32)
JWT_SECRET=$(openssl rand -hex 32)
CONTROL_PLANE_TOKEN=$(openssl rand -hex 32)
POSTGRES_PASSWORD=$(openssl rand -hex 16)
MINIO_PASSWORD=$(openssl rand -hex 16)
S3_ACCESS=$(openssl rand -hex 10)
S3_SECRET=$(openssl rand -hex 16)

# 2. Write .env.production
echo "[2/6] Writing .env.production..."
cat > infra/production/.env.production << ENDENV
LINGBASE_ENV=production
LINGBASE_SERVER_NAME=_

POSTGRES_USER=lingbase
POSTGRES_PASSWORD=$POSTGRES_PASSWORD
POSTGRES_DB=lingbase

API_KEY_PEPPER=$API_KEY_PEPPER
JWT_SECRET=$JWT_SECRET
LINGBASE_CONTROL_PLANE_TOKEN=$CONTROL_PLANE_TOKEN
SESSION_TTL_SECONDS=604800

AUTH_RETURN_TEST_TOKENS=false
AUTH_DELIVERY_PROVIDER=smtp
AUTH_SMTP_HOST=
AUTH_SMTP_PORT=465
AUTH_SMTP_SECURE=true
AUTH_SMTP_USER=
AUTH_SMTP_PASSWORD=
AUTH_EMAIL_FROM=

SMS_PROVIDER=none

AI_RELAY_PROVIDER=none
AI_RELAY_REQUIRED_FOR_HOSTED=false
PUBLIC_SIGNUP_ENABLED=true
PUBLIC_PILOT_LEADS_ENABLED=false
FREE_PROJECT_LIMIT=2

FORGE_RUNNER_ENABLED=true
FORGE_RUNNER_REPOSITORY_ROOT=/workspace/lingbase
FORGE_RUNNER_MAX_COMMAND_TIMEOUT_SECONDS=180
FORGE_WRITEBACK_ALLOWED_PATH_PREFIXES=apps/,packages/,src/,docs/,scripts/
FORGE_WRITEBACK_REQUIRED_COMMANDS="npm run typecheck,npm run build"
FORGE_WRITEBACK_REQUIRED_BRANCH=main

STORAGE_PROVIDER=minio
S3_ENDPOINT=http://minio:9000
S3_REGION=local
S3_ACCESS_KEY=$S3_ACCESS
S3_SECRET_KEY=$S3_SECRET
S3_BUCKET=lingbase
S3_FORCE_PATH_STYLE=true
S3_ENSURE_BUCKET=true

MINIO_ROOT_USER=$S3_ACCESS
MINIO_ROOT_PASSWORD=$S3_SECRET
ENDENV

# 3. Create htpasswd
echo "[3/6] Creating dashboard access..."
printf 'admin:%s\n' "$(openssl passwd -apr1)" > infra/production/nginx/.htpasswd
echo "Dashboard login: admin / (password you just entered)"

# 4. Build and start
echo "[4/6] Building containers..."
docker compose --env-file infra/production/.env.production \
  -f infra/production/docker-compose.yml build --no-cache

echo "[5/6] Starting services..."
docker compose --env-file infra/production/.env.production \
  -f infra/production/docker-compose.yml up -d

# 5. Wait and verify
echo "[6/6] Verifying..."
sleep 5
curl -sf http://127.0.0.1/api/health && echo " API: OK"
curl -sf http://127.0.0.1/api/metrics | head -5 && echo " Metrics: OK"

echo ""
echo "=== Deployment complete ==="
echo "Dashboard: http://YOUR_HOST"
echo "API:       http://YOUR_HOST/api"
echo "Swagger:   http://YOUR_HOST/api/docs"
echo "Metrics:   http://YOUR_HOST/api/metrics"
echo ""
echo "Control plane token: $CONTROL_PLANE_TOKEN"