# LingBase Production Restore

Use this when the ECS host or Postgres volume must be restored. Run commands as `root` on the server.

## Backup Locations

- Postgres dumps: `/opt/lingbase/backups/postgres/postgres-*.sql.gz`
- Config archives: `/opt/lingbase/backups/config/config-*.tar.gz`
- Health log: `/opt/lingbase/backups/health/health.log`
- Optional OSS copies: `${S3_BUCKET}/backups/postgres/`

Config archives contain secrets. Keep them mode `600` and do not copy them into chat, email, or git.

## Verify A Backup

```bash
cd /opt/lingbase/backups/postgres
sha256sum -c postgres-lingbase-YYYYMMDDTHHMMSSZ.sql.gz.sha256
gzip -t postgres-lingbase-YYYYMMDDTHHMMSSZ.sql.gz
```

## Restore Config

```bash
cd /opt/lingbase
tar -xzf /opt/lingbase/backups/config/config-YYYYMMDDTHHMMSSZ.tar.gz
chmod 600 infra/production/.env.production infra/production/nginx/.htpasswd
```

## Restore Postgres Into Existing Stack

This replaces database contents. Take a fresh backup first if the current state may still matter.

```bash
cd /opt/lingbase
docker compose --env-file infra/production/.env.production -f infra/production/docker-compose.yml stop api dashboard
source infra/production/.env.production
zcat /opt/lingbase/backups/postgres/postgres-lingbase-YYYYMMDDTHHMMSSZ.sql.gz \
  | docker exec -i -e PGPASSWORD="$POSTGRES_PASSWORD" lingbase-postgres \
      psql -U "$POSTGRES_USER" -d "$POSTGRES_DB"
docker compose --env-file infra/production/.env.production -f infra/production/docker-compose.yml up -d api dashboard
```

## Post-Restore Checks

```bash
/usr/local/bin/lingbase-health-check
curl -fsS https://basevora.tokenaicloud.com/api/health
curl -fsS https://basevora.tokenaicloud.com/api/v0/runtime/status
```

Confirm the dashboard opens and a project API key can be verified before sending traffic back to users.
