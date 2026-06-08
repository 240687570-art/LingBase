# Commercial Launch Package

Purpose:

- Collect the non-secret commercial launch evidence into one handoff directory.
- Include the readiness report, final go-live report, approval checklist, workorders, env template, runbooks, and checksum manifest.
- Keep production secrets, provider credentials, private keys, customer data, and payment credentials outside the package.

## Generate

Before generating the package, refresh the source artifacts:

```bash
npm run test:commercial-readiness
npm run write:commercial-readiness-report
npm run write:commercial-approval-template
npm run write:commercial-approval-intake
npm run write:commercial-approval-checklist
npm run write:commercial-go-live-report
npm run write:commercial-launch-workorders
npm run write:production-env-handoff
```

Then write the package:

```bash
npm run write:commercial-launch-package
```

The package is written to:

- `outputs/commercial-launch-package/`

## Package Contents

- `README.md`
- `commercial-launch-package-manifest.json`
- `commercial-readiness-report.md`
- `commercial-go-live-report.md`
- `commercial-approval-checklist.md`
- `commercial-approval-intake.md`
- `commercial-launch-workorders.md`
- `commercial-approval.env.example`
- `commercial-readiness.json`
- `docs/commercial-readiness-smoke.md`
- `docs/commercial-approval-gates.md`
- `docs/commercial-go-live-check.md`
- `production-env-handoff/README.md`
- `production-env-handoff/basevora.production.env.example`
- `production-env-handoff/production-env-checklist.md`
- `production-env-handoff/production-env-manifest.json`

## Safety Check

The packager refuses to write if a source artifact contains obvious secret-looking content such as private key blocks, OpenAI-style secret keys, AWS access keys, LingBase raw API keys, or test fixture secret markers.

This is a guardrail, not a full DLP system. Review the package before external handoff.

The package intentionally includes the blank/non-secret intake form and env template, not the generated `commercial-approval.from-intake.env`, because the generated file may contain real public URLs and named owners from the launch approval process.

## Completion

When the final go-live report says `NO-GO`, use `commercial-launch-workorders.md` as the assignment list. When it says `GO`, use the package as final sign-off evidence.
