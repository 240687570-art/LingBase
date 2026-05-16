# LingBase AI Team Work Orders

Generated at: 2026-05-16T05:44:33.440Z

## Operating Mode

AI staff execute autonomously inside approved local code, docs, and test boundaries.

## Leadership Rule

Founder approves cloud accounts, production secrets, customer data access, pricing, public claims, and compliance wording.

## Daily Loop

- Check git status before work.
- Pick the highest-priority unblocked work order.
- Make scoped code or documentation changes.
- Run feasible verification commands.
- Record verification and blockers.
- Commit with a clear message.

## Work Orders

### engineering_product_templates

- Owner: Engineering Lead
- Lane: Product Engineering
- Priority: high
- Objective: Turn China-market app templates into real backend project starters.

Next actions:
- Add template seed data for member, private commerce, ticketing, and knowledge-base demos.
- Expose created template tables in Dashboard with Chinese labels and sample workflows.
- Keep template creation idempotent so repeated clicks do not break customer demos.

Acceptance criteria:
- Dashboard can create a project template without manual SQL.
- Template table list and next action are visible to non-engineering users.
- Typecheck and Dashboard build pass.

Blockers:
- Requires Postgres for full live verification.

### reliability_private_deployment

- Owner: Reliability Operator
- Lane: Private Deployment
- Priority: high
- Objective: Make private deployment handover repeatable for pilots.

Next actions:
- Keep deployment package outputs non-secret and checksum-verified.
- Add restore drill status fields when Docker or a customer host becomes available.
- Document Redis-backed Auth rate-limit readiness in the handover flow.

Acceptance criteria:
- Deployment check tests cover required and recommended private deployment configuration.
- Generated package includes handover, acceptance, backup, and checksum artifacts.
- Verification log records every command and blocker.

Blockers:
- Docker-capable environment is still needed for full Postgres, Redis, and MinIO E2E.

### product_china_positioning

- Owner: Product Operator
- Lane: China Market
- Priority: medium
- Objective: Package LingBase as a Chinese AI backend platform, not a generic Supabase clone.

Next actions:
- Refine Dashboard copy around mini-programs, private deployment, enterprise WeChat, and customer handover.
- Turn each app template into a short customer-facing use-case card.
- Keep public claims conservative until pricing, ICP, and compliance language are approved.

Acceptance criteria:
- First screen communicates China-market value within one viewport.
- Template cards are understandable to founders, product managers, and junior developers.
- No unapproved SLA, compliance, or pricing promise is shown.

Blockers:
- Founder approval is required for pricing, public launch claims, and compliance wording.

### growth_pilot_assets

- Owner: Growth Operator
- Lane: Pilot Growth
- Priority: medium
- Objective: Prepare assets for first private deployment pilot conversations.

Next actions:
- Draft one-page pilot pitch for AI app builders and software integrators.
- Create discovery questions for Docker host, database operations, backups, notification gateways, and handover.
- Map demo flow from template selection to generated backend tables.

Acceptance criteria:
- Pilot asset is written in Chinese and avoids overclaiming production readiness.
- Discovery questions identify cloud, data, notification, and support ownership.
- Demo flow can be followed from Dashboard without reading source code.

Blockers:
- Founder must choose target customer segment and approval boundaries before external release.
