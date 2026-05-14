# LingBase AI Team Plan

Date: 2026-05-13

## Operating Mode

Early-stage mode:

- Codex acts as AI engineering lead.
- The user acts as founder/product owner.
- Codex can make early implementation decisions without step-by-step review.
- Major product direction, naming, commercialization, and security-sensitive releases still require human confirmation.

## Current AI Team

### AI Engineering Lead

Owner: Codex

Responsibilities:

- Break down the V0 roadmap.
- Implement code directly.
- Keep architecture aligned with the product plan.
- Run verification.
- Maintain project documentation.
- Integrate outputs from other AI roles.

### Product And Dashboard Advisor

Responsibilities:

- Define V0 dashboard information architecture.
- Keep the product focused on the 10-minute backend setup loop.
- Prioritize Quickstart, Projects, Database, Auth, Storage, API Keys, Logs, and Settings.
- Avoid dashboard bloat before the core loop is validated.

### Backend, SDK, And Infrastructure Advisor

Responsibilities:

- Define V0 API boundaries.
- Shape SDK ergonomics.
- Design Docker Compose and local private deployment.
- Keep the backend focused on projects, API keys, Auth, Database, Storage, AI, and Logs.

## V0 Implementation Policy

Allowed to implement automatically:

- Monorepo setup.
- API service foundation.
- Dashboard prototype.
- JS/TS SDK.
- Shared types.
- Docker Compose.
- Local development scripts.
- Product and architecture documentation.
- Internal examples and test scaffolding.

Ask for review before:

- Publishing to GitHub.
- Adding paid cloud services.
- Creating external accounts.
- Sending secrets or business data to third parties.
- Deleting project files.
- Making irreversible infrastructure changes.
- Choosing a final public brand name.

## First Engineering Target

Create a runnable V0 foundation:

1. Install dependencies.
2. Start API.
3. Start Dashboard.
4. Create a project.
5. Generate an API key.
6. Generate a schema prompt.
7. Prepare Docker dependencies for Postgres, Redis, and MinIO.

## Current Status

Completed:

- Project folder moved to `D:\代码\LingBase`.
- Git repository initialized.
- Product documentation created.
- Strategy notes created.
- AI team plan created.
- Monorepo package structure created.
- API service prototype created.
- Dashboard prototype created.
- JS SDK prototype created.
- Shared types package created.
- AI engine prompt helper created.
- Docker Compose for local dependencies created.
- Typecheck and build passed.
- API smoke test passed.

Next:

- Replace in-memory API store with Postgres.
- Add API key hashing and one-time raw key display.
- Add project Quickstart page.
- Add SDK query builder shape.
- Add Auth signup/signin prototype.
- Add Storage bucket/object prototype.

## Control Console

The Dashboard includes an `AI Control` module for the founder/operator role. It tracks:

- AI staff responsibilities.
- The autonomous execution queue.
- Work blocked by Docker, cloud accounts, paid services, compliance, or production secrets.
- Runtime safety status from the API.
- Repeatable operating playbooks for AI staff workflows.
- China-market launch readiness items and approval blockers.
- Deployment profiles for local demo, private deployment, China cloud, and public SaaS paths.
- Customer segments with pains, product promises, and next discovery actions.
- Offer packages that connect segments to deliverables, pricing notes, and approval status.
- Go-to-market actions for demos, discovery, partner enablement, pilots, and later public launch.
- Sales assets that turn go-to-market actions into draftable scripts, questionnaires, partner kits, quote outlines, and launch briefs.
- The manual continuation command for immediate execution.

This console is the first version of the AI project execution cockpit. Future versions should connect it to persisted tasks, run history, automation events, and approval workflows.

Current data source:

- `GET /v0/automation/status` returns non-secret staff, queue, autonomous capabilities, service checks with next actions, operating playbooks, launch readiness items, deployment profiles, customer segments, offer packages, go-to-market actions, sales assets, health summary, structured approval requests, approval gates, cadence, recent run history, latest completed commit, next recommended action, and manual command state.
- Dashboard falls back to local console data if the API is not running.
