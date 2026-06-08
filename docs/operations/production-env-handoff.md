# Production Environment Handoff

Purpose:

- Give operations, customer deployment owners, and founders one non-secret package for production environment setup.
- Keep variable names, owners, verification commands, and launch checklist items together.
- Avoid putting production secrets, provider credentials, private keys, customer data, or real connection strings into repository files.

## Generate

Write the handoff package:

```bash
npm run write:production-env-handoff
```

The package is written to:

- `outputs/production-env-handoff/`

It contains:

- `README.md`
- `basevora.production.env.example`
- `production-env-checklist.md`
- `production-env-manifest.json`

## When To Use

Use this package before:

- First paid pilot deployment.
- Public signup enablement.
- Customer private deployment handoff.
- Production provider credential review.
- Final commercial GO/NO-GO approval.

## Handoff Flow

1. Generate `outputs/production-env-handoff/`.
2. Send the placeholder env template and checklist to the responsible deployment owner.
3. Collect real values only through the approved secret manager or deployment platform.
4. Run the verification commands that match the launch scope.
5. Record evidence links and owners in the commercial approval intake.
6. Run the final commercial go-live check before inviting real users.

Recommended command flow:

```bash
npm run write:production-env-handoff
npm run test:commercial-readiness
npm run write:commercial-readiness-report
npm run check:commercial-approvals
npm run write:commercial-approval-checklist
npm run check:commercial-go-live
npm run write:commercial-go-live-report
npm run write:commercial-launch-package
```

## Secret Boundary

- The generated files contain placeholders only.
- Do not fill generated Markdown or JSON with raw secrets.
- Do not commit real `.env`, private keys, provider credentials, database URLs, payment credentials, customer data, or API keys.
- Share secret manager item names, deployment setting names, or evidence links instead of raw values.

## Relationship To Other Packages

- `npm run write:deployment-env-example` is for private deployment infrastructure preflight.
- `npm run write:commercial-approval-template` is for human commercial approval gates.
- `npm run write:production-env-handoff` is the operator-facing production variable handoff.
- `npm run write:commercial-launch-package` automatically refreshes and includes the production environment handoff files.
