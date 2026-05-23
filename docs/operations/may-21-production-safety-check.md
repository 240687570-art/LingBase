# May 21 Production Safety Check

Date: 2026-05-21

Target: add the first production backup, restore, and health-check safety net for `https://basevora.tokenaicloud.com`.

## Result

Status: passed.

Production now has daily database/config backups, a 10-minute host health check, and a restore drill record.

## Installed Timers

- `lingbase-production-backup.timer`
  - Schedule: daily at 03:20 CST.
  - Service: `lingbase-production-backup.service`.
  - Writes Postgres dumps to `/opt/lingbase/backups/postgres`.
  - Writes config archives to `/opt/lingbase/backups/config`.
  - Uploads Postgres dumps to OSS at `basevora-prod/backups/postgres/`.
- `lingbase-health-check.timer`
  - Schedule: every 10 minutes.
  - Service: `lingbase-health-check.service`.
  - Writes health logs to `/opt/lingbase/backups/health/health.log`.

## Manual Backup Smoke

- Postgres backup created: `postgres-lingbase-20260521T043055Z.sql.gz`.
- Config backup created: `config-20260521T043055Z.tar.gz`.
- Postgres backup uploaded to OSS: `backups/postgres/postgres-lingbase-20260521T043055Z.sql.gz`.
- SHA256 files and manifests were created beside both local backups.

## Restore Drill

The latest Postgres backup was restored into a temporary database named `lingbase_restore_check`.

Checks:

- Backup SHA256 verification passed.
- Gzip verification passed.
- Restore completed with `ON_ERROR_STOP=1`.
- Restored control schema table count: 12.
- Restored project count: 10.
- Temporary restore database was dropped after verification.

## Health Check Smoke

The health check passed with:

- Container status: running.
- Postgres, Redis, and MinIO health: healthy.
- API health endpoint: reachable.
- Public API health endpoint: reachable.
- Disk usage: 12%.
- API error logs in the last 10 minutes: 0.

## Runbook

Restore steps are documented in `infra/production/RESTORE.md`.

Config backups include secret material and must not be copied into chat, email, or git.
