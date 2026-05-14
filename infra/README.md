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
