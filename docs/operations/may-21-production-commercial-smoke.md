# May 21 Production Commercial Smoke

Date: 2026-05-21

Target: verify the hosted Basevora production path before first commercial use.

## Result

Status: passed for a controlled paid pilot.

The public API, protected console, project API key flow, database row flow, OSS upload/download/delete flow, SMTP auth email flow, Tencent Cloud SMS delivery, Redis-backed rate limiting, and runtime posture checks all passed on `https://basevora.tokenaicloud.com`.

## Production Checks

- Public API health returned `lingbase-api 0.1.0`.
- Runtime status returned `warnings=[]`.
- Auth delivery is `smtp` and `smtpConfigured=true`.
- Auth rate limiting is backed by Redis.
- Control plane token is configured.
- Dashboard returns `401` without Basic Auth.
- Dashboard returns `200` with the saved Basic Auth credentials.
- Production project `Basevora Commercial Smoke` is available.
- Temporary project API key was created, verified, and revoked.
- `app_commercial_smoke` table accepted a new row and returned it through the public API.
- OSS signed upload, confirm upload, signed download, content verification, object delete, and bucket delete passed.
- Auth signup and email verification request succeeded for the founder-provided QQ test inbox.
- Tencent Cloud SMS is configured with an approved sign/template and returned `Ok / send success` for the founder-provided test phone.
- Phone verification code request/confirm endpoints are wired for passwordless SMS sign-in.
- API logs showed no SMTP, SMS, storage, or runtime errors during the final smoke.

## Fix Found During Smoke

The first storage delete pass exposed a client compatibility issue: SDK requests always sent `content-type: application/json`, including `DELETE` requests with no body. Fastify rejected the empty JSON body before the route ran.

Fix:

- SDK now sends JSON `content-type` only when a request has a body.
- API error handling now preserves 4xx Fastify errors instead of turning them into generic 500 responses.

Verification:

- `npm run typecheck --workspace @lingbase/api`
- `npm run typecheck --workspace @lingbase/sdk-js`
- `npm test -- --test-reporter=spec packages/sdk-js/src/index.test.ts apps/api/src/storage-provider.test.ts apps/api/src/routes-control-plane.test.ts`
- Rebuilt and restarted the production API container.
- Re-ran the production commercial smoke successfully.

## Remaining Founder Inputs

- Confirm final domain plan for `basevora.com` and decide when to move off the already备案二级域名.
- Confirm ICP/备案 path for the final domain.
- Confirm or edit recommended pricing: RMB 9,800 / 30-day paid pilot, RMB 4,980 discount floor, RMB 2,980 to 6,980 monthly continuation, RMB 30,000+ annual private deployment.
- Fill payment or bank collection fields in `docs/business/payment-and-invoice-checklist.md`.
- Confirm lightweight order form wording in `docs/business/order-form-template.md`.
- Confirm public launch wording in `docs/business/public-launch-wording.md`.
- Confirm support promise in `docs/business/support-promise.md`.
