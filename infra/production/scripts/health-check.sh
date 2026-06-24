#!/usr/bin/env bash
set -euo pipefail

DEPLOY_ROOT="${LINGBASE_DEPLOY_ROOT:-/opt/lingbase}"
ENV_FILE="${LINGBASE_ENV_FILE:-$DEPLOY_ROOT/infra/production/.env.production}"
LOG_DIR="${LINGBASE_HEALTH_LOG_DIR:-$DEPLOY_ROOT/backups/health}"
STATUS_DIR="${LINGBASE_STATUS_DIR:-$DEPLOY_ROOT/infra/production/public-site}"
DISK_WARN_PERCENT="${LINGBASE_DISK_WARN_PERCENT:-80}"
MEM_WARN_PERCENT="${LINGBASE_MEM_WARN_PERCENT:-90}"
CPU_WARN_PERCENT="${LINGBASE_CPU_WARN_PERCENT:-90}"
ALERT_COOLDOWN_MINUTES="${LINGBASE_ALERT_COOLDOWN_MINUTES:-30}"

if [ ! -f "$ENV_FILE" ]; then
  echo "Missing production env file: $ENV_FILE" >&2
  exit 1
fi

set -a
source "$ENV_FILE"
set +a

install -d -m 750 "$LOG_DIR"
install -d -m 755 "$STATUS_DIR"

timestamp="$(date -u +%Y-%m-%dT%H:%M:%SZ)"
status="ok"
messages=()

record_failure() {
  status="failed"
  messages+=("$1")
}

# Container status
for container in lingbase-nginx lingbase-dashboard lingbase-api lingbase-postgres lingbase-redis lingbase-minio; do
  state="$(docker inspect -f '{{.State.Status}}' "$container" 2>/dev/null || true)"
  if [ "$state" != "running" ]; then
    record_failure "$container is $state"
  fi
done

# Container health checks
for container in lingbase-postgres lingbase-redis lingbase-minio; do
  health="$(docker inspect -f '{{if .State.Health}}{{.State.Health.Status}}{{else}}none{{end}}' "$container" 2>/dev/null || true)"
  if [ "$health" != "healthy" ]; then
    record_failure "$container health is $health"
  fi
done

# API internal health
if ! docker exec lingbase-api node -e "fetch('http://127.0.0.1:4300/health').then((r)=>process.exit(r.ok ? 0 : 1)).catch(()=>process.exit(1))"; then
  record_failure "container API health check failed"
fi

# Public API health
if ! curl -fsS --max-time 15 "https://${LINGBASE_SERVER_NAME:-basevora.tokenaicloud.com}/api/health" >/dev/null; then
  record_failure "public API health check failed"
fi

# Postgres
if ! docker exec -e PGPASSWORD="$POSTGRES_PASSWORD" lingbase-postgres pg_isready -U "$POSTGRES_USER" -d "$POSTGRES_DB" >/dev/null; then
  record_failure "Postgres pg_isready failed"
fi

# Disk usage
disk_percent="$(df -P "$DEPLOY_ROOT" | awk 'NR==2 { gsub(/%/, "", $5); print $5 }')"
if [ "${disk_percent:-0}" -ge "$DISK_WARN_PERCENT" ]; then
  record_failure "disk usage is ${disk_percent}%"
fi

# Memory usage
mem_percent="$(free | awk '/Mem:/ { printf "%.0f", $3/$2*100 }')"
if [ "${mem_percent:-0}" -ge "$MEM_WARN_PERCENT" ]; then
  record_failure "memory usage is ${mem_percent}%"
fi

# CPU load (1min average)
cpu_cores="$(nproc)"
cpu_load="$(awk '{print $1}' /proc/loadavg)"
cpu_percent="$(awk "BEGIN { printf \"%.0f\", ($cpu_load / $cpu_cores) * 100 }")"
if [ "${cpu_percent:-0}" -ge "$CPU_WARN_PERCENT" ]; then
  record_failure "CPU usage is ${cpu_percent}%"
