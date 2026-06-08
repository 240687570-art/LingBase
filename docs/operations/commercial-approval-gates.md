# Commercial Approval Gates

Purpose:

- Turn the human approval gates in the commercial readiness report into repeatable pre-launch checks.
- Keep approval status machine-readable without storing raw secrets, provider credentials, private keys, or customer data.
- Generate a template and Markdown sign-off checklist for production or pre-production launch review.

## Automated Check

Run against the current shell environment:

```bash
npm run check:commercial-approvals
```

Run against a local env file without loading it into the shell:

```bash
node scripts/commercial-approval-gates.mjs --env-file=commercial-approval.env
```

For automation:

```bash
node scripts/commercial-approval-gates.mjs --json --env-file=commercial-approval.env
```

## Template And Checklist

Generate the non-secret env template:

```bash
npm run write:commercial-approval-template
```

The template is written to:

- `outputs/commercial-approval.env.example`

Generate the fillable approval intake form:

```bash
npm run write:commercial-approval-intake
```

The intake form is written to:

- `outputs/commercial-approval-intake.md`

Generate the Markdown approval checklist:

```bash
npm run write:commercial-approval-checklist
```

The checklist is written to:

- `outputs/commercial-approval-checklist.md`

Checklist generation succeeds even when approval gates are still blocked so reviewers can see the remaining work.

Use the intake form to collect real production values and evidence references, then move approved values into a local `commercial-approval.env` or the target deployment secret system.

Convert a completed intake form into a local env file:

```bash
npm run write:commercial-approval-env-from-intake
```

The generated env file is written to:

- `outputs/commercial-approval.from-intake.env`

The converter blocks when approval values are still blank or when a value looks like a raw secret. Use the generated env file for the final launch decision:

```bash
node scripts/commercial-go-live-check.mjs --env-file=outputs/commercial-approval.from-intake.env
```

## Gates

The checker blocks launch until all of these gates pass:

1. Production domain, TLS, and public routing are configured.
2. Production provider credentials and secret ownership are approved.
3. Monitoring and alert owners are named.
4. Backup, restore, retention, RPO, and RTO are approved.
5. Payment, pricing, refund, support, SLA, and legal wording are approved.

## Secret Boundary

- The script outputs variable names, statuses, and expected conditions only.
- Do not place raw provider credentials, API keys, private keys, payment secrets, or customer data in generated files.
- Final production values must stay in the approved secret manager or deployment platform.

## Pass Criteria

- `npm run test:commercial-readiness` passes for the target environment.
- `npm run check:commercial-approvals` returns `Result: pass`.
- The generated checklist says `Result: PASS`.
- The final sign-off items are completed by the business, technical, operations, and support owners.
