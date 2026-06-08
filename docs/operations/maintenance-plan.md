# Maintenance Plan

## Maintenance Owners

Primary:

- AI COO
- AI CTO
- AI Maintenance Engineer
- AI QA Engineer

Founder:

- Reviews strategic or risky maintenance decisions.

## Daily Checks

For active development:

- `npm run typecheck`
- `npm run build`
- API smoke test
- `npm run check:deployment` when preparing private deployment environments
- `npm run write:deployment-env-example` when a customer or restore target needs a fresh placeholder env file
- `npm run write:deployment-handover` when a private deployment needs a non-secret status handover file
- `npm run write:deployment-handover-report` when customers or implementers need a readable readiness report
- `npm run write:deployment-acceptance` when a private pilot needs a customer sign-off checklist
- `npm run write:deployment-package-manifest` when assembling a private deployment artifact list
- `npm run write:backup-manifest` when preparing backup ownership and target inventory
- `npm run write:deployment-package` when generating the full non-secret private deployment handover directory
- `npm run write:production-env-handoff` when operations or a customer deployment owner needs a production variable handoff package
- Review `deployment-package-checksums.json` before transferring generated package artifacts
- `node scripts/deployment-check.mjs --env-file=deployment.env` when checking a local deployment file before loading it into a shell
- Review new technical debt
- Update docs when behavior changes
- Record meaningful verification results in `docs/operations/verification-log.md`
- Keep private deployment checklist current when runtime, storage, Auth delivery, or handover behavior changes.
- Keep backup and restore plan current when database, storage, or deployment behavior changes.

## Weekly Checks

- Review roadmap progress.
- Review open technical debt.
- Verify local development setup.
- Review dependencies for known issues.
- Update weekly plan.
- Draft founder briefing.

## Monthly Checks

- Prepare stable release notes.
- Review architecture decisions.
- Review security checklist.
- Refresh product roadmap.
- Update community/content plan.

## Upgrade Policy

Dependency upgrades:

- Patch upgrades can be proposed and tested by AI.
- Major upgrades require review if they affect framework behavior, build system, security, or deployment.

Database upgrades:

- Must include migration plan.
- Must include rollback notes.
- Must be tested locally before release.

Security upgrades:

- Prioritize immediately.
- Record impact and verification.
