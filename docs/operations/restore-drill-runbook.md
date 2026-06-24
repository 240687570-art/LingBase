# Basevora Postgres Restore Drill Runbook
## Date: 2026-06-15 | Status: Prepared (requires SSH access to execute)

### Preconditions
- SSH access to root@123.57.62.22
- Docker Compose stack running
- Backup files exist under /opt/lingbase/backups/postgres/
- At least one .sql.gz backup from the last 24 hours

### Step 1: Verify latest backup integrity
```bash
ssh root@123.57.62.22
cd /opt/lingbase/backups/postgres
LATEST=$(ls -t postgres-lingbase-*.sql.gz | head -1)
echo "Latest backup: $LATEST"
sha256sum -c ${LATEST}.sha256
gzip -t $LATEST
echo "Backup integrity: OK"
```

### Step 2: Take a pre-restore snapshot
```bash
cd /opt/lingbase
docker exec -e PGPASSWORD="$POSTGRES_PASSWORD" lingbase-postgres \
  pg_dump -U lingbase -d lingbase --no-owner --no-privileges \
  | gzip -9 > /opt/lingbase/backups/postgres/pre-restore-snapshot-$(date -u +%Y%m%dT%H%M%SZ).sql.gz
```

### Step 3: Stop API and Dashboard
```bash
cd /opt/lingbase
docker compose --env-file infra/production/.env.production -f infra/production/docker-compose.yml stop api dashboard
```

### Step 4: Restore from backup
```bash
source infra/production/.env.production
zcat $LATEST | docker exec -i -e PGPASSWORD="$POSTGRES_PASSWORD" lingbase-postgres \
  psql -U "$POSTGRES_USER" -d "$POSTGRES_DB"
```

### Step 5: Restart services
```bash
docker compose --env-file infra/production/.env.production -f infra/production/docker-compose.yml up -d api dashboard
sleep 10
```

### Step 6: Verify restoration
```bash
curl -fsS https://basevora.tokenaicloud.com/api/health
curl -fsS https://basevora.tokenaicloud.com/api/v0/runtime/status
curl -fsS https://basevora.tokenaicloud.com/
```

### Step 7: Functional verification
- Open https://basevora.tokenaicloud.com in browser
- Log in with existing account
- Verify projects are listed
- Verify API key verification works
- Verify database tables are accessible
- Verify storage buckets show objects

### Acceptance Criteria
- [ ] API health returns 200
- [ ] Runtime status returns ok: true
- [ ] Dashboard loads without errors
- [ ] Existing projects visible
- [ ] API key verification succeeds
- [ ] Database tables accessible
- [ ] Storage upload/download works
