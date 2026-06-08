# Runtime Status Smoke

Purpose:

- Provide a fast pre-demo check for the local LingBase control plane.
- Verify API health, runtime safety posture, and AI Control automation status without requiring Postgres.
- Record a non-secret latest result for future AI staff and operators.

## Automated Check

Run:

```bash
npm run test:runtime-status
```

Expected results:

- If the LingBase API is not running, the command records a skipped result.
- If the API is running, the command checks `/health`, `/v0/runtime/status`, and `/v0/automation/status`.
- The command records the latest result in `docs/operations/smoke-check-results.json`.
- The result file keeps the latest outcome plus up to five recent history entries for this smoke check.

This smoke check is intentionally lighter than `npm run test:template-preview`. It should work before a demo even when Postgres is unavailable.

## Redis Rate-Limit Check

Run this after the API is started with a real `REDIS_URL`:

```bash
npm run test:redis-rate-limit
```

Expected results:

- `/v0/runtime/status` reports `rateLimit.provider=redis`.
- The command creates a temporary project and repeatedly calls password reset with the same email.
- Attempts up to `authEmailMax` pass, and attempt `authEmailMax + 1` returns `429`.
- The latest result is recorded as `redis_rate_limit_smoke` in `docs/operations/smoke-check-results.json`.

If the API is reachable but still reports `memory`, the command fails intentionally. That means `REDIS_URL` is not active for the running API process.

## Full Commercial Gate

Run the full commercial readiness gate when API, Dashboard, Redis, storage, delivery webhooks, AI relay, and billing are all configured:

```bash
npm run test:commercial-readiness
```

See `docs/operations/commercial-readiness-smoke.md` for the complete checklist and result files.

## Manual Dashboard Path

1. Open `http://localhost:4301/`.
2. Open `AI 总控台`.
3. Find `Runtime status smoke`.
4. Confirm the latest result shows `passed`, `skipped`, or `failed`.
5. Confirm the detail mentions API health and automation status when passed.

## Pass Criteria

- API health endpoint returns ok.
- Runtime status endpoint returns auth delivery and rate-limit posture.
- Automation status endpoint returns queue, next action, recent runs, and smoke check payload.
- AI Control shows the recorded latest result.
- For production approval, Redis rate-limit smoke passes with `rateLimit.provider=redis`.

## Remediation

Use this path when the latest result is `not-run`, `skipped`, or `failed`:

1. Start the API with `npm run dev:api`.
2. Confirm `http://localhost:4300/health` returns ok.
3. Confirm `http://localhost:4300/v0/runtime/status` is reachable.
4. Run `npm run test:runtime-status` again.
5. Refresh AI Control and copy the handoff summary if the result still fails.

Escalate to the Engineering Lead if `/health` stays down after the API is restarted or runtime status returns unsafe warnings.

## Guardrails

- This check does not prove Postgres, Storage, Docker, or production providers are ready.
- Treat runtime warnings as demo context, not as production approval.
- Do not claim full end-to-end readiness from this smoke check alone.
