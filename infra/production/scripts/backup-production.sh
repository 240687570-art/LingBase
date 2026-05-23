#!/usr/bin/env bash
set -euo pipefail

DEPLOY_ROOT="${LINGBASE_DEPLOY_ROOT:-/opt/lingbase}"
POSTGRES_BACKUP_CMD="${LINGBASE_POSTGRES_BACKUP_CMD:-/usr/local/bin/lingbase-backup-postgres}"
CONFIG_BACKUP_CMD="${LINGBASE_CONFIG_BACKUP_CMD:-/usr/local/bin/lingbase-backup-config}"

if [ ! -x "$POSTGRES_BACKUP_CMD" ]; then
  POSTGRES_BACKUP_CMD="bash $DEPLOY_ROOT/infra/production/scripts/backup-postgres.sh"
fi

if [ ! -x "$CONFIG_BACKUP_CMD" ]; then
  CONFIG_BACKUP_CMD="bash $DEPLOY_ROOT/infra/production/scripts/backup-config.sh"
fi

$POSTGRES_BACKUP_CMD
$CONFIG_BACKUP_CMD