fi

# API error logs
api_error_count="$(docker logs --since 10m lingbase-api 2>&1 | grep -c '"level":50' || true)"
if [ "$api_error_count" -gt 0 ]; then
  record_failure "API emitted $api_error_count error log(s) in the last 10 minutes"
fi

# Build log line
line="$(printf '%s status=%s disk=%s%% mem=%s%% cpu=%s%% api_errors=%s' "$timestamp" "$status" "${disk_percent:-unknown}" "${mem_percent:-unknown}" "${cpu_percent:-unknown}" "$api_error_count")"
if [ "${#messages[@]}" -gt 0 ]; then
  line="$line failures=$(IFS=';'; echo "${messages[*]}")"
fi

echo "$line" | tee -a "$LOG_DIR/health.log"

# Write status JSON for public page
cat > "$STATUS_DIR/status.json" << JSONEOF
{
  "updated": "$timestamp",
  "status": "$status",
  "checks": {
    "disk_percent": "${disk_percent:-unknown}",
    "memory_percent": "${mem_percent:-unknown}",
    "cpu_percent": "${cpu_percent:-unknown}",
    "api_errors_10m": "$api_error_count"
  },
  "failures": [$(for msg in "${messages[@]}"; do printf '"%s",' "$msg"; done | sed 's/,$//')],
  "containers": {
    "nginx": "$(docker inspect -f '{{.State.Status}}' lingbase-nginx 2>/dev/null || echo 'unknown')",
    "dashboard": "$(docker inspect -f '{{.State.Status}}' lingbase-dashboard 2>/dev/null || echo 'unknown')",
    "api": "$(docker inspect -f '{{.State.Status}}' lingbase-api 2>/dev/null || echo 'unknown')",
    "postgres": "$(docker inspect -f '{{.State.Status}}' lingbase-postgres 2>/dev/null || echo 'unknown')",
    "redis": "$(docker inspect -f '{{.State.Status}}' lingbase-redis 2>/dev/null || echo 'unknown')",
    "minio": "$(docker inspect -f '{{.State.Status}}' lingbase-minio 2>/dev/null || echo 'unknown')"
  }
}
JSONEOF

# Send alert email on failure with cooldown
COOLDOWN_FILE="${LOG_DIR}/.last_alert"
if [ "$status" != "ok" ]; then
  should_alert=true
  if [ -f "$COOLDOWN_FILE" ]; then
    last_alert="$(cat "$COOLDOWN_FILE")"
    last_epoch="$(date -d "$last_alert" +%s 2>/dev/null || echo 0)"
    now_epoch="$(date +%s)"
    diff_minutes="$(( (now_epoch - last_epoch) / 60 ))"
    if [ "$diff_minutes" -lt "$ALERT_COOLDOWN_MINUTES" ]; then
      should_alert=false
    fi
  fi

  if [ "$should_alert" = true ]; then
    subject="Health Check FAILED - $(echo "${messages[@]:0:3}" | cut -c1-120)"
    body="LingBase health check FAILED at $timestamp\n\nFailures:\n$(printf '%s\n' "${messages[@]}")\n\nCPU: ${cpu_percent:-?}%  Memory: ${mem_percent:-?}%  Disk: ${disk_percent:-?}%\n\nFull log: $LOG_DIR/health.log\nStatus page: https://basevora.tokenaicloud.com/status"
    echo -e "$body" | python3 "$DEPLOY_ROOT/infra/production/scripts/send-alert-email.py" "$subject" 2>&1 | tee -a "$LOG_DIR/health.log"
    date -u +%Y-%m-%dT%H:%M:%SZ > "$COOLDOWN_FILE"
  fi
fi

# Clean old logs
find "$LOG_DIR" -type f -name "health.log.*" -mtime +30 -delete

if [ "$status" != "ok" ]; then
  exit 1
fi
