# Backup And Restore Plan

Purpose:

- Define the minimum backup and restore posture for private deployment pilots.
- Keep customer data handling explicit before production commitments.
- Separate local documentation from customer-specific infrastructure choices.

## Scope

Back up:

- Postgres control-plane database.
- MinIO or S3-compatible object storage bucket.
- Deployment environment variable inventory without secret values.
- Handover and verification documents.

Do not back up into project docs:

- Raw API keys.
- Provider credentials.
- Customer data exports.
- Private keys.
- Webhook secrets.

## Ownership

Customer-owned environment:

- Customer owns backup location, retention policy, access control, and recovery approval.
- LingBase implementation team documents required backup targets and restore steps.

LingBase AI staff:

- Keep this plan current when runtime, storage, Auth delivery, or database behavior changes.
- Record verified backup and restore checks in `docs/operations/verification-log.md`.

Founder approval:

- Required before promising backup RPO, RTO, SLA, or compliance guarantees.

## Backup Targets

### Postgres

Minimum target:

- `lingbase_control` schema.
- Project, API key metadata, Auth config, Auth users, sessions, audit logs, app table metadata, and Storage metadata.

Pilot approach:

- Use `pg_dump` or the customer's managed database backup feature.
- Store backups in a customer-controlled location.
- Encrypt backups according to customer policy.

### Object Storage

Minimum target:

- The configured `S3_BUCKET`.
- Object keys under project-isolated prefixes.

Pilot approach:

- Use provider lifecycle/versioning if available.
- For MinIO, use customer-approved bucket replication or scheduled export.
- Verify that object metadata in Postgres and objects in storage can be reconciled.

### Configuration Inventory

Record names, not secret values:

- `DATABASE_URL`
- `AUTH_RETURN_TEST_TOKENS`
- `AUTH_DELIVERY_PROVIDER`
- `AUTH_DELIVERY_WEBHOOK_URL`
- `S3_ENDPOINT`
- `S3_BUCKET`

Secret values must stay in the customer's secret manager or deployment system.

## Restore Drill

Minimum pilot restore drill:

1. Confirm restore target environment.
2. Stop API writes or isolate the restore test environment.
3. If the restore target needs a fresh placeholder file, run `npm run write:deployment-env-example` and fill the generated values through the customer-approved secret process.
4. Run `npm run check:deployment` against the target environment. Use `node scripts/deployment-check.mjs --json` for machine-readable automation output, or `node scripts/deployment-check.mjs --env-file=deployment.env` for local file-based preflight.
5. Generate a non-secret handover manifest with `npm run write:deployment-handover` or `node scripts/deployment-check.mjs --env-file=deployment.env --write-handover-manifest=deployment-handover.json`.
6. Generate a readable handover report with `npm run write:deployment-handover-report` or `node scripts/deployment-check.mjs --env-file=deployment.env --write-handover-report=deployment-handover.md`.
7. Generate an acceptance checklist with `npm run write:deployment-acceptance` or `node scripts/deployment-check.mjs --env-file=deployment.env --write-acceptance-checklist=deployment-acceptance.md`.
8. Generate a package manifest with `npm run write:deployment-package-manifest` or `node scripts/deployment-check.mjs --env-file=deployment.env --write-package-manifest=deployment-package.json`.
9. Generate a non-secret backup manifest with `npm run write:backup-manifest` or `node scripts/deployment-check.mjs --env-file=deployment.env --write-backup-manifest=backup-manifest.json`.
10. Restore Postgres backup.
11. Restore or reconnect object storage bucket.
12. Start API and Dashboard.
13. Run health and runtime status checks.
14. Verify project list.
15. Verify API key metadata without exposing raw keys.
16. Verify Auth user list and audit logs.
17. Verify app table list and sample row reads.
18. Verify Storage bucket metadata and signed download URL creation.
19. Record result in verification log.

## Acceptance Criteria

For a private deployment pilot, backup and restore is acceptable when:

- Backup owner is named.
- Backup location is named.
- Secret handling boundary is documented.
- Postgres restore has been tested or explicitly marked unverified.
- Object storage restore has been tested or explicitly marked unverified.
- Verification results are recorded.
- Any unverified item has an owner and next action.

## Open Gaps

- Docker E2E is blocked on this machine.
- No environment-executing backup script is shipped yet; non-secret backup manifest generation exists.
- No restore automation is shipped yet.
- No customer-specific retention policy is defined.
- No RPO or RTO can be promised before founder approval and environment validation.
