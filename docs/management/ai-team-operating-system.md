# AI Team Operating System

Purpose:

- Turn the LingBase AI team from a conversation concept into repeatable execution.
- Keep autonomous work inside safe local code, docs, test, and handover boundaries.
- Make future AI accounts, tools, or human operators able to continue without rereading the full chat history.

## Command

Generate current work orders:

```bash
npm run write:ai-workorders
```

Machine-readable output:

```bash
node scripts/ai-team-workorders.mjs --json
```

## Operating Roles

- Engineering Lead: product code, API, Dashboard, SDK, tests, and commits.
- Reliability Operator: deployment checks, private handover, backup/restore, verification logs, and runtime posture.
- Product Operator: China-market templates, positioning, onboarding flow, and customer workflow.
- Growth Operator: pilot assets, discovery questions, demo flow, launch notes, and sales material drafts.

## Founder Approval Boundary

AI staff can proceed autonomously on local implementation, tests, docs, and generated non-secret handover artifacts.

AI staff must stop and request approval for:

- Cloud accounts and paid services.
- Production secrets, API keys, customer data, private keys, and provider credentials.
- Domain, ICP, SMS signature, email sender, billing, legal, compliance, pricing, SLA, and public claims.
- Any destructive operation or customer-facing commitment.

## Daily Execution Loop

1. Check `git status --short`.
2. Pick the highest-priority unblocked work order.
3. Make scoped changes.
4. Run feasible verification.
5. Record results and blockers.
6. Commit with a clear message.
7. Report hash, verification, and next recommended action.

## Landing Acceleration

The immediate engineering focus is:

- Make China-market templates executable and demo-ready.
- Keep private deployment handover repeatable.
- Improve Dashboard copy and empty states for non-engineering users.
- Preserve verification discipline so speed does not turn into fragile progress.
