# LingBase Project Handover

Date: 2026-05-13

This document is the main handover memo for future AI employees, human employees, external platforms, contractors, or new accounts that need to take over LingBase work.

For a plain-language Chinese handover that avoids service-provider technical fields, start with:

- `docs/management/plain-language-handover.md`
- `docs/operations/source-backup-guide.md`
- `docs/operations/basevora-staff-ai-handoff.md`
- `docs/operations/basevora-commercial-final-check-20260605.md`

## 1. Project Identity

Project name:

- LingBase

Project root:

```txt
D:\代码\LingBase
```

Current stage:

- V0 foundation.

Positioning:

- China-focused AI-native backend cloud.
- Supabase-like backend foundation.
- China-local integrations.
- Private deployment.
- AI coding workflow support.

One-line description:

> LingBase helps developers and AI coding users create a real application backend in minutes: database, auth, storage, APIs, SDK, dashboard, AI schema generation, and private deployment.

## 2. Leadership

Founder / overall leader:

- The user.

AI operating model:

- AI employees execute routine planning, engineering, testing, documentation, maintenance, updates, operations, and growth.
- Founder approves strategic, public, financial, legal, compliance, brand, and irreversible production decisions.

Primary AI organization file:

- `AI_ORG.md`

## 3. Current Repository Status

Git repository:

- Initialized locally.

Current important commits:

- `b7d9d1f chore: initialize lingbase v0 foundation`
- `3e6f2ce docs: define ai operating organization`

Remote repository:

- Not configured yet.

Do not publish to GitHub or another remote without founder approval.

## 4. Important Files

Product and strategy:

- `README.md`
- `PRODUCT_SPEC.md`
- `ROADMAP.md`
- `ARCHITECTURE.md`
- `OPERATIONS.md`
- `docs/product/conversation-notes.md`
- `docs/product/ai-team-plan.md`

AI organization:

- `AI_ORG.md`
- `docs/management/weekly-plan.md`
- `docs/management/decision-log.md`

Engineering:

- `docs/engineering/architecture-decisions.md`
- `docs/engineering/technical-debt.md`

Operations:

- `docs/operations/maintenance-plan.md`
- `docs/operations/release-process.md`
- `docs/operations/verification-log.md`

Growth and business:

- `docs/growth/content-calendar.md`
- `docs/growth/community-plan.md`
- `docs/growth/launch-plan.md`
- `docs/business/business-model.md`
- `docs/business/pricing-draft.md`
- `docs/business/enterprise-offer.md`

Handover and account planning:

- `HANDOVER.md`
- `docs/operations/account-platform-register.md`
- `docs/operations/access-policy.md`

## 5. Current Technical Stack

Runtime:

- Node.js
- npm workspaces
- TypeScript

Apps:

- `apps/api`: Fastify API prototype.
- `apps/dashboard`: Vite + React dashboard prototype.

Packages:

- `packages/shared`: Shared TypeScript types.
- `packages/sdk-js`: JavaScript/TypeScript SDK prototype.
- `packages/ai-engine`: AI prompt helper prototype.

Infrastructure:

- `infra/docker/docker-compose.yml`
- Postgres
- Redis
- MinIO

## 6. How To Run Locally

Install dependencies:

```bash
npm install
```

Run API:

```bash
npm run dev:api
```

Run Dashboard:

```bash
npm run dev:dashboard
```

Local URLs:

- API: `http://localhost:4300`
- Dashboard: `http://localhost:4301`

Run checks:

```bash
npm run typecheck
npm run build
```

Run local dependencies:

```bash
docker compose -f infra/docker/docker-compose.yml up -d
```

## 7. Current Implemented Capabilities

Implemented prototype:

- API health check.
- Project creation.
- Project listing.
- API key creation.
- API key listing.
- API key verification.
- API key revocation.
- AI schema prompt generation.
- Auth email/password signup.
- Auth email/password signin.
- Auth refresh token rotation.
- Auth signout.
- Auth access-token verification and `/auth/me`.
- Auth user listing.
- Auth user status management.
- Auth provider config for email/password, sign-up, and session TTL.
- Auth audit log creation and listing.
- Auth in-memory rate limiting for signup, signin, and refresh.
- Storage bucket metadata creation/listing/deletion.
- Storage object metadata creation/listing/deletion.
- Storage MinIO/S3-compatible bucket provisioning.
- Storage signed upload URL generation.
- Storage upload confirmation.
- Storage signed download URL generation.
- Storage project bucket ownership validation.
- Storage physical object key isolation under `projects/{projectId}/buckets/{bucketName}/...`.
- Dashboard shell.
- Dashboard project creation.
- Dashboard project list.
- Dashboard AI schema prompt entry.
- Dashboard Quickstart checklist.
- Dashboard API Key verification panel.
- Dashboard Auth playground.
- Dashboard Auth provider config controls.
- Dashboard Auth user enable/disable controls.
- Dashboard Auth audit log panel.
- Dashboard Storage validation panel.
- Dashboard copy actions for keys, IDs, and storage URLs.
- Dashboard Database panel for `app_todos` creation and CRUD verification.
- Dashboard busy, success, error, and disabled-button states for main actions.
- Dashboard empty states and prerequisite guards for project/API-key dependent panels.
- SDK AI schema prompt helper.
- SDK table query builder shape.
- Node test runner setup for API, SDK, and AI engine packages.
- Smoke test script for API/Postgres readiness plus Auth, Database, and Storage runtime coverage.
- Database row CRUD API for `app_*` tables.
- Minimal app table creation and metadata API.
- JS SDK client for health, projects, and API keys.
- Docker Compose for Postgres, Redis, and MinIO.
- Docker Compose API service.

