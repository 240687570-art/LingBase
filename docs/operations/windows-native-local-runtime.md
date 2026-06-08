# Windows Native Local Runtime

Use this path when Docker Desktop cannot start on a Windows workstation. The normal Docker Compose path is still preferred when virtualization is available.

## When To Use

Use the native path if Docker reports errors such as:

- `Docker Desktop is unable to start`
- `no virtualization available`
- WSL reports that virtualization must be enabled

This path keeps the API and Dashboard running from npm while Postgres and MinIO run as native Windows processes.

## Ports And Credentials

Local development defaults:

| Service | URL or port | Credentials |
| --- | --- | --- |
| API | `http://localhost:4300` | none for local control-plane routes unless `LINGBASE_CONTROL_PLANE_TOKEN` is set |
| Dashboard | `http://localhost:4301` | none |
| Postgres | `localhost:5432` | database `lingbase`, user `lingbase`, password `lingbase` |
| Redis | `localhost:6379` | none |
| MinIO API | `http://localhost:9000` | user `lingbase`, password `lingbase-secret` |
| MinIO Console | `http://localhost:9001` | user `lingbase`, password `lingbase-secret` |

These credentials are for local development only.

## Install Native Dependencies

Install PostgreSQL 16:

```powershell
winget install -e --id PostgreSQL.PostgreSQL.16 --accept-source-agreements --accept-package-agreements --silent --override "--mode unattended --unattendedmodeui none --superpassword lingbase --serverport 5432 --servicename postgresql-x64-16"
```

Create the local role and database:

```powershell
$env:PGPASSWORD = "lingbase"
$psql = "C:\Program Files\PostgreSQL\16\bin\psql.exe"
& $psql -h localhost -p 5432 -U postgres -d postgres -v ON_ERROR_STOP=1 -c "do `$`$ begin if not exists (select from pg_roles where rolname = 'lingbase') then create role lingbase login password 'lingbase'; else alter role lingbase with login password 'lingbase'; end if; end `$`$;"
& $psql -h localhost -p 5432 -U postgres -d postgres -v ON_ERROR_STOP=1 -c "create database lingbase owner lingbase;"
```

If the database already exists, the create database command will fail safely; continue after confirming the database exists:

```powershell
& $psql -h localhost -p 5432 -U lingbase -d lingbase -v ON_ERROR_STOP=1 -c "select current_user, current_database();"
```

Install MinIO:

```powershell
winget install -e --id MinIO.Server --accept-source-agreements --accept-package-agreements --silent
```

Install Redis for local distributed rate-limit checks:

```powershell
winget install -e --id Redis.Redis --accept-source-agreements --accept-package-agreements --silent
```

## Start Services

Start Postgres if it is not already running:

```powershell
Start-Service postgresql-x64-16
```

Start Redis if it is not already running:

```powershell
Start-Service Redis
& "C:\Program Files\Redis\redis-cli.exe" ping
```

Start MinIO from the project root:

```powershell
$env:MINIO_ROOT_USER = "lingbase"
$env:MINIO_ROOT_PASSWORD = "lingbase-secret"
New-Item -ItemType Directory -Force -Path .private\minio-data | Out-Null
minio server .private\minio-data --address ":9000" --console-address ":9001"
```

In separate terminals, start the API and Dashboard:

```powershell
$env:REDIS_URL = "redis://localhost:6379"
npm run dev:api
npm run dev:dashboard
```

If the API was already started before Postgres became available, restart it so schema setup runs against the live database.

## Verify

Health checks:

```powershell
Invoke-WebRequest -UseBasicParsing http://localhost:4300/health
Invoke-WebRequest -UseBasicParsing http://localhost:4300/v0/projects
Invoke-WebRequest -UseBasicParsing http://localhost:9000/minio/health/live
& "C:\Program Files\Redis\redis-cli.exe" ping
```

Smoke tests:

```powershell
npm run test:smoke
$env:LINGBASE_SMOKE_STORAGE_UPLOAD = "1"
npm run test:smoke
npm run test:redis-rate-limit
```

Full local quality gate:

```powershell
npm run typecheck
npm test
npm run build
npm run test:deployment-check
```

## Stop Services

Stop the API and Dashboard with `Ctrl+C` in their terminals.

Stop MinIO with `Ctrl+C` in its terminal.

Stop Postgres only if you do not want it to keep running locally:

```powershell
Stop-Service postgresql-x64-16
```

Stop Redis only if you do not want it to keep running locally:

```powershell
Stop-Service Redis
```

## Notes

- Redis is optional for quick local smoke. Without `REDIS_URL`, the API uses in-memory rate limiters and launch health reports a warning.
- Use `REDIS_URL=redis://localhost:6379` plus `npm run test:redis-rate-limit` for a local commercial-readiness check that matches production rate-limit behavior.
- MinIO data lives under `.private/minio-data`, which is ignored by Git.
- Do not put real production credentials in this local setup.
