#!/usr/bin/env bash
set -euo pipefail

DEPLOY_ROOT="${LINGBASE_DEPLOY_ROOT:-/opt/lingbase}"
ENV_FILE="${LINGBASE_ENV_FILE:-$DEPLOY_ROOT/infra/production/.env.production}"
LOG_DIR="${LINGBASE_HEALTH_LOG_DIR:-$DEPLOY_ROOT/backups/health}"
DISK_WARN_PERCENT="${LINGBASE_DISK_WARN_PERCENT:-80}"

if [ ! -f "$ENV_FILE" ]; then
  echo "Missing production env file: $ENV_FILE" >&2
  exit 1
fi

set -a
# shellcheck disable=SC1090
source "$ENV_FILE"
set +a

install -d -m 750 "$LOG_DIR"

timestamp="$(date -u +%Y-%m-%dT%H:%M:%SZ)"
status="ok"
messages=()

record_failure() {
  status="failed"
  messages+=("$1")
}

for container in lingbase-nginx lingbase-dashboard lingbase-api lingbase-postgres lingbase-redis lingbase-minio; do
  state="$(docker inspect -f '{{.State.Status}}' "$container" 2>/dev/null || true)"
  if [ "$state" != "running" ]; then
    record_failure "$container is $state"
  fi
done

for container in lingbase-postgres lingbase-redis lingbase-minio; do
  health="$(docker inspect -f '{{if .State.Health}}{{.State.Health.Status}}{{else}}none{{end}}' "$container" 2>/dev/null || true)"
  if [ "$health" != "healthy" ]; then
    record_failure "$container health is $health"
  fi
done

if ! docker exec lingbase-api node -e "fetch('http://127.0.0.1:4300/health').then((r)=>process.exit(r.ok ? 0 : 1)).catch(()=>process.exit(1))"; then
  record_failure "container API health check failed"
fi

if ! curl -fsS --max-time 15 "https://${LINGBASE_SERVER_NAME}/api/health" >/dev/null; then
  record_failure "public API health check failed"
fi

if ! docker exec -e PGPASSWORD="$POSTGRES_PASSWORD" lingbase-postgres \
  pg_isready -U "$POSTGRES_USER" -d "$POSTGRES_DB" >/dev/null; then
  record_failure "Postgres pg_isready failed"
fi

disk_percent="$(df -P "$DEPLOY_ROOT" | awk 'NR==2 { gsub(/%/, "", $5); print $5 }')"
if [ "${disk_percent:-0}" -ge "$DISK_WARN_PERCENT" ]; then
  record_failure "disk usage is ${disk_percent}%"
fi

api_error_count="$(docker logs --since 10m lingbase-api 2>&1 | grep -c '"level":50' || true)"
if [ "$api_error_count" -gt 0 ]; then
  record_failure "API emitted $api_error_count error log(s) in the last 10 minutes"
fi

line="$(printf '%s status=%s disk_percent=%s api_error_count=%s' "$timestamp" "$status" "${disk_percent:-unknown}" "$api_error_count")"
if [ "${#messages[@]}" -gt 0 ]; then
  line="$line messages=$(IFS=';'; echo "${messages[*]}")"
fi

echo "$line" | tee -a "$LOG_DIR/health.log"

find "$LOG_DIR" -type f -name "health.log.*" -mtime +30 -delete

if [ "$status" != "ok" ]; then
  exit 1
fi
