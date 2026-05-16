# LingBase API

Development:

```bash
npm run dev:api
```

Endpoints:

- `GET /health`
- `GET /v0/runtime/status`
- `GET /v0/automation/status`
- `GET /v0/projects`
- `POST /v0/projects`
- `GET /v0/projects/:projectId/api-keys`
- `POST /v0/projects/:projectId/api-keys`
- `DELETE /v0/projects/:projectId/api-keys/:keyId`
- `GET /v0/projects/:projectId/runtime/verify`
- `GET /v0/projects/:projectId/auth/users`
- `PATCH /v0/projects/:projectId/auth/users/:userId`
- `GET /v0/projects/:projectId/auth/audit-logs`
- `GET /v0/projects/:projectId/auth/config`
- `PATCH /v0/projects/:projectId/auth/config`
- `POST /v0/projects/:projectId/auth/signup`
- `POST /v0/projects/:projectId/auth/signin`
- `GET /v0/projects/:projectId/auth/me`
- `POST /v0/projects/:projectId/auth/refresh`
- `POST /v0/projects/:projectId/auth/signout`
- `POST /v0/projects/:projectId/auth/password-reset/request`
- `POST /v0/projects/:projectId/auth/password-reset/confirm`
- `POST /v0/projects/:projectId/auth/email-verification/request`
- `POST /v0/projects/:projectId/auth/email-verification/confirm`
- `GET /v0/projects/:projectId/storage/buckets`
- `POST /v0/projects/:projectId/storage/buckets`
- `DELETE /v0/projects/:projectId/storage/buckets/:bucketName`
- `GET /v0/projects/:projectId/storage/buckets/:bucketName/objects`
- `POST /v0/projects/:projectId/storage/buckets/:bucketName/objects`
- `POST /v0/projects/:projectId/storage/sign-upload`
- `POST /v0/projects/:projectId/storage/confirm-upload`
- `POST /v0/projects/:projectId/storage/sign-download`
- `DELETE /v0/projects/:projectId/storage/buckets/:bucketName/objects?path=...`
- `GET /v0/projects/:projectId/db/tables`
- `POST /v0/projects/:projectId/db/tables`
- `GET /v0/projects/:projectId/db/tables/:tableName/rows`
- `POST /v0/projects/:projectId/db/tables/:tableName/rows`
- `PATCH /v0/projects/:projectId/db/tables/:tableName/rows/:rowId`
- `DELETE /v0/projects/:projectId/db/tables/:tableName/rows/:rowId`
- `POST /v0/ai/schema-prompt`

Auth signup, signin, password reset, email verification, and refresh endpoints use rate limiting. Set `REDIS_URL` to enable Redis-backed distributed limits for multi-node private deployments; without it, the API falls back to in-memory local limits. Tune email-based limits with `AUTH_EMAIL_RATE_LIMIT_MAX` and `AUTH_EMAIL_RATE_LIMIT_WINDOW_MS`; tune refresh limits with `AUTH_REFRESH_RATE_LIMIT_MAX` and `AUTH_REFRESH_RATE_LIMIT_WINDOW_MS`.

Auth config supports email/password enablement, sign-up enablement, session TTL seconds, and max active sessions per user.

Set `AUTH_RETURN_TEST_TOKENS=false` outside local development to stop password reset and email verification request endpoints from returning test tokens.

Auth delivery uses `AUTH_DELIVERY_PROVIDER=dev-log` by default, which writes password reset and email verification tokens to API logs for local development. Set `AUTH_DELIVERY_PROVIDER=none` to suppress delivery, or `AUTH_DELIVERY_PROVIDER=webhook` with `AUTH_DELIVERY_WEBHOOK_URL` to post signed delivery events to an internal notification gateway. `AUTH_DELIVERY_WEBHOOK_SECRET` enables the `x-lingbase-signature` HMAC header. `AUTH_DELIVERY_WEBHOOK_MAX_ATTEMPTS` and `AUTH_DELIVERY_WEBHOOK_RETRY_DELAY_MS` control bounded retry behavior for transient webhook failures.

Webhook delivery events include `eventId`, `type`, `projectId`, `email`, `token`, `expiresAt`, and `createdAt`. Notification gateways should store `eventId` for idempotency and verify `x-lingbase-signature` before sending SMS, email, or enterprise messages.

`GET /v0/runtime/status` returns non-secret operational flags and production-readiness warnings for the dashboard and deployment checks.

`GET /v0/automation/status` returns non-secret AI staff, queue, autonomous capabilities, service checks with next actions, operating playbooks, launch readiness items, deployment profiles, customer segments, offer packages, go-to-market actions, sales assets, health summary, structured approval requests, approval gates, recent run history, recent commit, next recommended action, and manual continuation state for the Dashboard AI Control console.
