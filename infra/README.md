# LingBase Local Infrastructure

Start local dependencies:

```bash
docker compose -f infra/docker/docker-compose.yml up -d
```

Services:

- Postgres: `localhost:5432`
- Redis: `localhost:6379`
- MinIO API: `http://localhost:9000`
- MinIO Console: `http://localhost:9001`

Default local credentials are for development only.

