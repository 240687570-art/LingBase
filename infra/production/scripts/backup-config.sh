#!/usr/bin/env bash
set -euo pipefail
umask 077

DEPLOY_ROOT="${LINGBASE_DEPLOY_ROOT:-/opt/lingbase}"
BACKUP_DIR="${LINGBASE_CONFIG_BACKUP_DIR:-$DEPLOY_ROOT/backups/config}"
RETENTION_DAYS="${LINGBASE_CONFIG_BACKUP_RETENTION_DAYS:-30}"

case "$(readlink -f "$BACKUP_DIR")" in
  "$(readlink -f "$DEPLOY_ROOT")"/backups/*) ;;
  *)
    echo "Refusing to write backups outside $DEPLOY_ROOT/backups: $BACKUP_DIR" >&2
    exit 1
    ;;
esac

install -d -m 700 "$BACKUP_DIR"

timestamp="$(date -u +%Y%m%dT%H%M%SZ)"
archive="$BACKUP_DIR/config-${timestamp}.tar.gz"
manifest="$BACKUP_DIR/config-${timestamp}.manifest"

cd "$DEPLOY_ROOT"

tar -czf "$archive" \
  infra/production/.env.production \
  infra/production/docker-compose.yml \
  infra/production/dashboard.nginx.conf \
  infra/production/nginx/templates \
  infra/production/nginx/.htpasswd \
  infra/production/*.md \
  2>/dev/null

gzip -t "$archive"
sha256sum "$archive" > "${archive}.sha256"
{
  echo "created_at=$timestamp"
  echo "file=$(basename "$archive")"
  echo "bytes=$(stat -c%s "$archive")"
  echo "sha256=$(cut -d' ' -f1 "${archive}.sha256")"
  echo "contains_secret_material=true"
} > "$manifest"

find "$BACKUP_DIR" -type f -name "config-*.tar.gz" -mtime +"$RETENTION_DAYS" -delete
find "$BACKUP_DIR" -type f -name "config-*.tar.gz.sha256" -mtime +"$RETENTION_DAYS" -delete
find "$BACKUP_DIR" -type f -name "config-*.manifest" -mtime +"$RETENTION_DAYS" -delete

echo "$archive"
