# Commercial Readiness Smoke

Purpose:

- Run the full local/pre-release commercial readiness gate with one command.
- Verify runtime posture, Redis-backed rate limiting, Auth delivery, SMS delivery, AI relay, billing checkout, onboarding UI, and storage UI.
- Write a non-secret machine-readable summary for launch handoff.

## Automated Check

Run:

```bash
npm run test:commercial-readiness
```

For an API-only check without browser automation:

```bash
npm run test:commercial-readiness -- --skip-browser
```

The command writes:

- `outputs/commercial-readiness.json`
- `docs/operations/smoke-check-results.json` entry `commercial_readiness_smoke`

Generate the human-readable go/no-go report after the smoke passes:

```bash
npm run write:commercial-readiness-report
```

The report is written to `outputs/commercial-readiness-report.md`.

After the smoke report is `GO`, run the commercial approval gate check before controlled commercial launch:

```bash
npm run check:commercial-approvals
npm run write:commercial-approval-intake
npm run write:commercial-approval-checklist
npm run check:commercial-go-live
npm run write:commercial-go-live-report
npm run write:commercial-launch-workorders
npm run write:commercial-launch-package
```

For the full approval-gate workflow and env template, see `docs/operations/commercial-approval-gates.md`.
For the final combined GO/NO-GO decision, see `docs/operations/commercial-go-live-check.md`.
For the non-secret launch handoff directory, see `docs/operations/commercial-launch-package.md`.

## Preconditions

The local controlled-commercial runtime should already be started:

- API at `http://localhost:4300`.
- Dashboard at `http://localhost:4301`.
- Redis reachable through `REDIS_URL`.
- Auth delivery webhook URL points to the local smoke receiver path.
- SMS webhook URL points to the local smoke receiver path.
- AI relay points to the local compatible mock or a deterministic test upstream.
- Billing has local test Alipay keys configured.
- MinIO is reachable for the storage browser smoke.

For the current Windows-native local runtime, see `docs/operations/windows-native-local-runtime.md`.

## Checks

The suite runs these checks in order:

1. `npm run test:runtime-status`
2. `npm run test:redis-rate-limit`
3. `npm run test:auth-webhook`
4. `npm run test:sms-webhook`
5. `npm run test:ai-relay`
6. `npm run test:billing-checkout`
7. `npm run test:onboarding-browser`
8. `npm run test:storage-browser`

The runner continues after failures so the output shows the full matrix.

## Pass Criteria

- All checks report `passed`.
- Runtime status reports zero warnings.
- Redis smoke proves attempt `authEmailMax + 1` returns `429`.
- Auth and SMS tokens/codes are delivered through signed webhooks and do not leak in API responses.
- AI relay records a successful usage ledger entry.
- Billing creates a signed payment URL and accepts a signed callback.
- Dashboard onboarding and storage browser flows complete without failed responses or console errors.
- The generated report says `Decision: GO` for the current target environment.
- The commercial approval gate checklist says `Result: PASS` for the target environment before controlled commercial launch.
- The commercial approval intake form records where real production approval values and evidence should be collected.
- The final commercial go-live check says `Decision: GO` before controlled commercial launch.
- If the final decision is `NO-GO`, `outputs/commercial-launch-workorders.md` lists the owner-role tasks needed to clear blockers.
- `outputs/commercial-launch-package/` contains the refreshed non-secret evidence package.

## Guardrails

- This suite proves the currently running controlled environment, not that production credentials are legally or commercially approved.
- Do not run it against a remote production API unless webhook URLs, payment keys, and smoke data boundaries are intentionally configured for that environment.
- Real controlled commercial launch still needs production domain, TLS, monitoring, backup, provider credentials, legal/support approval, and go/no-go owner sign-off.
- Use `npm run check:commercial-approvals` to turn those manual gates into explicit pass/block status.
- Use `npm run check:commercial-go-live` as the final controlled-commercial decision command.
