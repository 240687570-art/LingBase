# Commercial Go-Live Check

Purpose:

- Combine automated commercial readiness smoke evidence and human approval gates into one controlled-commercial launch decision.
- Produce a non-secret GO/NO-GO report for founder, technical, operations, and support sign-off.
- Keep local/pre-production readiness separate from actual controlled commercial approval.

## Runbook

Run the automated commercial readiness smoke:

```bash
npm run test:commercial-readiness
npm run write:commercial-readiness-report
```

Run the commercial approval gates:

```bash
npm run check:commercial-approvals
npm run write:commercial-approval-intake
npm run write:commercial-approval-checklist
```

Run the final go-live decision:

```bash
npm run check:commercial-go-live
```

Write the production environment handoff package:

```bash
npm run write:production-env-handoff
```

The handoff package is written to:

- `outputs/production-env-handoff/`

Write the final Markdown report:

```bash
npm run write:commercial-go-live-report
```

The report is written to:

- `outputs/commercial-go-live-report.md`

Write the launch workorders for any remaining NO-GO blockers:

```bash
npm run write:commercial-launch-workorders
```

The workorders are written to:

- `outputs/commercial-launch-workorders.md`

Write the full non-secret launch handoff package:

```bash
npm run write:commercial-launch-package
```

The package is written to:

- `outputs/commercial-launch-package/`

For package contents and safety rules, see `docs/operations/commercial-launch-package.md`.
For production variable handoff scope and secret rules, see `docs/operations/production-env-handoff.md`.

## Env-File Mode

Use a local approval env file without loading it into the shell:

```bash
node scripts/commercial-go-live-check.mjs --env-file=commercial-approval.env
```

For automation:

```bash
node scripts/commercial-go-live-check.mjs --json --env-file=commercial-approval.env
```

Use a non-default readiness summary:

```bash
node scripts/commercial-go-live-check.mjs --readiness=outputs/commercial-readiness.json --env-file=commercial-approval.env
```

Generate workorders from an env-file based approval check:

```bash
node scripts/commercial-go-live-check.mjs --env-file=commercial-approval.env --write-workorders=outputs/commercial-launch-workorders.md
```

When using the generated intake env file:

```bash
node scripts/commercial-go-live-check.mjs --env-file=outputs/commercial-approval.from-intake.env
```

## Decision Rules

The final decision is `GO` only when both are true:

1. `outputs/commercial-readiness.json` has `ok: true` and `status: passed`.
2. The commercial approval gates have `ok: true` and `result: pass`.

Any failed readiness check, skipped readiness check, or blocked approval gate makes the final decision `NO-GO`.

## Workorders

The workorder output converts the current `NO-GO` report into owner-role tasks with:

- Objective.
- Blocked variables.
- Acceptance criteria.
- Evidence to attach or reference.
- Rerun commands.

This file is safe to share as an operational task list because it contains variable names and status only, not raw production values.

## Secret Boundary

- The go-live report records status, check names, commands, and approval gate names only.
- Do not store production secrets, provider credentials, private keys, customer data, payment credentials, or real connection strings in the report.
- Final production values must stay in the approved secret manager or deployment platform.
