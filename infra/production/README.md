# LingBase production deployment

This stack is for a first private deployment on one ECS instance.

Only Nginx is exposed to the public internet. Postgres, Redis, MinIO, API, and Dashboard stay on the Docker network.

## First boot

```bash
cd /opt/lingbase
cp infra/production/.env.production.example infra/production/.env.production
nano infra/production/.env.production
printf 'basevora-admin:%s\n' "$(openssl passwd -apr1)" > infra/production/nginx/.htpasswd
docker compose --env-file infra/production/.env.production -f infra/production/docker-compose.yml up -d --build
```

## Verify

```bash
curl -i http://127.0.0.1/
curl -i http://127.0.0.1/api/health
curl -i http://127.0.0.1/api/v0/runtime/status
```

Open the dashboard through the configured domain. The dashboard is protected by Basic Auth:

```text
https://basevora.tokenaicloud.com
```

## Backups

Install the daily production backup timer on the ECS host:

```bash
install -m 0755 infra/production/scripts/backup-postgres.sh /usr/local/bin/lingbase-backup-postgres
install -m 0755 infra/production/scripts/backup-config.sh /usr/local/bin/lingbase-backup-config
install -m 0755 infra/production/scripts/backup-production.sh /usr/local/bin/lingbase-backup-production
install -m 0644 infra/production/systemd/lingbase-production-backup.service /etc/systemd/system/
install -m 0644 infra/production/systemd/lingbase-production-backup.timer /etc/systemd/system/
systemctl daemon-reload
systemctl enable --now lingbase-production-backup.timer
```

Postgres backups are written to `/opt/lingbase/backups/postgres` and retained for 14 days.
Config backups are written to `/opt/lingbase/backups/config` and retained for 30 days.
When `LINGBASE_BACKUP_UPLOAD_TO_STORAGE=true`, each dump is also uploaded to
`${S3_BUCKET}/backups/postgres/`.

Restore steps are documented in [RESTORE.md](./RESTORE.md).

## Health checks

Install the 10-minute host health check timer:

```bash
install -m 0755 infra/production/scripts/health-check.sh /usr/local/bin/lingbase-health-check
install -m 0644 infra/production/systemd/lingbase-health-check.service /etc/systemd/system/
install -m 0644 infra/production/systemd/lingbase-health-check.timer /etc/systemd/system/
systemctl daemon-reload
systemctl enable --now lingbase-health-check.timer
```

Health checks write to `/opt/lingbase/backups/health/health.log` and fail if containers are down, healthchecks are unhealthy, API health fails, disk usage is high, or API error logs appear.

## Notes

- Keep `LINGBASE_CONTROL_PLANE_TOKEN` server-side only. Nginx injects it only for protected control-plane routes.
- Keep `infra/production/nginx/.htpasswd` out of git. Rotate it before sharing the console with a new operator.
- Do not expose Postgres, Redis, MinIO, or API ports in the ECS security group.
- Replace MinIO with Alibaba Cloud OSS after the first smoke deployment if the product flow is stable. See [OSS.md](./OSS.md).
- Configure SMTP Auth delivery before opening signup or password reset to customers. See [AUTH-DELIVERY.md](./AUTH-DELIVERY.md).
- Configure Tencent Cloud SMS only after the SMS sign and template are approved. See [SMS.md](./SMS.md).
- Keep `PUBLIC_SIGNUP_ENABLED=false` for the current controlled commercial mode. Only set it to `true` after founder approval, signup abuse controls, customer support, notifications, and payment conversion handling are ready.
- Keep `PUBLIC_PILOT_LEADS_ENABLED=false` while the public intake path is closed. Only set it to `true` if an external application form is intentionally reopened.
