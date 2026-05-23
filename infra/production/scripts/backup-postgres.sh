#!/usr/bin/env bash
set -euo pipefail
umask 077

DEPLOY_ROOT="${LINGBASE_DEPLOY_ROOT:-/opt/lingbase}"
ENV_FILE="${LINGBASE_ENV_FILE:-$DEPLOY_ROOT/infra/production/.env.production}"
BACKUP_DIR="${LINGBASE_BACKUP_DIR:-$DEPLOY_ROOT/backups/postgres}"
RETENTION_DAYS="${LINGBASE_BACKUP_RETENTION_DAYS:-14}"
BACKUP_OBJECT_PREFIX="${LINGBASE_BACKUP_OBJECT_PREFIX:-backups/postgres}"
UPLOAD_TO_STORAGE="${LINGBASE_BACKUP_UPLOAD_TO_STORAGE:-true}"

if [ ! -f "$ENV_FILE" ]; then
  echo "Missing production env file: $ENV_FILE" >&2
  exit 1
fi

set -a
# shellcheck disable=SC1090
source "$ENV_FILE"
set +a

case "$(readlink -f "$BACKUP_DIR")" in
  "$(readlink -f "$DEPLOY_ROOT")"/backups/*) ;;
  *)
    echo "Refusing to write backups outside $DEPLOY_ROOT/backups: $BACKUP_DIR" >&2
    exit 1
    ;;
esac

install -d -m 700 "$BACKUP_DIR"

timestamp="$(date -u +%Y%m%dT%H%M%SZ)"
output="$BACKUP_DIR/postgres-${POSTGRES_DB}-${timestamp}.sql.gz"
manifest="$BACKUP_DIR/postgres-${POSTGRES_DB}-${timestamp}.manifest"

docker exec -e PGPASSWORD="$POSTGRES_PASSWORD" lingbase-postgres \
  pg_dump -U "$POSTGRES_USER" -d "$POSTGRES_DB" --no-owner --no-privileges \
  | gzip -9 > "$output"

gzip -t "$output"
sha256sum "$output" > "${output}.sha256"
{
  echo "created_at=$timestamp"
  echo "database=$POSTGRES_DB"
  echo "file=$(basename "$output")"
  echo "bytes=$(stat -c%s "$output")"
  echo "sha256=$(cut -d' ' -f1 "${output}.sha256")"
} > "$manifest"

if [ "$UPLOAD_TO_STORAGE" = "true" ]; then
  object_key="${BACKUP_OBJECT_PREFIX%/}/$(basename "$output")"
  size_bytes="$(stat -c%s "$output")"
  upload_script="$(mktemp)"

  cat > "$upload_script" <<'NODE'
import { PutObjectCommand, S3Client } from "@aws-sdk/client-s3";

const client = new S3Client({
  endpoint: process.env.S3_ENDPOINT,
  region: process.env.S3_REGION,
  forcePathStyle: process.env.S3_FORCE_PATH_STYLE === "true",
  requestChecksumCalculation: process.env.S3_REQUEST_CHECKSUM_CALCULATION ?? "WHEN_REQUIRED",
  responseChecksumValidation: process.env.S3_RESPONSE_CHECKSUM_VALIDATION ?? "WHEN_REQUIRED",
  credentials: {
    accessKeyId: process.env.S3_ACCESS_KEY,
    secretAccessKey: process.env.S3_SECRET_KEY
  }
});

await client.send(
  new PutObjectCommand({
    Bucket: process.env.S3_BUCKET,
    Key: process.env.LINGBASE_BACKUP_OBJECT_KEY,
    Body: process.stdin,
    ContentLength: Number(process.env.LINGBASE_BACKUP_SIZE_BYTES),
    ContentType: "application/gzip"
  })
);

console.log(
  JSON.stringify({
    bucket: process.env.S3_BUCKET,
    key: process.env.LINGBASE_BACKUP_OBJECT_KEY,
    bytes: Number(process.env.LINGBASE_BACKUP_SIZE_BYTES)
  })
);
NODE

  docker cp "$upload_script" lingbase-api:/app/lingbase-upload-backup.mjs
  rm -f "$upload_script"
  docker exec -i \
    -e LINGBASE_BACKUP_OBJECT_KEY="$object_key" \
    -e LINGBASE_BACKUP_SIZE_BYTES="$size_bytes" \
    lingbase-api sh -lc "cd /app && node /app/lingbase-upload-backup.mjs" < "$output"
  docker exec lingbase-api rm -f /app/lingbase-upload-backup.mjs >/dev/null 2>&1 || true
fi

find "$BACKUP_DIR" -type f -name "postgres-*.sql.gz" -mtime +"$RETENTION_DAYS" -delete
find "$BACKUP_DIR" -type f -name "postgres-*.sql.gz.sha256" -mtime +"$RETENTION_DAYS" -delete
find "$BACKUP_DIR" -type f -name "postgres-*.manifest" -mtime +"$RETENTION_DAYS" -delete

echo "$output"
