# Private Deployment Checklist

Purpose:

- Prepare LingBase for a customer-owned private deployment pilot.
- Keep implementation, operations, and founder approval boundaries visible.
- Avoid promising production readiness before Docker E2E, provider setup, and commercial approvals are complete.

## Deployment Scope

Target package:

- LingBase API.
- LingBase Dashboard.
- Postgres control-plane database.
- Redis for future distributed rate limits and queues.
- MinIO or S3-compatible object storage.
- Customer-controlled notification gateway through signed Auth delivery webhooks.

Current readiness:

- API, Dashboard, SDK, Auth, Database, Storage metadata, and AI schema helper exist.
- Docker Compose includes local infrastructure pieces.
- Docker is not installed on this machine, so full E2E verification is still blocked.

## Preflight Requirements

Infrastructure:

- Docker-capable host.
- Persistent disk for Postgres.
- Persistent disk or managed bucket for object storage.
- Network path from API to notification gateway.
- Backup location.
- Backup and restore plan: `docs/operations/backup-restore-plan.md`

Configuration:

- `DATABASE_URL`
- `LINGBASE_ENV=private`
- `API_KEY_PEPPER`
- `JWT_SECRET`
- `LINGBASE_CONTROL_PLANE_TOKEN`
- `VITE_LINGBASE_CONTROL_PLANE_TOKEN`
- `AUTH_RETURN_TEST_TOKENS=false`
- `AUTH_DELIVERY_PROVIDER=webhook`
- `AUTH_DELIVERY_WEBHOOK_URL`
- `AUTH_DELIVERY_WEBHOOK_SECRET`
- `AUTH_DELIVERY_WEBHOOK_MAX_ATTEMPTS`
- `AUTH_DELIVERY_WEBHOOK_RETRY_DELAY_MS`
- `AUTH_EMAIL_RATE_LIMIT_MAX`
- `AUTH_EMAIL_RATE_LIMIT_WINDOW_MS`
- `AUTH_REFRESH_RATE_LIMIT_MAX`
- `AUTH_REFRESH_RATE_LIMIT_WINDOW_MS`
- `REDIS_URL`
- `S3_ENDPOINT`
- `S3_ACCESS_KEY`
- `S3_SECRET_KEY`
- `S3_BUCKET`

Approval-gated:

- Customer cloud or host choice.
- Production secrets.
- Provider credentials.
- Domain, ICP, SMS signature, email sender, and public claims.
- Price, SLA, and support commitments.

## Deployment Steps

1. Confirm target host and runtime ownership.
2. Prepare environment variables through the customer's secret manager or deployment process.
3. Generate a safe placeholder template with `npm run write:deployment-env-example` when the customer needs a fill-in starting point.
4. Run `npm run check:deployment` to detect missing or unsafe private deployment settings.
   Use `node scripts/deployment-check.mjs --json` when CI or an external deployment tool needs machine-readable output.
   Use `node scripts/deployment-check.mjs --env-file=deployment.env` to check a local environment file without loading it into the current shell.
5. Generate a non-secret handover manifest with `npm run write:deployment-handover` or `node scripts/deployment-check.mjs --env-file=deployment.env --write-handover-manifest=deployment-handover.json`.
6. Generate a readable handover report with `npm run write:deployment-handover-report` or `node scripts/deployment-check.mjs --env-file=deployment.env --write-handover-report=deployment-handover.md`.
7. Generate a customer acceptance checklist with `npm run write:deployment-acceptance` or `node scripts/deployment-check.mjs --env-file=deployment.env --write-acceptance-checklist=deployment-acceptance.md`.
8. Generate a non-secret package manifest with `npm run write:deployment-package-manifest` or `node scripts/deployment-check.mjs --env-file=deployment.env --write-package-manifest=deployment-package.json`.
9. Generate a non-secret backup manifest with `npm run write:backup-manifest` or `node scripts/deployment-check.mjs --env-file=deployment.env --write-backup-manifest=backup-manifest.json`.
10. Or generate the full non-secret handover package in one step with `npm run write:deployment-package` or `node scripts/deployment-check.mjs --env-file=deployment.env --write-package-dir=deployment-package`.
11. Start Postgres, Redis, MinIO or compatible storage, API, and Dashboard.
12. Run `npm run test:smoke` against the target API.
13. Create a project.
14. Generate a project API key and store the raw key in the customer-approved secret location.
15. Verify runtime status warnings are understood.
16. Exercise Auth signup, signin, refresh, password reset, and email verification flows.
17. Exercise app table creation and row CRUD.
18. Exercise Storage bucket metadata and signed URL paths.
19. Send a signed Auth webhook to the customer notification gateway.
20. Record all verification results in `docs/operations/verification-log.md`.

## Handover Package

Provide:

- Project ID list.
- API key rotation instructions.
- Auth configuration summary.
- Database table list.
- Storage bucket list.
- Notification gateway signing rules.
- Backup and restore owner.
- Non-secret deployment handover manifest.
- Readable deployment handover report.
- Customer acceptance checklist.
- Non-secret deployment package manifest.
- Non-secret backup manifest.
- Deployment package checksum manifest.
- One-command generated deployment package directory.
- Known warnings and blocked items.
- Upgrade process.
- Support escalation path.

Do not include:

- Raw secrets in docs.
- Provider credentials.
- Customer data.
- Private keys.

## Acceptance Checks

Minimum pilot acceptance:

- API health returns OK.
- Dashboard can reach API.
- Project creation works.
- API key verification works.
- Project, API key, and Auth user management routes reject requests without the configured control-plane token.
- Auth signup and signin work.
- Auth delivery webhook is received and signature can be verified.
- App table create, insert, and list work.
- Storage bucket metadata and signed URL creation work.
- Smoke test passes or has documented environment-specific exceptions.
- Handover package is complete.
- Deployment package checksums are reviewed before customer handover.
- Customer acceptance checklist is reviewed and signed off.

## Remaining Product Gaps

- Docker E2E verification needs a Docker-capable environment.
- Durable webhook outbox is not yet implemented; bounded in-process webhook retry is available.
- Redis-backed distributed rate limiting is implemented when `REDIS_URL` is configured; in-memory Auth limits remain available for local development.
- Full role-based Dashboard access is not yet implemented; private deployments can now use `LINGBASE_CONTROL_PLANE_TOKEN` as an interim control-plane guard for project and API key management.
- Backup and restore procedures need environment-specific validation.
- Environment-executing backup and restore scripts are not yet shipped; non-secret backup manifest generation is available.
- Production pricing and SLA require founder approval.
