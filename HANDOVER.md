# LingBase Project Handover

Date: 2026-05-13

This document is the main handover memo for future AI employees, human employees, external platforms, contractors, or new accounts that need to take over LingBase work.

## 1. Project Identity

Project name:

- LingBase

Project root:

```txt
D:\Projects\LingBase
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
- AI schema prompt generation.
- Auth email/password signup.
- Auth email/password signin.
- Auth user listing.
- Dashboard shell.
- Dashboard project creation.
- Dashboard project list.
- Dashboard AI schema prompt entry.
- JS SDK client for health, projects, and API keys.
- Docker Compose for Postgres, Redis, and MinIO.

Important limitation:

- Project and API key data is now intended to use Postgres.
- API keys are generated once and stored as hashes, but verification and revocation middleware is not finished yet.
- Auth is a V0 prototype only. It still needs token verification middleware, refresh tokens, session revocation, and provider configuration.
- Storage is not implemented yet.
- Dashboard is still a one-screen prototype.

## 8. Next Engineering Tasks

Priority order:

1. Add API key verification middleware and revocation endpoints.
2. Add Auth token verification, refresh tokens, and signout.
3. Add Storage bucket/object prototype.
4. Add project Quickstart dashboard page.
5. Expand SDK to Storage, AI, and table query builder shape.
6. Add integration tests.
7. Add API service to Docker Compose.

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
- API and dashboard prototypes created.
- Local Git initialized.
- First two commits completed.

Immediate next action:

- Continue V0 engineering by connecting API data to Postgres and implementing secure API key handling.
