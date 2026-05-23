# LingBase Local Infrastructure

Start local stack:

```bash
docker compose -f infra/docker/docker-compose.yml up -d
```

Services:

- API: `http://localhost:4300`
- Postgres: `localhost:5432`
- Redis: `localhost:6379`
- MinIO API: `http://localhost:9000`
- MinIO Console: `http://localhost:9001`

Default local credentials are for development only.

Smoke test:

```bash
npm run test:smoke
```

The smoke test skips cleanly when the API or Postgres is not running.

To include the real Storage upload/confirm path after MinIO is running:

```bash
$env:LINGBASE_SMOKE_STORAGE_UPLOAD="1"
npm run test:smoke
```

## Windows Native Fallback

If Docker Desktop cannot start because virtualization or WSL2 is unavailable, use the native Windows runtime guide:

- `docs/operations/windows-native-local-runtime.md`
