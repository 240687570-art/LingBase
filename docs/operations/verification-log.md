# Verification Log

## 2026-05-13

Scope:

- Postgres-backed project repository implementation.
- Hashed API key storage implementation.
- One-time raw API key response shape.
- API runtime health check.

Commands:

```bash
npm run typecheck
npm run build
npm run build --workspace @lingbase/api
```

Results:

- Typecheck passed.
- Build passed.
- API production entry started with `node apps/api/dist/apps/api/src/index.js`.
- `GET /health` returned OK.
- `GET /v0/projects` returned `503 Service Unavailable` because Postgres is not running locally.

Environment note:

- Docker is not installed on this machine, so the Postgres-backed route flow could not be fully exercised locally.
- Once Docker or local Postgres is available, run `docker compose -f infra/docker/docker-compose.yml up -d` and repeat the project/API key smoke test.

## 2026-05-13 Auth Prototype

Scope:

- Email/password Auth user table.
- Password hashing with scrypt.
- Minimal HMAC access token generation.
- Auth signup/signin/list users API.
- SDK Auth methods.

Commands:

```bash
npm run typecheck
npm run build
```

Results:

- Typecheck passed.
- Build passed.

Environment note:

- Route-level Auth behavior still requires a running Postgres instance for full smoke testing.
