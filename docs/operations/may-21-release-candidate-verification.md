# May 21 Release Candidate Verification

Date: 2026-05-19

Target: prepare LingBase for a May 21 commercial launch decision.

## Result

Status: conditionally ready for a founder-approved paid pilot, blocked for full public commercial launch until production credentials and founder approvals are provided.

## Passed

- Workspace typecheck passed across API, Dashboard, AI engine, SDK, and shared packages.
- Workspace build passed across API, Dashboard, AI engine, SDK, and shared packages.
- Full workspace tests passed.
- Runtime status smoke passed.
- Deployment check test suite passed.
- Dashboard dev endpoint returned 200.
- API automation status endpoint returned 200.
- Contract and payment checklist renders in Dashboard AI Control.
- Founder launch checklist is documented.

## Skipped Or Blocked

- Smoke test skipped because local Postgres is unavailable.
- Template row preview smoke skipped because local Postgres is unavailable.
- Private deployment check is blocked because production environment variables and service credentials are missing.
- Docker Compose end-to-end verification is blocked until Docker or a Docker-capable host is available.

## Missing Required Production Inputs

- `DATABASE_URL`
- `LINGBASE_ENV=production` or `LINGBASE_ENV=private`
- `API_KEY_PEPPER`
- `JWT_SECRET`
- `LINGBASE_CONTROL_PLANE_TOKEN`
- `VITE_LINGBASE_CONTROL_PLANE_TOKEN`
- `AUTH_RETURN_TEST_TOKENS=false`
- `AUTH_DELIVERY_PROVIDER`
- `AUTH_DELIVERY_WEBHOOK_URL`
- `AUTH_DELIVERY_WEBHOOK_SECRET`
- `S3_ENDPOINT`
- `S3_ACCESS_KEY`
- `S3_SECRET_KEY`
- `S3_BUCKET`

## Recommended Production Inputs

- `LINGBASE_PUBLIC_API_URL`
- `S3_REGION`
- `REDIS_URL`
- `SESSION_TTL_SECONDS`
- `AUTH_DELIVERY_WEBHOOK_MAX_ATTEMPTS`
- `AUTH_DELIVERY_WEBHOOK_RETRY_DELAY_MS`
- `AUTH_EMAIL_RATE_LIMIT_MAX`
- `AUTH_EMAIL_RATE_LIMIT_WINDOW_MS`
- `AUTH_REFRESH_RATE_LIMIT_MAX`
- `AUTH_REFRESH_RATE_LIMIT_WINDOW_MS`

## Founder Approval Gates

- Docker-capable host or verified runtime environment.
- Backup location, retention policy, and restore owner.
- Notification provider ownership and SMS/email sender approval.
- Production secrets storage location.
- Pilot pricing, SLA, and support commitments.
- Public launch wording, launch type, and customer audience.
- Payment or bank collection path.
- Contract or paid pilot order form.

## Launch Recommendation

Use May 21 as the first paid pilot launch if the founder can provide production host, domain, payment path, contract/order form, and provider credentials on May 20.

Do not label it as a full public commercial launch unless production delivery, payment, support, legal wording, and customer data boundaries are approved.

## Commands Run

```bash
npm run typecheck
npm run build
npm test
npm run test:smoke
npm run test:runtime-status
npm run test:template-preview
npm run test:deployment-check
npm run check:deployment
Invoke-WebRequest -UseBasicParsing http://127.0.0.1:4300/v0/automation/status -TimeoutSec 5
Invoke-WebRequest -UseBasicParsing http://127.0.0.1:4301/ -TimeoutSec 5
git diff --check
```
