# Access Policy

## Purpose

This document defines how LingBase accounts, platforms, employees, AI agents, and contractors should access project resources.

## Core Rules

1. Use least privilege.
2. Do not commit secrets.
3. Separate local development, staging, and production.
4. Founder approval is required for paid, public, legal, compliance, and production-risk access.
5. Revoke access when a person, AI account, or external platform no longer needs it.

## Access Levels

### Founder

Permissions:

- Full strategic control.
- Approves public release, paid services, domains, partnerships, legal/compliance claims, and production changes.

### AI Engineering Lead

Permissions:

- Local code changes.
- Local tests.
- Documentation updates.
- Local commits.

Restrictions:

- No public push without founder approval.
- No paid service activation.
- No real secrets in repository.

### AI Employee

Permissions:

- Work only inside assigned scope.
- Produce code, docs, plans, tests, and drafts.

Restrictions:

- Must not delete unrelated files.
- Must not expose secrets.
- Must not make public commitments.

### Human Employee Or Contractor

Permissions:

- Defined by assigned role.

Requirements:

- Read `HANDOVER.md`.
- Read `AI_ORG.md`.
- Follow Git workflow.
- Record meaningful decisions in `docs/management/decision-log.md`.

### External Platform

Examples:

- GitHub.
- Cloud provider.
- AI provider.
- CI/CD.
- Documentation hosting.

Requirements:

- Must be recorded in `docs/operations/account-platform-register.md`.
- Secrets must be stored outside Git.
- Billing status must be recorded.

## Secret Handling

Never commit:

- API keys.
- Database passwords.
- Cloud access keys.
- Payment keys.
- SMS provider keys.
- OAuth secrets.
- Customer data.

Allowed in Git:

- `.env.example`
- Placeholder values
- Local-only demo credentials

## Handover Checklist

Before handing work to another AI, person, or platform:

1. Confirm project root.
2. Confirm current Git status.
3. Confirm current branch.
4. Read `HANDOVER.md`.
5. Confirm open tasks.
6. Confirm access level.
7. Confirm secrets are not shared in Git.
8. Record account metadata if external platforms are involved.