Important limitation:

- Project and API key data is now intended to use Postgres.
- API keys are generated once, stored as hashes, can be verified, and can be revoked.
- Non-local API startup now validates production safety settings and refuses unsafe defaults such as missing `LINGBASE_CONTROL_PLANE_TOKEN`, `dev_change_me` secrets, test-token return, or `dev-log` Auth delivery.
- Auth is a V0 prototype with access-token verification, refresh token rotation, signout, password reset token flow, email verification token flow, user status management, disabled-user session revocation, max-active-session enforcement, audit logging, in-memory rate limiting, project-level provider configuration, and swappable auth notification providers. Test token responses can be disabled with `AUTH_RETURN_TEST_TOKENS=false`; local dev delivery logs tokens with `AUTH_DELIVERY_PROVIDER=dev-log`, `AUTH_DELIVERY_PROVIDER=none` suppresses delivery, and `AUTH_DELIVERY_PROVIDER=webhook` posts signed events to `AUTH_DELIVERY_WEBHOOK_URL`. Auth still needs first-party delivery providers, retry/outbox behavior, Redis-backed distributed limits, and broader security review.
- Storage can provision a shared S3-compatible physical bucket, generate signed upload URLs, confirm uploaded object metadata with provider HEAD checks, and generate signed download URLs. Real provider integration still needs end-to-end MinIO testing.
- Dashboard is still a V0 single-page workspace, but it now includes project context, API Key, Database, Auth, Storage, AI panels, clearer action feedback, and an interim `LINGBASE_CONTROL_PLANE_TOKEN` guard for project and API key management routes when configured.

## 8. Next Engineering Tasks

Automation note:

- See `docs/management/automation-notes.md` for how the Codex heartbeat automation works, what AI employees can do independently, and where the project leader still needs to make decisions.

Priority order:

1. Add integration tests with Postgres and MinIO.
2. Run Docker Compose end-to-end once Docker is available.
3. Extend Dashboard coverage for Auth/Storage/Database edge cases.
4. Add stronger Auth session controls.
5. Run Storage upload/confirm smoke test once Docker/MinIO is available.

## 9. Approval Rules

Allowed without founder review:

- Local code changes.
- Local tests.
- Documentation updates.
- Product drafts.
- Technical drafts.
- Growth drafts.
- Local development servers.
- Git commits in local repository.

Founder approval required:

- Public repository creation.
- Push to remote.
- Domain registration.
- Cloud account registration.
- Paid service usage.
- External API usage with real business data.
- Customer-facing promises.
- Legal/compliance wording.
- Final public brand name.
- Production data deletion.
- Security-sensitive release.

## 10. Secrets And Credentials

No real secrets should be committed.

Allowed:

- `.env.example`
- Placeholder keys
- Local development credentials

Not allowed:

- Real API keys
- Database passwords for real environments
- Payment secrets
- SMS provider secrets
- Cloud access keys
- Customer data

When new accounts are created, record only metadata in:

- `docs/operations/account-platform-register.md`

Never record raw secrets in the repository.

## 11. If A New AI Employee Takes Over

Read in this order:

1. `HANDOVER.md`
2. `README.md`
3. `AI_ORG.md`
4. `PRODUCT_SPEC.md`
5. `ROADMAP.md`
6. `ARCHITECTURE.md`
7. `docs/product/conversation-notes.md`
8. `docs/management/weekly-plan.md`
9. `docs/engineering/technical-debt.md`

Then run:

```bash
npm install
npm run typecheck
npm run build
```

Before changing code:

- Check `git status`.
- Do not revert existing user or AI changes without explicit instruction.
- Update documentation if behavior changes.

## 12. If A Human Employee Takes Over

Start here:

1. Read `README.md`.
2. Read `HANDOVER.md`.
3. Run local setup.
4. Review current Git history.
5. Confirm next tasks with the founder.

Human employees should understand:

- LingBase is still V0.
- It is not production-ready.
- Security hardening is a major upcoming task.
- The product strategy is AI-native backend cloud for China, not generic admin software.

## 13. If Another Platform Or Account Takes Over

Examples:

- GitHub account.
- Cloud server account.
- CI/CD account.
- Design platform.
- AI coding platform.
- Documentation platform.
- Community account.

Before handover:

1. Confirm the platform owner.
2. Confirm the account email/phone.
3. Confirm whether it has billing enabled.
4. Confirm access level.
5. Record metadata in `docs/operations/account-platform-register.md`.
6. Store secrets outside the repository.
7. Update `docs/operations/access-policy.md` if access rules change.

## 14. Founder Briefing Summary

Current project state:

- Project created.
- Documents created.
- AI organization created.
- Monorepo scaffolded.
- API, dashboard, SDK, AI helper, Auth, Storage, and Database prototypes created.
- Local Git initialized.
- Local commit history is maintained in `D:\代码\LingBase`.

Immediate next action:

- Continue V0 engineering by extending Dashboard edge-case coverage, then Docker-based end-to-end verification when Docker is available.
