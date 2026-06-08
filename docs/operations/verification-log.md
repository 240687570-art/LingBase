# Verification Log

## 2026-05-24 Customer-Safe API Error Copy

Scope:

- Replaced the misleading `Postgres` create-project error copy with a customer-facing Basevora API connection message.
- Translated browser `Failed to fetch` and `Load failed` errors into actionable Chinese copy.
- Replaced the logged-out topbar local development API message with production-safe wording.

Commands:

```bash
npm run typecheck --workspace @lingbase/dashboard
npm run build --workspace @lingbase/dashboard
rg "Postgres|Failed to fetch|API 未启动|dev:api" apps/dashboard/src/App.tsx
docker compose --env-file infra/production/.env.production -f infra/production/docker-compose.yml build dashboard
docker compose --env-file infra/production/.env.production -f infra/production/docker-compose.yml up -d dashboard nginx
docker exec lingbase-nginx nginx -t
```

Results:

- Dashboard typecheck passed.
- Dashboard production build passed.
- No customer-facing Postgres or API-startup wording remains in the Dashboard.
- The remaining `dev:api` string is only in the internal-operator developer command strip.
- Production Dashboard image was rebuilt and restarted.
- Production Nginx config test passed and Nginx was reloaded.
- Production API health returned 200, protected Dashboard root still returns 401 without Basic Auth, and Postgres is healthy.

## 2026-05-24 Customer-Facing Console Gate Cleanup

Scope:

- Removed the browser-exposed `VITE_LINGBASE_CONTROL_PLANE_TOKEN` path from the Dashboard and env examples.
- Kept control-plane token usage server-side through Nginx injection for protected production routes.
- Hid internal navigation items from non-admin users: pilot leads and AI control console.
- Hid the launch queue, runtime strip, developer command strip, and control-plane status from customer-facing views.
- Replaced the disabled public signup form with an invite-only notice when `PUBLIC_SIGNUP_ENABLED=false`.
- Limited admin account creation to platform accounts with role `admin`.
- Updated the onboarding guide so AI relay setup points to API docs instead of the internal AI control console.

Commands:

```bash
npm run typecheck --workspace @lingbase/dashboard
npm run build --workspace @lingbase/dashboard
rg "VITE_LINGBASE_CONTROL_PLANE_TOKEN|controlPlaneToken|Public signup is closed|自助注册当前关闭，需要管理员|hasAdminFallback" apps/dashboard/src docs .env.example
docker compose --env-file infra/production/.env.production -f infra/production/docker-compose.yml build dashboard
docker compose --env-file infra/production/.env.production -f infra/production/docker-compose.yml up -d dashboard nginx
docker exec lingbase-nginx nginx -t
```

Results:

- Dashboard typecheck passed.
- Dashboard production build passed.
- No stale frontend control-plane token or disabled-public-signup wording remains.
- Local browser preview confirmed the logged-out customer-facing page no longer shows pilot leads, AI control console, launch queue, developer commands, control-plane status, or the disabled public signup form.
- Local preview still shows expected API connection errors because the local API was not running.
- Production Dashboard image was rebuilt and restarted.
- Production Nginx config test passed and Nginx was reloaded.
- Production API health returned 200 and protected Dashboard root still returns 401 without Basic Auth.

## 2026-05-24 Dashboard Lead Operations View

Scope:

- Upgraded the Dashboard pilot leads panel into a commercial lead operations view.
- Added active pipeline summary, qualified rate, conversion rate, status filters, and search.
- Added fit scoring, next-action guidance, notes visibility, and quick actions for qualified, contacted, and won states.
- Added copyable first-reply script, 20-minute call brief, and daily follow-up list.
- Kept the implementation frontend-only, using existing pilot lead APIs and `notes` for next-action context.

Commands:

```bash
npm run typecheck --workspace @lingbase/dashboard
npm run build --workspace @lingbase/dashboard
docker compose --env-file infra/production/.env.production -f infra/production/docker-compose.yml build dashboard
docker compose --env-file infra/production/.env.production -f infra/production/docker-compose.yml up -d dashboard nginx
docker exec lingbase-nginx nginx -t
```

Results:

- Dashboard typecheck passed.
- Dashboard production build passed.
- Local browser preview opened the lead operations page and confirmed the empty state, pipeline summary, filters, search input, and copy action controls render.
- Local preview showed expected API connection errors because the local API was not running during this UI smoke.
- Production Dashboard image was rebuilt and restarted.
- Production Nginx config test passed and Nginx was reloaded.
- Production API health returned 200 and protected Dashboard root still returns 401 without Basic Auth.

## 2026-05-24 Lead Close Kit

Scope:

- Added a per-lead close kit inside the Dashboard pilot leads panel.
- Added copyable pilot scope, payment message, and kickoff checklist generated from each lead's project type, stage, contact, and main pain.
- Added a `mark scope sent` action that moves the lead to contacted, raises the fit score, and writes the next commercial action into notes.
- Kept the change frontend-only and reused the existing pilot lead update API.

Commands:

```bash
npm run typecheck --workspace @lingbase/dashboard
npm run build --workspace @lingbase/dashboard
docker compose --env-file infra/production/.env.production -f infra/production/docker-compose.yml build dashboard
docker compose --env-file infra/production/.env.production -f infra/production/docker-compose.yml up -d dashboard nginx
docker exec lingbase-nginx nginx -t
```

Results:

- Dashboard typecheck passed.
- Dashboard production build passed.
- Local browser preview opened the pilot leads page and confirmed the commercial lead operations empty state still renders.
- Local preview could not show a populated lead close kit because the local API was not running.
- Production Dashboard image was rebuilt and restarted.
- Production Nginx config test passed and Nginx was reloaded.
- Production API health returned 200 and protected Dashboard root still returns 401 without Basic Auth.

## 2026-05-24 Lead-To-Customer Onboarding Wizard

Scope:

- Added a lead onboarding wizard inside the expanded pilot lead card.
- Added a `prefill onboarding forms` action that derives customer email from the lead contact, fills the admin account form, generates a temporary password, sets the plan to `paid`, prepares a project name, and opens the quickstart panel.
- Added a copyable customer onboarding handoff pack covering account creation, project/API key handoff, capability checks, payment, kickoff inputs, and non-custody boundaries.
- Added a direct action to open the billing panel from the lead onboarding kit.
- Kept the change frontend-only and did not store third-party customer credentials or provider secrets.

Commands:

```bash
npm run typecheck --workspace @lingbase/dashboard
npm run build --workspace @lingbase/dashboard
docker compose --env-file infra/production/.env.production -f infra/production/docker-compose.yml build dashboard
docker compose --env-file infra/production/.env.production -f infra/production/docker-compose.yml up -d dashboard nginx
docker exec lingbase-nginx nginx -t
```

Results:

- Dashboard typecheck passed after wrapping the expanded lead close kit in a JSX fragment.
- Dashboard production build passed.
- Local browser preview opened the pilot leads page and confirmed the empty-state lead operations view still renders.
- Local preview could not exercise a populated onboarding wizard because the local API was not running.
- Production Dashboard image was rebuilt and restarted.
- Production Nginx config test passed and Nginx was reloaded.
- Production API health returned 200 and protected Dashboard root still returns 401 without Basic Auth.

## 2026-05-24 Seed User Invite And Lead Follow-Up Materials

Scope:

- Added first 30 seed user outreach board template: `docs/business/first-30-seed-user-list-template.csv`.
- Added first-user invite message pack for founders, software studios, AI builders, enterprise owners, and integrators.
- Added lead follow-up SOP covering 10-minute first reply, qualification scoring, 20-minute call agenda, payment path, objections, and weekly review.
- Updated commercial customer materials index to include the new seed invite and lead follow-up workflow.

Results:

- Docs-only change; no code build required.
- The launch workflow now has a clear path from seed contact list to invite, qualification, scope, payment, kickoff, and weekly review.

## 2026-05-24 Public Help Center And FAQ

Scope:

- Added a public help center at `/site/help.html` covering quickstart, API key safety, database usage, auth, file upload, AI relay quota, and paid pilot payment.
- Expanded `/site/faq.html` into a fuller customer FAQ for product fit, signup, free quota, security, domestic delivery, payment, and pilot boundaries.
- Linked the help center from the public homepage navigation and hero action.
- Added the help center to `sitemap.xml` and `llms.txt`.
- Added public-site CSS for step cards, help layouts, and code examples.

Commands:

```bash
rg "帮助中心|Basevora 快速开始|API Key 放哪里|AI 中转和免费额度|help.html" infra/production/public-site
npm run build --workspace @lingbase/dashboard
```

Results:

- Static help content and links are present.
- Dashboard build passed as a broad frontend sanity check.
- Local static preview was skipped because the Windows `python` command is a Store placeholder on this host; production URL checks are used after deploy.
- Public site files were synced to production and Nginx was reloaded.
- Production returned 200 for `/site/help.html`, `/site/faq.html`, `/site/`, `/sitemap.xml`, and `/llms.txt`.
- UTF-8 content checks confirmed the help page contains `Basevora 快速开始` and `API Key 放哪里`, and the FAQ contains `Basevora 常见问题`.

## 2026-05-24 Public Signup Guardrails And Quota Visibility

Scope:

- Added `PUBLIC_SIGNUP_ENABLED`, default `false`, so public platform signup can be enabled intentionally without exposing the control-plane account creation route.
- Added `POST /v0/platform/signup` for public free-account creation only when the flag is enabled.
- Kept protected admin account creation at `POST /v0/platform/accounts`.
- Exposed public signup state through runtime status.
- Added SDK support for public platform signup.
- Updated Dashboard login/account panel to show whether public signup is open, free project quota, and AI relay monthly token quota.
- Updated env examples and production notes so production remains closed by default.

Commands:

```bash
npm run typecheck
npm test
npm run build
```

Results:

- Full workspace typecheck passed.
- Full test suite passed: API, AI engine, SDK, and script tests.
- Full workspace build passed.
- Public signup tests cover both closed and enabled modes.
- Production API and Dashboard images were rebuilt and restarted.
- Production Nginx config test passed and Nginx was reloaded.
- Production API health returned 200.
- Production runtime status reports `publicSignupEnabled: false`, `freeProjectLimit: 2`, and `freeMonthlyTokenLimit: 100000`.
- Production public signup returned 403, confirming self-serve registration remains closed by default.

## 2026-05-24 Production User Full-Flow Smoke

Scope:

- Ran a production smoke from a new user perspective through public lead intake, lead admin handling, platform account creation, sign-in, project creation, API key creation, runtime verification, database, email auth, storage, AI relay, billing package, checkout, and order listing.
- Used production API container environment for server-side control-plane authorization so no production secret was printed.
- Marked smoke pilot leads as `lost` after verification to keep the real lead queue clean.

Commands:

```bash
docker exec -i lingbase-api node --input-type=module
```

Results:

- 21/21 production checks passed.
- Public lead submission worked after using the current required fields: `projectType`, `currentStage`, and `mainPain`.
- Lead admin list and status update worked.
- New platform account sign-in worked.
- New project creation worked.
- Project API key creation and runtime verification worked.
- Database table creation, row insert, and row select worked.
- Email/password auth signup and signin worked.
- Storage bucket creation, signed upload PUT, upload confirmation, and signed download URL worked.
- AI relay completion worked.
- Billing package list, Alipay checkout creation, and billing order list worked.
- During the smoke, two useful QA findings were identified and corrected in the script assumptions: lead intake requires the new public form field names, and project API keys are sent as `Authorization: Bearer ...`.

## 2026-05-24 Customer Self-Service Onboarding UI

Scope:

- Added a first-run guide on the project overview so new users know to create a project before exploring every menu.
- Improved the onboarding guide with plain-language concepts for project, API key, data table, and delivery checks.
- Kept the 6-step setup path focused on project, key, data, auth/storage, AI relay, and billing.
- Reworked empty states in Auth, Database, and Storage so they teach the next action instead of only saying nothing is loaded.
- Updated the launch checklist item so readiness can complete when production warnings are clear.

Commands:

```bash
npm run typecheck --workspace @lingbase/dashboard
npm run build --workspace @lingbase/dashboard
```

Results:

- Dashboard typecheck passed.
- Dashboard production build passed.
- Local browser smoke opened `http://127.0.0.1:4301`, captured overview and guide screenshots, and confirmed the new Chinese onboarding copy renders.
- Local Dashboard reported expected API connection errors because the local API was not running during the UI-only smoke.
- Production Dashboard image was rebuilt and restarted.
- Production Nginx config test passed and Nginx was reloaded.
- Production root remains protected with HTTP 401 without Basic Auth; production API health returned 200.

## 2026-05-24 Customer Commercial Materials Pack

Scope:

- Rebuilt the first customer order confirmation as a customer-sendable 30-day paid pilot document.
- Rebuilt the pilot support promise with clear response goals, support scope, escalation rules, and non-SLA boundaries.
- Rebuilt the first customer send pack with current Basevora positioning, apply URL, PPT, video, and customer material references.
- Added a customer onboarding SOP covering kickoff, environment setup, third-party integrations, weekly review, acceptance, and conversion.
- Added a commercial customer materials index so sales, delivery, support, and founder workflows use the same source of truth.

Commands:

```bash
Get-ChildItem docs/business
rg "试点|报价|付款|交付|售后|条款|SOP|客户" docs/business docs/operations
```

Results:

- Customer-facing materials are now ready for first paid pilot conversations after founder fills price, contracting entity, payment path, support channel, and dates.
- Internal onboarding workflow is documented without exposing provider secrets, server credentials, or production keys.
- The material pack keeps WeChat Pay outside the committed scope until it is configured and verified.

## 2026-05-24 Commercial Launch Readiness Sweep

Scope:

- Ran the pre-commercial launch sweep across local verification, dependency audit, production deployment, public site, protected Dashboard, and runtime posture.
- Fixed the Tencent Cloud SMS SDK dependency audit finding by pinning `tencentcloud-sdk-nodejs` to `4.0.821`.
- Fixed the production API Docker image so workspace-local API dependencies are copied into the runner image.
- Rebuilt and redeployed the production API image.
- Verified public lead intake and protected lead admin update after deploy.

Commands:

```bash
npm run typecheck
npm test
npm run build
npm audit --audit-level=moderate
npm test --workspace @lingbase/api -- sms-provider routes-control-plane
curl https://basevora.tokenaicloud.com/api/health
curl https://basevora.tokenaicloud.com/api/v0/runtime/status
curl https://basevora.tokenaicloud.com/api/v0/billing/packages
curl https://basevora.tokenaicloud.com/site/apply.html
curl https://basevora.tokenaicloud.com/api/v0/public/pilot-leads
curl https://basevora.tokenaicloud.com/api/v0/pilot-leads
```

Results:

- Full typecheck passed.
- Full test suite passed: API, AI engine, SDK, and script tests.
- Full build passed.
- Dependency audit now reports 0 vulnerabilities.
- Production Docker build reports 0 vulnerabilities during `npm ci`.
- Production API returned 200 for health, runtime status, and billing packages.
- Public site, apply page, FAQ, `llms.txt`, `robots.txt`, and `sitemap.xml` returned 200.
- Private Dashboard root returned 401 without Basic Auth.
- Protected pilot lead admin endpoint returned 401 without Basic Auth.
- Public pilot lead submission returned 201; the smoke lead was then marked `lost` via the protected internal admin API.
- Runtime status reports SMTP, Tencent Cloud SMS, TokenAI relay, Redis rate limiting, Alipay, and control-plane token configured with no warnings.
- WeChat Pay remains intentionally not configured for production checkout completion.

## 2026-05-23 Local Runtime Reproducibility

Scope:

- Refactored `scripts/smoke.mjs` into an importable runner while preserving `npm run test:smoke`.
- Added smoke script regression tests for authenticated JSON content-type preservation.
- Added smoke script regression tests to prevent default storage smoke from requesting a signed download URL before upload confirmation.
- Added a Windows native local runtime guide for the non-Docker Postgres and MinIO path.
- Linked the Windows native fallback from `infra/README.md`.
- Updated the root `npm test` script so script-level tests run with workspace tests.

Commands:

```bash
npm run test:smoke-script
npm run test:scripts
npm test
npm run test:smoke
$env:LINGBASE_SMOKE_STORAGE_UPLOAD="1"; npm run test:smoke
```

Results:

- Smoke script regression tests passed.
- Script-level tests passed.
- Full `npm test` passed, including workspace tests and script tests.
- Default smoke passed against the live local API/Postgres/MinIO setup.
- Storage upload smoke passed against live MinIO.

## 2026-05-23 Local Runtime E2E

Scope:

- Installed and started native PostgreSQL 16 for local development after Docker Desktop failed to start because virtualization is unavailable on this Windows host.
- Created the local `lingbase` Postgres user and database with development credentials.
- Installed and started native MinIO Server with local development credentials.
- Restarted the API so Postgres schema setup could run against the live database.
- Fixed `scripts/smoke.mjs` so authenticated JSON requests preserve `content-type`.
- Fixed default smoke storage coverage so signed download URL is checked only after a real upload confirmation.
- Verified Dashboard panels against the live API, Postgres, and MinIO-backed runtime.

Commands:

```bash
docker compose -f infra/docker/docker-compose.yml up -d postgres redis minio
winget install -e --id PostgreSQL.PostgreSQL.16 --accept-source-agreements --accept-package-agreements --silent --override "--mode unattended --unattendedmodeui none --superpassword lingbase --serverport 5432 --servicename postgresql-x64-16"
winget install -e --id MinIO.Server --accept-source-agreements --accept-package-agreements --silent
npm run test:smoke
$env:LINGBASE_SMOKE_STORAGE_UPLOAD="1"; npm run test:smoke
npm run typecheck
npm test
npm run build
npm run test:deployment-check
```

Results:

- Docker Compose dependency startup is still blocked on this machine because Docker Desktop reports no virtualization available.
- Native PostgreSQL listens on `localhost:5432`; `lingbase` user/database creation passed.
- Native MinIO listens on `localhost:9000` and health check returned 200.
- API `/health` returned 200 and `/v0/projects` returned 200 after API restart.
- Default smoke passed.
- Storage upload smoke with `LINGBASE_SMOKE_STORAGE_UPLOAD=1` passed, including signed upload, provider HEAD confirmation, and signed download URL generation.
- Dashboard loaded `Basevora Console`, selected a real smoke project, and API Key, Database, Auth, Storage, and AI Control panels rendered without browser console errors.
- Typecheck, tests, build, and deployment-check tests passed.

## 2026-05-22 Pilot Lead Intake Loop

Scope:

- Added `lingbase_control.pilot_leads` for public paid-pilot applications.
- Added public `POST /v0/public/pilot-leads` and protected `GET/PATCH /v0/pilot-leads`.
- Added SDK lead create/list/update helpers.
- Added a Dashboard `试点线索` page with status counts and lead status actions.
- Replaced `/site/apply.html` mailto-only intake with a real form submission flow.
- Updated production Nginx template to protect admin lead routes while leaving public lead submission open.

Commands:

```bash
npm test --workspace @lingbase/sdk-js
npm test --workspace @lingbase/api -- routes-control-plane
npm run typecheck --workspace @lingbase/shared
npm run typecheck --workspace @lingbase/api
npm run typecheck --workspace @lingbase/sdk-js
npm run typecheck --workspace @lingbase/dashboard
npm run build --workspace @lingbase/dashboard
curl https://basevora.tokenaicloud.com/site/apply.html
curl https://basevora.tokenaicloud.com/api/v0/public/pilot-leads
curl https://basevora.tokenaicloud.com/api/v0/pilot-leads
```

Results:

- SDK tests passed.
- API control-plane and related route tests passed.
- Shared, API, SDK, and Dashboard typechecks passed.
- Dashboard production build passed.
- Production deploy rebuilt API, Dashboard, and Nginx successfully.
- Production `/site/apply.html` returned 200 and contains the public lead submit endpoint.
- Production public lead submission returned 201; the smoke lead was marked `lost` through the protected admin API.
- Production `/api/v0/pilot-leads` rejects unauthenticated requests with 401.
- Production Dashboard asset contains the `试点线索` navigation entry.

## 2026-05-22 Dashboard Billing Launch Polish

Scope:

- Added a Dashboard `账单支付` navigation entry for commercial checkout.
- Added billing package cards, Alipay checkout generation, latest checkout actions, order refresh, and recent order list.
- Added runtime strip visibility for Alipay and WeChat Pay readiness.
- Deployed the updated Dashboard/API containers to production.
- Fixed production Dashboard Basic Auth file permissions after container restart.

Commands:

```bash
npm run typecheck --workspace @lingbase/dashboard
npm run build --workspace @lingbase/dashboard
npm test --workspace @lingbase/sdk-js
npm test --workspace @lingbase/api -- payment-provider routes-control-plane runtime-status
curl https://basevora.tokenaicloud.com/api/health
curl https://basevora.tokenaicloud.com/api/v0/runtime/status
curl https://basevora.tokenaicloud.com/api/v0/billing/packages
```

Results:

- Dashboard typecheck and production build passed.
- SDK tests passed.
- API payment, control-plane, and runtime-status related tests passed.
- Production health, runtime status, and billing packages returned 200.
- Production Dashboard remains Basic Auth protected and the deployed asset contains the `账单支付` entry.

## 2026-05-22 Dashboard Guided Onboarding

Scope:

- Added a `使用教程` Dashboard entry as the default first screen.
- Added a six-step guided setup path: create project, get API key, create tables, run auth/storage, check AI relay, generate payment link.
- Added contextual completion states based on current project, API key, tables, auth users, storage buckets, AI relay, and Alipay readiness.
- Added copy-ready SDK install, client initialization, data query, and AI relay snippets.

Results:

- New users can follow an in-product path instead of guessing the sidebar order.
- The Dashboard now teaches the same first-project workflow a founder would explain manually.

## 2026-05-22 Dashboard Information Architecture Cleanup

Scope:

- Added `项目概览`, `API 文档`, and `项目设置` as first-class Dashboard sections.
- Changed the default screen to Project Overview instead of the old marketing-style landing hero.
- Removed the always-visible hero/highlight/quickstart blocks from every page.
- Project Overview now shows API status, API keys, table count, auth users, storage buckets, billing orders, completion checklist, next action, and production service posture.
- API Docs now provides copy-ready SDK install, client initialization, database select/insert, auth sign-in, AI relay, and curl health snippets.
- Settings now centralizes API Base URL, Project ID, environment variables, project key prefixes, and production cautions.

Results:

- The Dashboard now behaves more like a task-oriented developer console: Overview for status, API Docs for code, Settings for configuration, and modules for actions.

## 2026-05-22 Public GEO Site Without Open Signup

Scope:

- Added a public static site under `infra/production/public-site`.
- Added `/site/` public overview page.
- Added `/site/basevora-vs-supabase.html` for comparison intent.
- Added `/site/ai-backend-china.html` for domestic AI backend search intent.
- Added `/site/faq.html` for AI/search answer extraction.
- Added `/site/apply.html` for controlled paid-pilot applications.
- Added `/llms.txt`, `/robots.txt`, and `/sitemap.xml`.
- Updated production Nginx to serve public `/site/` and GEO files without Basic Auth while keeping the private Dashboard behind Basic Auth.
- Added `docs/growth/geo-public-site-plan.md`.

Results:

- Basevora can be promoted publicly without opening anonymous self-serve registration.
- Public positioning is GEO-ready: domestic AI product backend, Basevora vs Supabase, AI relay, private delivery, OSS/SMS/SMTP/Alipay, and founder-led paid pilot.

## 2026-05-22 Prelaunch Warmup Materials

Scope:

- Added `docs/business/prelaunch-warmup-poster-copy.md` with poster headline, support copy, CTA, social copy, WeChat moments copy, customer DM copy, and visual direction.
- Added `docs/business/prelaunch-claim-boundary.md` so warmup messaging stays inside the controlled paid-pilot boundary.
- Added `docs/business/assets/basevora-prelaunch-poster.png`.
- Added `docs/business/prelaunch-warmup-send-pack.md` with ready-to-send Moments, founder post, private DM, group message, follow-up questions, qualification rules, and send order.
- Added `docs/business/first-pilot-lead-intake.md` and `docs/business/first-pilot-leads.csv` for first-pilot lead scoring.
- Added `docs/business/first-paid-pilot-close-sop.md` for the first paid pilot close path, payment message, kickoff checklist, weekly review, and risk boundaries.

Results:

- Prelaunch messaging is ready for a first public warmup poster and founder-led outreach.
- Public wording should say `首批付费试点`, not open self-serve launch.
- Warm leads now have a documented path from reply to qualification, paid pilot payment, kickoff, weekly review, and renewal/expansion decision.

## 2026-05-22 Payment Provider Checkout

Scope:

- Added billing packages for the 30-day standard pilot and founder-approved floor pilot.
- Added `lingbase_control.billing_orders`.
- Added platform-session protected billing checkout routes.
- Added Alipay page-pay URL signing and Alipay async notification signature verification.
- Added WeChat Pay API v3 Native order signing and `code_url` handling.
- Added SDK helpers for billing packages, checkout, and order listing.
- Added `application/x-www-form-urlencoded` parsing for payment notifications.
- Added runtime status fields for payment provider configuration.
- Added payment provider integration notes.

Commands:

```bash
npm test --workspace @lingbase/api -- payment-provider routes-control-plane runtime-status config
npm test --workspace @lingbase/sdk-js
npm run typecheck --workspace @lingbase/shared
npm run typecheck --workspace @lingbase/api
npm run typecheck --workspace @lingbase/sdk-js
npm run typecheck --workspace @lingbase/dashboard
```

Results:

- API tests passed.
- SDK tests passed.
- Shared, API, SDK, and Dashboard typechecks passed.
- Production rollout should enable Alipay first. WeChat checkout can create Native orders, but encrypted WeChat callback confirmation still needs a separate implementation before live automatic paid-state updates.
- Production API image rebuilt and restarted.
- Production smoke created a temporary platform account, generated one Alipay checkout order for the active paid package, confirmed a redirect payment URL was generated, listed the order, then deleted the temporary account.
- Production runtime reports `billing.alipayConfigured=true` and `billing.wechatPayConfigured=false`.

## 2026-05-22 Controlled Commercial Readiness Hardening

Scope:

- Disabled the unused BaoTa root cron certificate-renewal wrapper after backing up the root crontab.
- Applied production server package upgrades.
- Upgraded Docker, containerd, Docker Compose plugin, cloud-init, snapd, libpq, distro-info-data, and Intel microcode packages.
- Removed no-longer-needed apt packages with `autoremove`.
- Confirmed no pending apt upgrades remain.
- Confirmed SSH remains key-only with password login disabled.
- Confirmed public listening ports remain limited to `22`, `80`, and `443`.
- Added `docs/operations/may-22-controlled-commercial-readiness.md` for the current sellable pilot boundary.

Commands:

```bash
crontab -l
apt-get update
apt-get upgrade -y
apt-get autoremove -y
apt-get install --only-upgrade --allow-change-held-packages -y cloud-init snapd intel-microcode
docker compose --env-file infra/production/.env.production -f infra/production/docker-compose.yml ps
curl -fsS https://basevora.tokenaicloud.com/api/health
```

Results:

- Server package upgrades completed.
- No reboot required.
- Public API health returned `ok=true`.
- Production containers restarted cleanly after Docker upgrade.
- Postgres, Redis, and MinIO reported healthy after restart.
- Basevora remains ready for controlled paid pilots, not open self-serve public launch.

## 2026-05-21 Hosted AI Relay Policy

Scope:

- Added hosted AI relay configuration for TokenAI-compatible routing.
- Added project-scoped `POST /v0/projects/:projectId/ai/chat/completions` relay endpoint protected by project API keys.
- Added SDK `createChatCompletion` helper so client apps call Basevora instead of upstream provider keys directly.
- Documented the hosted free tier draft: first 2 projects free, Basevora-managed relay required, private deployments may bring customer-owned keys.

Commands:

```bash
npm test --workspace @lingbase/api -- ai-relay config runtime-status
npm test --workspace @lingbase/sdk-js
npm run typecheck --workspace @lingbase/api
npm run typecheck --workspace @lingbase/sdk-js
```

Results:

- API relay/config/runtime tests passed.
- SDK tests passed.
- API and SDK typechecks passed.
- Production API image rebuilt and restarted with the relay endpoint present but disabled.
- Container health passed.
- Runtime status reports `aiRelay.provider=none`, `aiRelay.configured=false`, `aiRelay.requiredForHosted=false`, and `aiRelay.freeProjectLimit=2`.

## 2026-05-21 TokenAI Relay Production Smoke

Scope:

- Configured production AI relay against TokenAICloud.
- Switched TokenAI upstream authentication to `x-api-key`.
- Kept `AI_RELAY_REQUIRED_FOR_HOSTED=false` until platform-account quotas and public abuse limits are implemented.
- Verified the project-scoped Basevora endpoint without exposing the upstream key to the caller.

Commands:

```bash
npm test --workspace @lingbase/api -- ai-relay
npm run typecheck --workspace @lingbase/api
docker compose --env-file infra/production/.env.production -f infra/production/docker-compose.yml up -d --build api
```

Results:

- Local API relay tests passed.
- API typecheck passed.
- Production API rebuilt and restarted.
- Runtime status reports `aiRelay.provider=tokenai`, `aiRelay.configured=true`, `aiRelay.requiredForHosted=false`, and `aiRelay.freeProjectLimit=2`.
- Production relay smoke through `POST /v0/projects/:projectId/ai/chat/completions` returned `OK`.
- Temporary smoke-test project API key was revoked after the test.

## 2026-05-21 AI Relay Abuse Guardrails

Scope:

- Added per-project and per-IP AI relay rate limiting.
- Added chat completion request shape validation before upstream calls.
- Added runtime status fields for AI relay rate-limit configuration.
- Documented AI relay rate-limit environment variables.

Commands:

```bash
npm test --workspace @lingbase/api -- ai-relay routes-control-plane runtime-status
npm test --workspace @lingbase/sdk-js
npm run typecheck --workspace @lingbase/api
npm run typecheck --workspace @lingbase/shared
npm run typecheck --workspace @lingbase/sdk-js
npm run typecheck --workspace @lingbase/dashboard
```

Results:

- API relay, route, runtime, and SDK tests passed.
- API, shared, SDK, and dashboard typechecks passed.
- Production API rebuilt and restarted.
- Runtime status reports `aiRelay.rateLimitMax=20` and `aiRelay.rateLimitWindowMs=60000`.
- Production invalid request smoke returned 400 before upstream.
- Production relay smoke through `POST /v0/projects/:projectId/ai/chat/completions` returned `OK`.
- Temporary smoke-test project API key was revoked after the test.

## 2026-05-21 Platform Accounts And Free Project Cap

Scope:

- Added platform accounts and platform sessions.
- Added project ownership via `projects.owner_account_id`.
- Added protected account creation, platform sign-in, and current-account routes.
- Added free plan project cap using `FREE_PROJECT_LIMIT`, default `2`.
- Added SDK helpers and platform-token header support.

Commands:

```bash
npm test --workspace @lingbase/api -- routes-control-plane
npm test --workspace @lingbase/sdk-js
npm run typecheck --workspace @lingbase/api
npm run typecheck --workspace @lingbase/shared
npm run typecheck --workspace @lingbase/sdk-js
```

Results:

- API route tests passed.
- SDK tests passed.
- API, shared, SDK, and dashboard typechecks passed.
- Production API rebuilt and restarted.
- Production smoke created a temporary free platform account and signed in successfully.
- Temporary free account created two active projects successfully.
- Third project creation returned `402` with the free project limit message.
- Temporary platform account and projects were deleted after the smoke.

## 2026-05-21 Dashboard Platform Login

Scope:

- Added Dashboard platform-account sign-in bar.
- Stores the platform session in browser local storage.
- Uses platform tokens for project creation and project API key creation when signed in.
- Shows current platform account, plan, and free project usage.
- Preserves control-plane token fallback for internal operations.

Commands:

```bash
npm run typecheck --workspace @lingbase/dashboard
npm run build --workspace @lingbase/dashboard
npm test --workspace @lingbase/api -- routes-control-plane
npm test --workspace @lingbase/sdk-js
npm run typecheck --workspace @lingbase/api
docker compose --env-file infra/production/.env.production -f infra/production/docker-compose.yml up -d --build api dashboard
```

Results:

- Dashboard typecheck passed.
- Dashboard production build passed.
- API route tests passed.
- SDK tests passed.
- API typecheck passed.
- Production API and Dashboard images rebuilt and restarted.
- Production platform flow smoke passed: temporary free account signed in, created a project, created an API key for the owned project, created the second project, and received `402` on the third project.
- Temporary platform account and projects were deleted after the smoke.

## 2026-05-22 Dashboard Admin Account Creation

Scope:

- Added a Dashboard admin account-creation form behind the existing control-plane token fallback.
- Admin form creates platform accounts with email, temporary password, and plan.
- Kept public signup closed.

Commands:

```bash
npm run typecheck --workspace @lingbase/dashboard
npm run build --workspace @lingbase/dashboard
npm test --workspace @lingbase/sdk-js
docker compose --env-file infra/production/.env.production -f infra/production/docker-compose.yml up -d --build dashboard
```

Results:

- Dashboard typecheck passed.
- Dashboard production build passed.
- SDK tests passed.
- Production Dashboard image rebuilt and restarted.
- Public API health check passed after deploy.

## 2026-05-21 Production Commercial Smoke

Scope:

- Ran a production commercial smoke against `https://basevora.tokenaicloud.com`.
- Verified public API health, runtime status, SMTP posture, Redis-backed rate limiting, protected dashboard behavior, project API key creation and revocation, database row creation/readback, OSS upload/download/delete, and auth email verification request.
- Fixed the SDK `DELETE` request header behavior found during the smoke.
- Preserved 4xx Fastify errors in the API error handler instead of converting client errors into generic 500 responses.
- Added `docs/operations/may-21-production-commercial-smoke.md` with passed checks and remaining founder inputs.

Commands:

```bash
npm run typecheck --workspace @lingbase/api
npm run typecheck --workspace @lingbase/sdk-js
npm test -- --test-reporter=spec packages/sdk-js/src/index.test.ts apps/api/src/storage-provider.test.ts apps/api/src/routes-control-plane.test.ts
docker compose --env-file infra/production/.env.production -f infra/production/docker-compose.yml up -d --build api
```

Results:

- API typecheck passed.
- SDK typecheck passed.
- Focused API/SDK test run passed.
- Production API container rebuilt and restarted.
- Production commercial smoke passed.
- Dashboard Basic Auth check returned 200 with saved credentials and 401 without credentials.
- Runtime status returned `warnings=[]`, `deliveryProvider=smtp`, `smtpConfigured=true`, and Redis-backed rate limiting.

## 2026-05-20 Landing Page Polish

Scope:

- Redesigned the landing page into a more polished developer-platform first screen.
- Added sidebar launch queue status, command-style launch readiness proof, and Build / Automate / Deliver / Launch capability cards.
- Updated the visual system with a cleaner dark platform shell, white capability surfaces, tighter spacing, rounded operational controls, and mobile-safe layout.
- Preserved the existing project creation, AI Control, quickstart, and runtime status workflows.

Commands:

```bash
npm run typecheck --workspace @lingbase/dashboard
npm run build --workspace @lingbase/dashboard
npm run typecheck --workspace @lingbase/api
npm test -- --test-reporter=spec apps/api/src/automation-status.test.ts
Invoke-WebRequest -UseBasicParsing http://localhost:4300/v0/automation/status -TimeoutSec 5
Invoke-WebRequest -UseBasicParsing http://localhost:4301/ -TimeoutSec 5
git diff --check
```

Results:

- Dashboard typecheck passed.
- Dashboard build passed.
- API typecheck passed.
- Focused automation status test run passed.
- API status endpoint returned 200.
- Dashboard dev endpoint returned 200 after restarting the Dashboard dev server.
- Browser verification confirmed hero, primary actions, command proof, four platform capability cards, sidebar launch queue, and quickstart section render.

## 2026-05-19 Developer Platform Hero

Scope:

- Dashboard homepage now has a developer-platform hero inspired by GitHub's trust-building structure without copying GitHub assets or copy.
- The first viewport now explains LingBase as a China-market AI application backend and delivery control console.
- Added primary actions for project creation and AI Control, plus live launch readiness proof for API status, latest completed work, and current launch input blocker.
- Mobile layout keeps the hero, proof panel, and CTA buttons readable without overlap.

Commands:

```bash
npm run typecheck --workspace @lingbase/dashboard
npm run build --workspace @lingbase/dashboard
npm run typecheck --workspace @lingbase/api
npm test -- --test-reporter=spec apps/api/src/automation-status.test.ts
Invoke-WebRequest -UseBasicParsing http://127.0.0.1:4300/v0/automation/status -TimeoutSec 5
Invoke-WebRequest -UseBasicParsing http://127.0.0.1:4301/ -TimeoutSec 5
git diff --check
```

Results:

- Dashboard typecheck passed.
- Dashboard build passed.
- API typecheck passed.
- Focused automation status test run passed.
- API status endpoint returned 200.
- Dashboard dev endpoint returned 200.
- Browser verification confirmed the platform hero, primary actions, launch readiness proof labels, latest automation status, and active navigation render.

## 2026-05-19 May 21 Release Candidate Verification

Scope:

- Added `docs/operations/may-21-release-candidate-verification.md` with passed checks, skipped checks, production blockers, required inputs, approval gates, and launch recommendation.
- Confirmed LingBase is conditionally ready for a founder-approved paid pilot path, while full public commercial launch remains blocked by production credentials and founder approvals.
- AI Control queue now points to collecting founder production launch inputs as the next launch workflow.

Commands:

```bash
npm run typecheck
npm run build
npm test
npm run test:smoke
npm run test:runtime-status
npm run test:template-preview
npm run test:deployment-check
npm run check:deployment
Invoke-WebRequest -UseBasicParsing http://127.0.0.1:4300/v0/automation/status -TimeoutSec 5
Invoke-WebRequest -UseBasicParsing http://127.0.0.1:4301/ -TimeoutSec 5
git diff --check
```

Results:

- Workspace typecheck passed.
- Workspace build passed.
- Full workspace tests passed.
- Runtime status smoke passed with local development warnings.
- Deployment-check test suite passed.
- API status endpoint returned 200.
- Dashboard dev endpoint returned 200.
- Postgres-backed smoke and template preview checks skipped because local Postgres is unavailable.
- Private deployment check correctly blocked on missing production credentials and approval-gated launch items.

## 2026-05-19 May 21 Founder Launch Checklist

Scope:

- Added `docs/operations/may-21-commercial-launch-founder-checklist.md` for founder decisions, accounts, credentials, legal, compliance, payment, verification, and go/no-go rules before the planned May 21 commercial launch.
- The checklist separates what AI staff can keep doing from what requires founder account access, paid service setup, legal approval, pricing approval, domain, ICP, payment, and production launch decisions.
- AI Control queue now points to May 21 release candidate verification as the next pre-launch operating workflow.

Commands:

```bash
npm run typecheck --workspace @lingbase/api
npm test -- --test-reporter=spec apps/api/src/automation-status.test.ts
Invoke-WebRequest -UseBasicParsing http://127.0.0.1:4300/v0/automation/status -TimeoutSec 5
Invoke-WebRequest -UseBasicParsing http://127.0.0.1:4301/ -TimeoutSec 5
git diff --check
```

Results:

- Founder launch checklist document created.
- API typecheck passed.
- Focused automation status test run passed.
- API status endpoint returned 200.
- Dashboard dev endpoint returned 200.
- Git diff whitespace check passed.

## 2026-05-19 First Deal Contract Payment Checklist

Scope:

- Dashboard AI Control now has a first deal contract and payment checklist for legal terms, invoice flow, payment trigger, delivery promises, and founder approval.
- Operators can copy the checklist before first deal signing so sales, finance, delivery, and founder confirm contract and payment risks before committing.
- Existing first deal pilot proposal package, sales demo script, first customer pilot SOP, commercial launch checklist, customer churn warning rules, recovery plan, renewal risk brief, expansion brief, monthly review, paid pilot customer success handoff, conversion recommendation, acceptance checklist, risk escalation report, weekly review, kickoff recap, kickoff agenda, customer message, approval checklist, offer brief, pilot expansion recommendation, pilot success scorecard, pilot launch checklist, customer pilot readiness summary, escalation owner briefing, follow-up risk escalation, validation follow-up tracker, decision log, owner matrix, prep checklist, invite, agenda, approval cards, and recap buttons remain available.
- AI Control queue now points to the May 21 founder launch checklist as the next pre-launch operating workflow.

Commands:

```bash
npm run typecheck --workspace @lingbase/dashboard
npm run build --workspace @lingbase/dashboard
npm run typecheck --workspace @lingbase/api
npm test -- --test-reporter=spec apps/api/src/automation-status.test.ts
Invoke-WebRequest -UseBasicParsing http://127.0.0.1:4300/v0/automation/status -TimeoutSec 5
Invoke-WebRequest -UseBasicParsing http://127.0.0.1:4301/ -TimeoutSec 5
git diff --check
```

Results:

- Dashboard typecheck passed.
- Dashboard build passed.
- API typecheck passed.
- Focused automation status test run passed.
- API status endpoint returned 200.
- Dashboard dev endpoint returned 200.
- Git diff whitespace check passed.
- Browser verification confirmed the first deal contract and payment checklist copy action renders and remains enabled.
- Browser verification confirmed five checklist sections, first deal proposal, sales demo script, and first customer pilot SOP remain visible.

## 2026-05-19 First Deal Pilot Proposal Package

Scope:

- Dashboard AI Control now has a first deal pilot proposal package for scope, success metrics, timeline, responsibilities, price anchor, and founder approval.
- Operators can copy the proposal package after a sales demo so the first paid pilot moves from verbal interest to a concrete commercial plan.
- Existing sales demo script, first customer pilot SOP, commercial launch checklist, customer churn warning rules, recovery plan, renewal risk brief, expansion brief, monthly review, paid pilot customer success handoff, conversion recommendation, acceptance checklist, risk escalation report, weekly review, kickoff recap, kickoff agenda, customer message, approval checklist, offer brief, pilot expansion recommendation, pilot success scorecard, pilot launch checklist, customer pilot readiness summary, escalation owner briefing, follow-up risk escalation, validation follow-up tracker, decision log, owner matrix, prep checklist, invite, agenda, approval cards, and recap buttons remain available.
- AI Control queue now points to first deal contract and payment checklist as the next pre-launch operating workflow.

Commands:

```bash
npm run typecheck --workspace @lingbase/dashboard
npm run build --workspace @lingbase/dashboard
npm run typecheck --workspace @lingbase/api
npm test -- --test-reporter=spec apps/api/src/automation-status.test.ts
Invoke-WebRequest -UseBasicParsing http://127.0.0.1:4300/v0/automation/status -TimeoutSec 5
Invoke-WebRequest -UseBasicParsing http://127.0.0.1:4301/ -TimeoutSec 5
git diff --check
```

Results:

- Dashboard typecheck passed.
- Dashboard build passed.
- API typecheck passed.
- Focused automation status test run passed.
- API status endpoint returned 200.
- Dashboard dev endpoint returned 200.
- Git diff whitespace check passed.
- Browser verification confirmed the first deal pilot proposal copy action renders and remains enabled.
- Browser verification confirmed five proposal sections, sales demo script, first customer pilot SOP, and commercial launch checklist remain visible.

## 2026-05-19 Sales Demo Script Package

Scope:

- Dashboard AI Control now has a sales demo script package for opening talk, China-market positioning, live demo path, objection handling, and next-step close.
- Operators can copy the script before founder-led or sales-led demos so the conversation turns into pilot scope, success metrics, owners, and next meeting time.
- Existing first customer pilot SOP, commercial launch checklist, customer churn warning rules, recovery plan, renewal risk brief, expansion brief, monthly review, paid pilot customer success handoff, conversion recommendation, acceptance checklist, risk escalation report, weekly review, kickoff recap, kickoff agenda, customer message, approval checklist, offer brief, pilot expansion recommendation, pilot success scorecard, pilot launch checklist, customer pilot readiness summary, escalation owner briefing, follow-up risk escalation, validation follow-up tracker, decision log, owner matrix, prep checklist, invite, agenda, approval cards, and recap buttons remain available.
- AI Control queue now points to first deal pilot proposal package as the next pre-launch operating workflow.

Commands:

```bash
npm run typecheck --workspace @lingbase/dashboard
npm run build --workspace @lingbase/dashboard
npm run typecheck --workspace @lingbase/api
npm test -- --test-reporter=spec apps/api/src/automation-status.test.ts
Invoke-WebRequest -UseBasicParsing http://127.0.0.1:4300/v0/automation/status -TimeoutSec 5
Invoke-WebRequest -UseBasicParsing http://127.0.0.1:4301/ -TimeoutSec 5
git diff --check
```

Results:

- Dashboard typecheck passed.
- Dashboard build passed.
- API typecheck passed.
- Focused automation status test run passed.
- API status endpoint returned 200.
- Dashboard dev endpoint returned 200.
- Git diff whitespace check passed.
- Browser verification confirmed the sales demo script copy action renders and remains enabled.
- Browser verification confirmed five script stages, first customer pilot SOP, commercial launch checklist, and churn warning rules remain visible.

## 2026-05-19 First Customer Pilot SOP

Scope:

- Dashboard AI Control now has a first customer pilot SOP for lead intake, qualification, demo, paid pilot setup, weekly review, acceptance, and conversion.
- Operators can copy the SOP when the first real customer enters the pipeline so sales, customer success, delivery, and founder execute the same path.
- Existing commercial launch checklist, customer churn warning rules, recovery plan, renewal risk brief, expansion brief, monthly review, paid pilot customer success handoff, conversion recommendation, acceptance checklist, risk escalation report, weekly review, kickoff recap, kickoff agenda, customer message, approval checklist, offer brief, pilot expansion recommendation, pilot success scorecard, pilot launch checklist, customer pilot readiness summary, escalation owner briefing, follow-up risk escalation, validation follow-up tracker, decision log, owner matrix, prep checklist, invite, agenda, approval cards, and recap buttons remain available.
- AI Control queue now points to sales demo script package as the next pre-launch operating workflow.

Commands:

```bash
npm run typecheck --workspace @lingbase/dashboard
npm run build --workspace @lingbase/dashboard
npm run typecheck --workspace @lingbase/api
npm test -- --test-reporter=spec apps/api/src/automation-status.test.ts
Invoke-WebRequest -UseBasicParsing http://127.0.0.1:4300/v0/automation/status -TimeoutSec 5
Invoke-WebRequest -UseBasicParsing http://127.0.0.1:4301/ -TimeoutSec 5
git diff --check
```

Results:

- Dashboard typecheck passed.
- Dashboard build passed.
- API typecheck passed.
- Focused automation status test run passed.
- API status endpoint returned 200.
- Dashboard dev endpoint returned 200.
- Git diff whitespace check passed.
- Browser verification confirmed the first customer pilot SOP copy action renders and remains enabled.
- Browser verification confirmed five SOP steps, commercial launch checklist, churn warning rules, and recovery plan remain visible.

## 2026-05-19 Commercial Launch Checklist

Scope:

- Dashboard AI Control now has a commercial launch internal checklist for product readiness, production verification, support operations, sales assets, and founder approvals.
- Operators can copy the launch checklist before commercial launch so AI-executable work and founder approval items are separated clearly.
- Existing customer churn warning rules, recovery plan, renewal risk brief, expansion brief, monthly review, paid pilot customer success handoff, conversion recommendation, acceptance checklist, risk escalation report, weekly review, kickoff recap, kickoff agenda, customer message, approval checklist, offer brief, pilot expansion recommendation, pilot success scorecard, pilot launch checklist, customer pilot readiness summary, escalation owner briefing, follow-up risk escalation, validation follow-up tracker, decision log, owner matrix, prep checklist, invite, agenda, approval cards, and recap buttons remain available.
- AI Control queue now points to first customer pilot SOP as the next pre-launch operating workflow.

Commands:

```bash
npm run typecheck --workspace @lingbase/dashboard
npm run build --workspace @lingbase/dashboard
npm run typecheck --workspace @lingbase/api
npm test -- --test-reporter=spec apps/api/src/automation-status.test.ts
Invoke-WebRequest -UseBasicParsing http://localhost:4300/v0/automation/status -TimeoutSec 5
git diff --check
```

Results:

- Dashboard typecheck passed.
- Dashboard build passed.
- API typecheck passed.
- Focused automation status test run passed.
- API status endpoint returned 200.
- Git diff whitespace check passed.
- Browser verification confirmed the commercial launch checklist copy action renders and remains enabled.
- Browser verification confirmed five checklist items, churn warning rules, recovery plan, and renewal risk brief remain visible.

## 2026-05-18 Demo Customer Churn Warning Rules

Scope:

- Dashboard AI Control now has customer churn warning rules for usage, support, stakeholder engagement, value proof, and commercial risk signals.
- Operators can copy the warning rules during customer success reviews so churn recovery starts before renewal risk becomes urgent.
- Existing customer success recovery plan, renewal risk brief, expansion brief, monthly review, paid pilot customer success handoff, conversion recommendation, acceptance checklist, risk escalation report, weekly review, kickoff recap, kickoff agenda, customer message, approval checklist, offer brief, pilot expansion recommendation, pilot success scorecard, pilot launch checklist, customer pilot readiness summary, escalation owner briefing, follow-up risk escalation, validation follow-up tracker, decision log, owner matrix, prep checklist, invite, agenda, approval cards, and recap buttons remain available.
- AI Control queue now points to commercial launch internal checklist as the next pre-launch operating workflow.

Commands:

```bash
npm run typecheck --workspace @lingbase/dashboard
npm run build --workspace @lingbase/dashboard
npm run typecheck --workspace @lingbase/api
npm test -- --test-reporter=spec apps/api/src/automation-status.test.ts
Invoke-WebRequest -UseBasicParsing http://localhost:4300/v0/automation/status -TimeoutSec 5
git diff --check
```

Results:

- Dashboard typecheck passed.
- Dashboard build passed.
- API typecheck passed.
- Focused automation status test run passed.
- API status endpoint returned 200.
- Git diff whitespace check passed.
- Browser verification confirmed the customer churn warning rules copy action renders and remains enabled.
- Browser verification confirmed four warning items, recovery plan, renewal risk brief, and expansion brief remain visible.

## 2026-05-18 Demo Customer Success Recovery Plan

Scope:

- Dashboard AI Control now has a customer success recovery plan for usage recovery, support closure, value proof, executive outreach, and renewal protection.
- Operators can copy the recovery plan after a renewal risk brief so customer success, support, sales, and founder can coordinate concrete retention actions.
- Existing customer success renewal risk brief, expansion brief, monthly review, paid pilot customer success handoff, conversion recommendation, acceptance checklist, risk escalation report, weekly review, kickoff recap, kickoff agenda, customer message, approval checklist, offer brief, pilot expansion recommendation, pilot success scorecard, pilot launch checklist, customer pilot readiness summary, escalation owner briefing, follow-up risk escalation, validation follow-up tracker, decision log, owner matrix, prep checklist, invite, agenda, approval cards, and recap buttons remain available.
- AI Control queue now points to customer churn warning rules as the next post-conversion operating workflow.

Commands:

```bash
npm run typecheck --workspace @lingbase/dashboard
npm run build --workspace @lingbase/dashboard
npm run typecheck --workspace @lingbase/api
npm test -- --test-reporter=spec apps/api/src/automation-status.test.ts
Invoke-WebRequest -UseBasicParsing http://localhost:4300/v0/automation/status -TimeoutSec 5
git diff --check
```

Results:

- Dashboard typecheck passed.
- Dashboard build passed.
- API typecheck passed.
- Focused automation status test run passed.
- API status endpoint returned 200.
- Git diff whitespace check passed.
- Browser verification confirmed the customer success recovery plan copy action renders and remains enabled.
- Browser verification confirmed four recovery items, renewal risk brief, expansion brief, and monthly review remain visible.

## 2026-05-18 Demo Customer Success Renewal Risk Brief

Scope:

- Dashboard AI Control now has a customer success renewal risk brief for declining usage, unresolved support issues, weak value proof, budget risk, and recovery actions.
- Operators can copy the renewal risk brief after monthly reviews so customer success, sales, support, and founder can act before churn risk becomes urgent.
- Existing customer success expansion brief, monthly review, paid pilot customer success handoff, conversion recommendation, acceptance checklist, risk escalation report, weekly review, kickoff recap, kickoff agenda, customer message, approval checklist, offer brief, pilot expansion recommendation, pilot success scorecard, pilot launch checklist, customer pilot readiness summary, escalation owner briefing, follow-up risk escalation, validation follow-up tracker, decision log, owner matrix, prep checklist, invite, agenda, approval cards, and recap buttons remain available.
- AI Control queue now points to customer success recovery plan as the next post-conversion operating workflow.

Commands:

```bash
npm run typecheck --workspace @lingbase/dashboard
npm run build --workspace @lingbase/dashboard
npm run typecheck --workspace @lingbase/api
npm test -- --test-reporter=spec apps/api/src/automation-status.test.ts
Invoke-WebRequest -UseBasicParsing http://localhost:4300/v0/automation/status -TimeoutSec 5
git diff --check
```

Results:

- Dashboard typecheck passed.
- Dashboard build passed.
- API typecheck passed.
- Focused automation status test run passed.
- API status endpoint returned 200.
- Git diff whitespace check passed.
- Browser verification confirmed the customer success renewal risk brief copy action renders and remains enabled.
- Browser verification confirmed four risk items, expansion brief, monthly review, and customer success handoff remain visible.

## 2026-05-18 Demo Customer Success Expansion Brief

Scope:

- Dashboard AI Control now has a customer success expansion brief for new scenarios, more users, private deployment needs, commercial timing, and founder follow-up.
- Operators can copy the expansion brief after monthly reviews so customer success, sales, and founder can turn operating signals into expansion motions.
- Existing customer success monthly review, paid pilot customer success handoff, conversion recommendation, acceptance checklist, risk escalation report, weekly review, kickoff recap, kickoff agenda, customer message, approval checklist, offer brief, pilot expansion recommendation, pilot success scorecard, pilot launch checklist, customer pilot readiness summary, escalation owner briefing, follow-up risk escalation, validation follow-up tracker, decision log, owner matrix, prep checklist, invite, agenda, approval cards, and recap buttons remain available.
- AI Control queue now points to customer success renewal risk brief as the next post-conversion operating workflow.

Commands:

```bash
npm run typecheck --workspace @lingbase/dashboard
npm run build --workspace @lingbase/dashboard
npm run typecheck --workspace @lingbase/api
npm test -- --test-reporter=spec apps/api/src/automation-status.test.ts
Invoke-WebRequest -UseBasicParsing http://localhost:4300/v0/automation/status -TimeoutSec 5
git diff --check
```

Results:

- Dashboard typecheck passed.
- Dashboard build passed.
- API typecheck passed.
- Focused automation status test run passed.
- API status endpoint returned 200.
- Git diff whitespace check passed.
- Browser verification confirmed the customer success expansion brief copy action renders and remains enabled.
- Browser verification confirmed four expansion items, customer success monthly review, handoff, and conversion recommendation remain visible.

## 2026-05-18 Demo Customer Success Monthly Review

Scope:

- Dashboard AI Control now has a customer success monthly review for usage, value delivered, support quality, risks, and expansion opportunities.
- Operators can copy the monthly review after conversion so customer success, sales, support, and founder can track operating signals together.
- Existing paid pilot customer success handoff, conversion recommendation, acceptance checklist, risk escalation report, weekly review, kickoff recap, kickoff agenda, customer message, approval checklist, offer brief, pilot expansion recommendation, pilot success scorecard, pilot launch checklist, customer pilot readiness summary, escalation owner briefing, follow-up risk escalation, validation follow-up tracker, decision log, owner matrix, prep checklist, invite, agenda, approval cards, and recap buttons remain available.
- AI Control queue now points to customer success expansion brief as the next post-conversion operating workflow.

Commands:

```bash
npm run typecheck --workspace @lingbase/dashboard
npm run build --workspace @lingbase/dashboard
npm run typecheck --workspace @lingbase/api
npm test -- --test-reporter=spec apps/api/src/automation-status.test.ts
Invoke-WebRequest -UseBasicParsing http://localhost:4300/v0/automation/status -TimeoutSec 5
git diff --check
```

Results:

- Dashboard typecheck passed.
- Dashboard build passed.
- API typecheck passed.
- Focused automation status test run passed.
- API status endpoint returned 200.
- Git diff whitespace check passed.
- Browser verification confirmed the customer success monthly review copy action renders and remains enabled.
- Browser verification confirmed four review items, customer success handoff, conversion recommendation, and acceptance checklist remain visible.

## 2026-05-18 Demo Paid Pilot Customer Success Handoff

Scope:

- Dashboard AI Control now has a paid pilot customer success handoff package for owners, support cadence, metrics, and open risks.
- Operators can copy the handoff package after conversion so sales, customer success, support, and delivery know who owns long-term operation.
- Existing paid pilot conversion recommendation, acceptance checklist, risk escalation report, weekly review, kickoff recap, kickoff agenda, customer message, approval checklist, offer brief, pilot expansion recommendation, pilot success scorecard, pilot launch checklist, customer pilot readiness summary, escalation owner briefing, follow-up risk escalation, validation follow-up tracker, decision log, owner matrix, prep checklist, invite, agenda, approval cards, and recap buttons remain available.
- AI Control queue now points to customer success monthly review as the next post-conversion operating workflow.

Commands:

```bash
npm run typecheck --workspace @lingbase/dashboard
npm run build --workspace @lingbase/dashboard
npm run typecheck --workspace @lingbase/api
npm test -- --test-reporter=spec apps/api/src/automation-status.test.ts
Invoke-WebRequest -UseBasicParsing http://localhost:4300/v0/automation/status -TimeoutSec 5
git diff --check
```

Results:

- Dashboard typecheck passed.
- Dashboard build passed.
- API typecheck passed.
- Focused automation status test run passed.
- API status endpoint returned 200.
- Git diff whitespace check passed.
- Browser verification confirmed the paid pilot customer success handoff copy action renders and remains enabled.
- Browser verification confirmed four handoff items, conversion recommendation, acceptance checklist, and risk report remain visible.

## 2026-05-18 Demo Paid Pilot Conversion Recommendation

Scope:

- Dashboard AI Control now has a paid pilot conversion recommendation for expansion, renewal, private deployment, or risk recovery paths.
- Operators can copy the conversion recommendation after acceptance so founder, sales, customer success, and delivery can choose the next commercial motion.
- Existing paid pilot acceptance checklist, risk escalation report, weekly review, kickoff recap, kickoff agenda, customer message, approval checklist, offer brief, pilot expansion recommendation, pilot success scorecard, pilot launch checklist, customer pilot readiness summary, escalation owner briefing, follow-up risk escalation, validation follow-up tracker, decision log, owner matrix, prep checklist, invite, agenda, approval cards, and recap buttons remain available.
- AI Control queue now points to paid pilot customer success handoff as the next paid-pilot operating workflow.

Commands:

```bash
npm run typecheck --workspace @lingbase/dashboard
npm run build --workspace @lingbase/dashboard
npm run typecheck --workspace @lingbase/api
npm test -- --test-reporter=spec apps/api/src/automation-status.test.ts
Invoke-WebRequest -UseBasicParsing http://localhost:4300/v0/automation/status -TimeoutSec 5
git diff --check
```

Results:

- Dashboard typecheck passed.
- Dashboard build passed.
- API typecheck passed.
- Focused automation status test run passed.
- API status endpoint returned 200.
- Git diff whitespace check passed.
- Browser verification confirmed the paid pilot conversion recommendation copy action renders and remains enabled.
- Browser verification confirmed four conversion paths, acceptance checklist, risk report, and weekly review remain visible.

## 2026-05-18 Demo Paid Pilot Acceptance Checklist

Scope:

- Dashboard AI Control now has a paid pilot acceptance prep checklist for evidence, metric proof, owner sign-off, risks, and conversion next steps.
- Operators can copy the acceptance checklist before the customer acceptance meeting to align sales, customer success, delivery, and the customer project owner.
- Existing paid pilot risk escalation report, weekly review, kickoff recap, kickoff agenda, customer message, approval checklist, offer brief, pilot expansion recommendation, pilot success scorecard, pilot launch checklist, customer pilot readiness summary, escalation owner briefing, follow-up risk escalation, validation follow-up tracker, decision log, owner matrix, prep checklist, invite, agenda, approval cards, and recap buttons remain available.
- AI Control queue now points to paid pilot conversion recommendation as the next paid-pilot operating workflow.

Commands:

```bash
npm run typecheck --workspace @lingbase/dashboard
npm run build --workspace @lingbase/dashboard
npm run typecheck --workspace @lingbase/api
npm test -- --test-reporter=spec apps/api/src/automation-status.test.ts
Invoke-WebRequest -UseBasicParsing http://localhost:4300/v0/automation/status -TimeoutSec 5
git diff --check
```

Results:

- Dashboard typecheck passed.
- Dashboard build passed.
- API typecheck passed.
- Focused automation status test run passed.
- API status endpoint returned 200.
- Git diff whitespace check passed.
- Browser verification confirmed the paid pilot acceptance checklist copy action renders and remains enabled.
- Browser verification confirmed four checklist items, risk report, weekly review, and kickoff recap remain visible.

## 2026-05-18 Demo Paid Pilot Risk Escalation Report

Scope:

- Dashboard AI Control now has a paid pilot risk escalation weekly report for blocked items, impact, owner decisions, and recovery actions.
- Operators can copy the risk report during weekly paid pilot reviews so founder, customer owner, and delivery owner know what needs a decision.
- Existing paid pilot weekly review, kickoff recap, kickoff agenda, customer message, approval checklist, offer brief, pilot expansion recommendation, pilot success scorecard, pilot launch checklist, customer pilot readiness summary, escalation owner briefing, follow-up risk escalation, validation follow-up tracker, decision log, owner matrix, prep checklist, invite, agenda, approval cards, and recap buttons remain available.
- AI Control queue now points to paid pilot acceptance prep checklist as the next paid-pilot operating workflow.

Commands:

```bash
npm run typecheck --workspace @lingbase/dashboard
npm run build --workspace @lingbase/dashboard
npm run typecheck --workspace @lingbase/api
npm test -- --test-reporter=spec apps/api/src/automation-status.test.ts
Invoke-WebRequest -UseBasicParsing http://localhost:4300/v0/automation/status -TimeoutSec 5
git diff --check
```

Results:

- Dashboard typecheck passed.
- Dashboard build passed.
- API typecheck passed.
- Focused automation status test run passed.
- API status endpoint returned 200.
- Git diff whitespace check passed.
- Browser verification confirmed the paid pilot risk escalation report copy action renders and remains enabled.
- Browser verification confirmed four report items, weekly review, kickoff recap, and kickoff agenda remain visible.

## 2026-05-18 Demo Paid Pilot Weekly Review

Scope:

- Dashboard AI Control now has a paid pilot weekly review template for progress, blockers, metrics, owner actions, and customer confidence.
- Operators can copy the weekly review after each paid pilot checkpoint to align delivery, customer success, sales, and founder decisions.
- Existing paid pilot kickoff recap, kickoff agenda, customer message, approval checklist, offer brief, pilot expansion recommendation, pilot success scorecard, pilot launch checklist, customer pilot readiness summary, escalation owner briefing, follow-up risk escalation, validation follow-up tracker, decision log, owner matrix, prep checklist, invite, agenda, approval cards, and recap buttons remain available.
- AI Control queue now points to paid pilot risk escalation weekly report as the next paid-pilot operating workflow.

Commands:

```bash
npm run typecheck --workspace @lingbase/dashboard
npm run build --workspace @lingbase/dashboard
npm run typecheck --workspace @lingbase/api
npm test -- --test-reporter=spec apps/api/src/automation-status.test.ts
Invoke-WebRequest -UseBasicParsing http://localhost:4300/v0/automation/status -TimeoutSec 5
git diff --check
```

Results:

- Dashboard typecheck passed.
- Dashboard build passed.
- API typecheck passed.
- Focused automation status test run passed.
- API status endpoint returned 200.
- Git diff whitespace check passed.
- Browser verification confirmed the paid pilot weekly review copy action renders and remains enabled.
- Browser verification confirmed four review items, kickoff recap, kickoff agenda, and customer message remain visible.

## 2026-05-18 Demo Paid Pilot Kickoff Recap

Scope:

- Dashboard AI Control now has a paid pilot kickoff recap for locked scope, owners, timeline, metrics, risks, and next checkpoints.
- Operators can copy the kickoff recap after the customer kickoff meeting to align customer success, delivery, engineering, and the customer project owner.
- Existing paid pilot kickoff agenda, customer message, approval checklist, offer brief, pilot expansion recommendation, pilot success scorecard, pilot launch checklist, customer pilot readiness summary, escalation owner briefing, follow-up risk escalation, validation follow-up tracker, decision log, owner matrix, prep checklist, invite, agenda, approval cards, and recap buttons remain available.
- AI Control queue now points to paid pilot weekly review as the next paid-pilot operating workflow.

Commands:

```bash
npm run typecheck --workspace @lingbase/dashboard
npm run build --workspace @lingbase/dashboard
npm run typecheck --workspace @lingbase/api
npm test -- --test-reporter=spec apps/api/src/automation-status.test.ts
Invoke-WebRequest -UseBasicParsing http://localhost:4300/v0/automation/status -TimeoutSec 5
git diff --check
```

Results:

- Dashboard typecheck passed.
- Dashboard build passed.
- API typecheck passed.
- Focused automation status test run passed.
- API status endpoint returned 200.
- Git diff whitespace check passed.
- Browser verification confirmed the paid pilot kickoff recap copy action renders and remains enabled.
- Browser verification confirmed four recap items, kickoff agenda, customer message, and approval checklist remain visible.

## 2026-05-18 Demo Paid Pilot Kickoff Agenda

Scope:

- Dashboard AI Control now has a paid pilot kickoff agenda for attendees, scope lock, timeline, metrics, and checkpoints.
- Operators can copy the kickoff agenda once the customer accepts the paid pilot.
- Existing paid pilot customer message, approval checklist, offer brief, pilot expansion recommendation, pilot success scorecard, pilot launch checklist, customer pilot readiness summary, escalation owner briefing, follow-up risk escalation, validation follow-up tracker, decision log, owner matrix, prep checklist, invite, agenda, approval cards, and recap buttons remain available.
- AI Control queue now points to paid pilot kickoff recap as the next post-demo workflow.

Commands:

```bash
npm run typecheck --workspace @lingbase/dashboard
npm run build --workspace @lingbase/dashboard
npm run typecheck --workspace @lingbase/api
npm test -- --test-reporter=spec apps/api/src/automation-status.test.ts
Invoke-WebRequest -UseBasicParsing http://localhost:4300/v0/automation/status -TimeoutSec 5
git diff --check
```

Results:

- Dashboard typecheck passed.
- Dashboard build passed.
- API typecheck passed.
- Focused automation status test run passed.
- API status endpoint returned 200.
- Git diff whitespace check passed.
- Browser verification confirmed the paid pilot kickoff agenda copy action renders and remains enabled.
- Browser verification confirmed four agenda items, customer message, approval checklist, and offer brief remain visible.

## 2026-05-18 Demo Paid Pilot Customer Message

Scope:

- Dashboard AI Control now has a customer-facing paid pilot message for approved scope, terms, next steps, and decision request.
- Operators can copy the customer message after internal paid pilot approvals are complete.
- Existing paid pilot approval checklist, offer brief, pilot expansion recommendation, pilot success scorecard, pilot launch checklist, customer pilot readiness summary, escalation owner briefing, follow-up risk escalation, validation follow-up tracker, decision log, owner matrix, prep checklist, invite, agenda, approval cards, and recap buttons remain available.
- AI Control queue now points to paid pilot kickoff agenda as the next post-demo workflow.

Commands:

```bash
npm run typecheck --workspace @lingbase/dashboard
npm run build --workspace @lingbase/dashboard
npm run typecheck --workspace @lingbase/api
npm test -- --test-reporter=spec apps/api/src/automation-status.test.ts
Invoke-WebRequest -UseBasicParsing http://localhost:4300/v0/automation/status -TimeoutSec 5
git diff --check
```

Results:

- Dashboard typecheck passed.
- Dashboard build passed.
- API typecheck passed.
- Focused automation status test run passed.
- API status endpoint returned 200.
- Git diff whitespace check passed.
- Browser verification confirmed the paid pilot customer message copy action renders and remains enabled.
- Browser verification confirmed message preview, approval checklist, offer brief, and expansion recommendation remain visible.

## 2026-05-18 Demo Paid Pilot Approval Checklist

Scope:

- Dashboard AI Control now has a paid pilot approval checklist for scope, pricing, terms, and delivery promises.
- Operators can copy the approval checklist before sales sends paid pilot scope, pricing, terms, or delivery commitments.
- Existing paid pilot offer brief, pilot expansion recommendation, pilot success scorecard, pilot launch checklist, customer pilot readiness summary, escalation owner briefing, follow-up risk escalation, validation follow-up tracker, decision log, owner matrix, prep checklist, invite, agenda, approval cards, and recap buttons remain available.
- AI Control queue now points to paid pilot customer message as the next post-demo workflow.

Commands:

```bash
npm run typecheck --workspace @lingbase/dashboard
npm run build --workspace @lingbase/dashboard
npm run typecheck --workspace @lingbase/api
npm test -- --test-reporter=spec apps/api/src/automation-status.test.ts
Invoke-WebRequest -UseBasicParsing http://localhost:4300/v0/automation/status -TimeoutSec 5
git diff --check
```

Results:

- Dashboard typecheck passed.
- Dashboard build passed.
- API typecheck passed.
- Focused automation status test run passed.
- API status endpoint returned 200.
- Git diff whitespace check passed.
- Browser verification confirmed the paid pilot approval checklist copy action renders and remains enabled.
- Browser verification confirmed four approval items, offer brief, expansion recommendation, and scorecard remain visible.

## 2026-05-18 Demo Paid Pilot Offer Brief

Scope:

- Dashboard AI Control now has a paid pilot offer brief covering scope, price boundary, success terms, delivery owner, and approval gates.
- Operators can copy the paid pilot offer package before sales sends scope, pricing, terms, or delivery promises.
- Existing pilot expansion recommendation, pilot success scorecard, pilot launch checklist, customer pilot readiness summary, escalation owner briefing, follow-up risk escalation, validation follow-up tracker, decision log, owner matrix, prep checklist, invite, agenda, approval cards, and recap buttons remain available.
- AI Control queue now points to paid pilot approval checklist as the next post-demo workflow.

Commands:

```bash
npm run typecheck --workspace @lingbase/dashboard
npm run build --workspace @lingbase/dashboard
npm run typecheck --workspace @lingbase/api
npm test -- --test-reporter=spec apps/api/src/automation-status.test.ts
Invoke-WebRequest -UseBasicParsing http://localhost:4300/v0/automation/status -TimeoutSec 5
git diff --check
```

Results:

- Dashboard typecheck passed.
- Dashboard build passed.
- API typecheck passed.
- Focused automation status test run passed.
- API status endpoint returned 200.
- Git diff whitespace check passed.
- Browser verification confirmed the paid pilot offer brief copy action renders and remains enabled.
- Browser verification confirmed four offer sections, expansion recommendation, pilot success scorecard, and launch checklist remain visible.

## 2026-05-18 Demo Pilot Expansion Recommendation

Scope:

- Dashboard AI Control now has pilot expansion recommendations for usage expansion, paid pilot, private deployment planning, or continued observation.
- Operators can copy expansion paths, triggers, owners, and recommended actions after pilot review.
- Existing pilot success scorecard, pilot launch checklist, customer pilot readiness summary, escalation owner briefing, follow-up risk escalation, validation follow-up tracker, decision log, owner matrix, prep checklist, invite, agenda, approval cards, and recap buttons remain available.
- AI Control queue now points to paid pilot offer brief as the next post-demo workflow.

Commands:

```bash
npm run typecheck --workspace @lingbase/dashboard
npm run build --workspace @lingbase/dashboard
npm run typecheck --workspace @lingbase/api
npm test -- --test-reporter=spec apps/api/src/automation-status.test.ts
Invoke-WebRequest -UseBasicParsing http://localhost:4300/v0/automation/status -TimeoutSec 5
git diff --check
```

Results:

- Dashboard typecheck passed.
- Dashboard build passed.
- API typecheck passed.
- Focused automation status test run passed.
- API status endpoint returned 200.
- Git diff whitespace check passed.
- Browser verification confirmed the pilot expansion recommendation copy action renders and remains enabled.
- Browser verification confirmed four expansion paths, pilot success scorecard, launch checklist, and readiness summary remain visible.

## 2026-05-18 Demo Pilot Success Scorecard

Scope:

- Dashboard AI Control now has a pilot success scorecard for business, reliability, support, and customer confidence signals.
- Operators can copy scorecard targets, owners, and evidence requirements for pilot review.
- Existing pilot launch checklist, customer pilot readiness summary, escalation owner briefing, follow-up risk escalation, validation follow-up tracker, decision log, owner matrix, prep checklist, invite, agenda, approval cards, and recap buttons remain available.
- AI Control queue now points to pilot expansion recommendation as the next post-demo workflow.

Commands:

```bash
npm run typecheck --workspace @lingbase/dashboard
npm run build --workspace @lingbase/dashboard
npm run typecheck --workspace @lingbase/api
npm test -- --test-reporter=spec apps/api/src/automation-status.test.ts
Invoke-WebRequest -UseBasicParsing http://localhost:4300/v0/automation/status -TimeoutSec 5
git diff --check
```

Results:

- Dashboard typecheck passed.
- Dashboard build passed.
- API typecheck passed.
- Focused automation status test run passed.
- API status endpoint returned 200.
- Git diff whitespace check passed.
- Browser verification confirmed the pilot success scorecard copy action renders and remains enabled.
- Browser verification confirmed four scorecard signals, pilot launch checklist, readiness summary, and escalation owner briefing remain visible.

## 2026-05-18 Demo Pilot Launch Checklist

Scope:

- Dashboard AI Control now has a pilot launch checklist for scope, metrics, cadence, and rollback readiness.
- Operators can copy launch tasks covering pilot scope, success metrics, owner cadence, and rollback criteria.
- Existing customer pilot readiness summary, escalation owner briefing, follow-up risk escalation, validation follow-up tracker, decision log, owner matrix, prep checklist, invite, agenda, approval cards, and recap buttons remain available.
- AI Control queue now points to pilot success scorecard as the next post-demo workflow.

Commands:

```bash
npm run typecheck --workspace @lingbase/dashboard
npm run build --workspace @lingbase/dashboard
npm run typecheck --workspace @lingbase/api
npm test -- --test-reporter=spec apps/api/src/automation-status.test.ts
Invoke-WebRequest -UseBasicParsing http://localhost:4300/v0/automation/status -TimeoutSec 5
git diff --check
```

Results:

- Dashboard typecheck passed.
- Dashboard build passed.
- API typecheck passed.
- Focused automation status test run passed.
- API status endpoint returned 200.
- Git diff whitespace check passed.
- Browser verification confirmed the pilot launch checklist copy action renders and remains enabled.
- Browser verification confirmed four launch items, pilot readiness summary, escalation owner briefing, and risk escalation remain visible.

## 2026-05-18 Demo Customer Pilot Readiness Summary

Scope:

- Dashboard AI Control now has a customer pilot readiness summary for post-validation decisions.
- Operators can copy whether the customer should enter pilot, private deployment prep, another validation round, or pause.
- Existing escalation owner briefing, follow-up risk escalation, validation follow-up tracker, decision log, owner matrix, prep checklist, invite, agenda, approval cards, and recap buttons remain available.
- AI Control queue now points to pilot launch checklist as the next post-demo workflow.

Commands:

```bash
npm run typecheck --workspace @lingbase/dashboard
npm run build --workspace @lingbase/dashboard
npm run typecheck --workspace @lingbase/api
npm test -- --test-reporter=spec apps/api/src/automation-status.test.ts
Invoke-WebRequest -UseBasicParsing http://localhost:4300/v0/automation/status -TimeoutSec 5
git diff --check
```

Results:

- Dashboard typecheck passed.
- Dashboard build passed.
- API typecheck passed.
- Focused automation status test run passed.
- API status endpoint returned 200.
- Git diff whitespace check passed.
- Browser verification confirmed the customer pilot readiness summary copy action renders and remains enabled.
- Browser verification confirmed four readiness paths, escalation owner briefing, and risk escalation remain visible.

## 2026-05-18 Demo Escalation Owner Briefing

Scope:

- Dashboard AI Control now has escalation owner briefings for founder, customer IT, delivery, and sales owners.
- Operators can copy each owner's focus, confirmation items, and communication points.
- Existing follow-up risk escalation, validation follow-up tracker, decision log, owner matrix, prep checklist, invite, agenda, approval cards, and recap buttons remain available.
- AI Control queue now points to customer pilot readiness summary as the next post-demo workflow.

Commands:

```bash
npm run typecheck --workspace @lingbase/dashboard
npm run build --workspace @lingbase/dashboard
npm run typecheck --workspace @lingbase/api
npm test -- --test-reporter=spec apps/api/src/automation-status.test.ts
Invoke-WebRequest -UseBasicParsing http://localhost:4300/v0/automation/status -TimeoutSec 5
git diff --check
```

Results:

- Dashboard typecheck passed.
- Dashboard build passed.
- API typecheck passed.
- Focused automation status test run passed.
- API status endpoint returned 200.
- Git diff whitespace check passed.
- Browser verification confirmed the escalation owner briefing copy action renders and remains enabled.
- Browser verification confirmed four owner briefings, risk escalation, follow-up tracker, and decision log remain visible.

## 2026-05-18 Demo Follow-Up Risk Escalation

Scope:

- Dashboard AI Control now has follow-up risk escalation for overdue, blocked, or approval-gated validation tasks.
- Operators can copy escalation triggers, escalation owners, and recommended handling actions.
- Existing validation follow-up tracker, decision log, owner matrix, prep checklist, invite, agenda, approval cards, and recap buttons remain available.
- AI Control queue now points to an escalation owner briefing as the next post-demo workflow.

Commands:

```bash
npm run typecheck --workspace @lingbase/dashboard
npm run build --workspace @lingbase/dashboard
npm run typecheck --workspace @lingbase/api
npm test -- --test-reporter=spec apps/api/src/automation-status.test.ts
Invoke-WebRequest -UseBasicParsing http://localhost:4300/v0/automation/status -TimeoutSec 5
git diff --check
```

Results:

- Dashboard typecheck passed.
- Dashboard build passed.
- API typecheck passed.
- Focused automation status test run passed.
- API status endpoint returned 200.
- Git diff whitespace check passed.
- Browser verification confirmed the follow-up risk escalation copy action renders and remains enabled.
- Browser verification confirmed four escalation items, follow-up tracker, decision log, and owner matrix remain visible.

## 2026-05-18 Demo Validation Follow-Up Tracker

Scope:

- Dashboard AI Control now has a post-validation follow-up tracker for customer validation meetings.
- Operators can copy follow-up owners, due timing, and customer-facing next actions.
- Existing validation decision log, owner matrix, prep checklist, invite, agenda, approval cards, and recap buttons remain available.
- AI Control queue now points to follow-up risk escalation as the next post-demo workflow.

Commands:

```bash
npm run typecheck --workspace @lingbase/dashboard
npm run build --workspace @lingbase/dashboard
npm run typecheck --workspace @lingbase/api
npm test -- --test-reporter=spec apps/api/src/automation-status.test.ts
Invoke-WebRequest -UseBasicParsing http://localhost:4300/v0/automation/status -TimeoutSec 5
git diff --check
```

Results:

- Dashboard typecheck passed.
- Dashboard build passed.
- API typecheck passed.
- Focused automation status test run passed.
- API status endpoint returned 200.
- Git diff whitespace check passed.
- Browser verification confirmed the validation follow-up tracker copy action renders and remains enabled.
- Browser verification confirmed four follow-up items, decision log, owner matrix, and prep checklist remain visible.

## 2026-05-18 Demo Validation Decision Log

Scope:

- Dashboard AI Control now has a customer validation decision log for post-meeting handoff.
- Operators can copy approvals, missing inputs, approval boundaries, and post-meeting next actions.
- Existing validation owner matrix, prep checklist, invite, agenda, approval cards, and recap buttons remain available.
- AI Control queue now points to a validation follow-up tracker as the next post-demo workflow.

Commands:

```bash
npm run typecheck --workspace @lingbase/dashboard
npm run build --workspace @lingbase/dashboard
npm run typecheck --workspace @lingbase/api
npm test -- --test-reporter=spec apps/api/src/automation-status.test.ts
Invoke-WebRequest -UseBasicParsing http://localhost:4300/v0/automation/status -TimeoutSec 5
git diff --check
```

Results:

- Dashboard typecheck passed.
- Dashboard build passed.
- API typecheck passed.
- Focused automation status test run passed.
- API status endpoint returned 200.
- Git diff whitespace check passed.
- Browser verification confirmed the validation decision log copy action renders and remains enabled.
- Browser verification confirmed four decision items, owner matrix, prep checklist, and invite remain visible.

## 2026-05-18 Demo Validation Owner Matrix

Scope:

- Dashboard AI Control now has a validation owner matrix for the next customer validation meeting.
- Operators can copy owner routing for end-to-end validation paths, customer scenarios, environment permissions, and commitment boundaries.
- Existing next-meeting prep checklist, invite, agenda, approval cards, and recap buttons remain available.
- AI Control queue now points to a validation decision log as the next post-demo workflow.

Commands:

```bash
npm run typecheck --workspace @lingbase/dashboard
npm run build --workspace @lingbase/dashboard
npm run typecheck --workspace @lingbase/api
npm test -- --test-reporter=spec apps/api/src/automation-status.test.ts
Invoke-WebRequest -UseBasicParsing http://localhost:4300/v0/automation/status -TimeoutSec 5
git diff --check
```

Results:

- Dashboard typecheck passed.
- Dashboard build passed.
- API typecheck passed.
- Focused automation status test run passed.
- API status endpoint returned 200.
- Git diff whitespace check passed.
- Browser verification confirmed the validation owner matrix copy action renders and remains enabled.
- Browser verification confirmed four owner items, prep checklist, invite, and agenda remain visible.

## 2026-05-18 Demo Next Meeting Prep Checklist

Scope:

- Dashboard AI Control now has a next customer meeting prep checklist for the validation meeting.
- Operators can copy preparation items covering validation paths, customer scenarios, environment permissions, and meeting materials.
- Existing next-meeting invite, agenda, approval cards, and recap buttons remain available.
- AI Control queue now points to a validation owner matrix as the next post-demo workflow.

Commands:

```bash
npm run typecheck --workspace @lingbase/dashboard
npm run build --workspace @lingbase/dashboard
npm run typecheck --workspace @lingbase/api
npm test -- --test-reporter=spec apps/api/src/automation-status.test.ts
Invoke-WebRequest -UseBasicParsing http://localhost:4300/v0/automation/status -TimeoutSec 5
git diff --check
```

Results:

- Dashboard typecheck passed.
- Dashboard build passed.
- API typecheck passed.
- Focused automation status test run passed.
- API status endpoint returned 200.
- Git diff whitespace check passed.
- Browser verification confirmed the next meeting prep checklist copy action renders and remains enabled.
- Browser verification confirmed four prep items, invite, agenda, and approval cards remain visible.

## 2026-05-18 Demo Next Meeting Invite Draft

Scope:

- Dashboard AI Control now has a customer-facing invite draft for the next end-to-end validation meeting.
- Operators can copy an invite message covering meeting goals, suggested attendees, and pre-meeting confirmations.
- Existing next-meeting agenda, approval cards, recap buttons, and debrief actions remain available.
- AI Control queue now points to a next-meeting prep checklist as the next post-demo workflow.

Commands:

```bash
npm run typecheck --workspace @lingbase/dashboard
npm run build --workspace @lingbase/dashboard
npm run typecheck --workspace @lingbase/api
npm test -- --test-reporter=spec apps/api/src/automation-status.test.ts
Invoke-WebRequest -UseBasicParsing http://localhost:4300/v0/automation/status -TimeoutSec 5
git diff --check
```

Results:

- Dashboard typecheck passed.
- Dashboard build passed.
- API typecheck passed.
- Focused automation status test run passed.
- API status endpoint returned 200.
- Git diff whitespace check passed.
- Browser verification confirmed the next meeting invite copy action renders and remains enabled.
- Browser verification confirmed agenda items, approval cards, and recap buttons remain visible.

## 2026-05-18 Demo Next Meeting Agenda

Scope:

- Dashboard AI Control now has a next customer meeting agenda based on recap, approvals, and validation blockers.
- Operators can copy the agenda for customer follow-up.
- The agenda covers business scenario, approval boundary, environment/account readiness, and validation plan.
- AI Control queue now points to a next-meeting invite draft as the next post-demo workflow.

Commands:

```bash
npm run typecheck --workspace @lingbase/dashboard
npm run build --workspace @lingbase/dashboard
npm run typecheck --workspace @lingbase/api
npm test -- --test-reporter=spec apps/api/src/automation-status.test.ts
Invoke-WebRequest -UseBasicParsing http://localhost:4300/v0/automation/status -TimeoutSec 5
git diff --check
```

Results:

- Dashboard typecheck passed.
- Dashboard build passed.
- API typecheck passed.
- Focused automation status test run passed.
- API status endpoint returned 200.
- Git diff whitespace check passed.
- Browser verification confirmed the next meeting agenda copy action renders and remains enabled.
- Browser verification confirmed four agenda items, approval cards, and recap buttons remain visible.

## 2026-05-18 Demo Approval Handoff Export

Scope:

- Dashboard AI Control now has a standalone copy action for the demo approval handoff summary.
- Operators can copy founder, cloud/environment, and customer-side approval items for internal or customer-side review.
- Existing customer recap, recap checklist, approval cards, and debrief actions remain available.
- AI Control queue now points to a next-meeting agenda as the next post-demo workflow.

Commands:

```bash
npm run typecheck --workspace @lingbase/dashboard
npm run build --workspace @lingbase/dashboard
npm run typecheck --workspace @lingbase/api
npm test -- --test-reporter=spec apps/api/src/automation-status.test.ts
Invoke-WebRequest -UseBasicParsing http://localhost:4300/v0/automation/status -TimeoutSec 5
git diff --check
```

Results:

- Dashboard typecheck passed.
- Dashboard build passed.
- API typecheck passed.
- Focused automation status test run passed.
- API status endpoint returned 200.
- Git diff whitespace check passed.
- Browser verification confirmed the approval handoff copy action renders and remains enabled.
- Browser verification confirmed three approval cards, recap buttons, checklist items, and debrief buttons remain visible.

## 2026-05-18 Demo Approval Handoff Summary

Scope:

- Dashboard AI Control now shows a post-demo approval handoff summary.
- The summary separates founder approval, cloud/environment approval, and customer-side confirmation.
- Each approval card shows owner, decision scope, and what remains blocked until confirmation.
- AI Control queue now points to approval handoff export as the next post-demo workflow.

Commands:

```bash
npm run typecheck --workspace @lingbase/dashboard
npm run build --workspace @lingbase/dashboard
npm run typecheck --workspace @lingbase/api
npm test -- --test-reporter=spec apps/api/src/automation-status.test.ts
Invoke-WebRequest -UseBasicParsing http://localhost:4300/v0/automation/status -TimeoutSec 5
git diff --check
```

Results:

- Dashboard typecheck passed.
- Dashboard build passed.
- API typecheck passed.
- Focused automation status test run passed.
- API status endpoint returned 200.
- Git diff whitespace check passed.
- Browser verification confirmed three approval handoff cards render.
- Browser verification confirmed recap buttons and checklist items remain visible.

## 2026-05-18 Demo Recap Checklist Export

Scope:

- Dashboard AI Control now has a standalone copy action for the customer recap send-before-review checklist.
- Operators can copy the internal review checklist separately from the customer-facing recap.
- The existing customer recap copy action and checklist display remain available.
- AI Control queue now points to demo approval handoff summary as the next post-demo workflow.

Commands:

```bash
npm run typecheck --workspace @lingbase/dashboard
npm run build --workspace @lingbase/dashboard
npm run typecheck --workspace @lingbase/api
npm test -- --test-reporter=spec apps/api/src/automation-status.test.ts
Invoke-WebRequest -UseBasicParsing http://localhost:4300/v0/automation/status -TimeoutSec 5
git diff --check
```

Results:

- Dashboard typecheck passed.
- Dashboard build passed.
- API typecheck passed.
- Focused automation status test run passed.
- API status endpoint returned 200.
- Git diff whitespace check passed.
- Browser verification confirmed customer recap and checklist copy buttons render and remain enabled.
- Browser verification confirmed four checklist items and debrief buttons remain visible.

## 2026-05-18 Demo Recap Send Checklist

Scope:

- Dashboard AI Control now shows a customer recap send-before-review checklist.
- The checklist covers actual demo scope, production commitment limits, environment/account dependencies, and next-step ownership.
- The existing customer recap copy action remains available.
- AI Control queue now points to a recap checklist export as the next post-demo workflow.

Commands:

```bash
npm run typecheck --workspace @lingbase/dashboard
npm run build --workspace @lingbase/dashboard
npm run typecheck --workspace @lingbase/api
npm test -- --test-reporter=spec apps/api/src/automation-status.test.ts
Invoke-WebRequest -UseBasicParsing http://localhost:4300/v0/automation/status -TimeoutSec 5
git diff --check
```

Results:

- Dashboard typecheck passed.
- Dashboard build passed.
- API typecheck passed.
- Focused automation status test run passed.
- API status endpoint returned 200.
- Git diff whitespace check passed.
- Browser verification confirmed four recap send checklist items render.
- Browser verification confirmed the customer recap copy action remains enabled.
- Browser verification confirmed the debrief copy actions remain visible.

## 2026-05-18 Demo Customer Recap Draft

Scope:

- Dashboard AI Control now has a customer-facing post-demo recap draft.
- Operators can copy a follow-up note covering demo scope, current boundary, next actions, and production commitment limits.
- Existing debrief template, full package, route export, and owner routing remain available.
- AI Control queue now points to a recap send checklist as the next post-demo workflow.

Commands:

```bash
npm run typecheck --workspace @lingbase/dashboard
npm run build --workspace @lingbase/dashboard
npm run typecheck --workspace @lingbase/api
npm test -- --test-reporter=spec apps/api/src/automation-status.test.ts
Invoke-WebRequest -UseBasicParsing http://localhost:4300/v0/automation/status -TimeoutSec 5
git diff --check
```

Results:

- Dashboard typecheck passed.
- Dashboard build passed.
- API typecheck passed.
- Focused automation status test run passed.
- API status endpoint returned 200.
- Git diff whitespace check passed.
- Browser verification confirmed the customer recap card renders.
- Browser verification confirmed the customer recap copy action remains enabled.
- Browser verification confirmed debrief buttons and owner routes remain visible.

## 2026-05-18 Demo Debrief Route Export

Scope:

- Dashboard AI Control now has a standalone copy action for the post-demo owner routing note.
- Operators can copy only the role distribution without copying the full debrief package.
- The existing debrief template and full debrief package copy actions remain available.
- AI Control queue now points to a customer-facing recap draft as the next post-demo workflow.

Commands:

```bash
npm run typecheck --workspace @lingbase/dashboard
npm run build --workspace @lingbase/dashboard
npm run typecheck --workspace @lingbase/api
npm test -- --test-reporter=spec apps/api/src/automation-status.test.ts
Invoke-WebRequest -UseBasicParsing http://localhost:4300/v0/automation/status -TimeoutSec 5
git diff --check
```

Results:

- Dashboard typecheck passed.
- Dashboard build passed.
- API typecheck passed.
- Focused automation status test run passed.
- API status endpoint returned 200.
- Git diff whitespace check passed.
- Browser verification confirmed the route export button renders and remains enabled.
- Browser verification confirmed three owner routing cards remain visible.

## 2026-05-17 Demo Debrief Owner Routing

Scope:

- Dashboard AI Control now shows owner routing for the post-demo export package.
- The routing cards explain who owns customer talking points, follow-up actions, and the debrief template.
- Each route shows recipients and the immediate handoff action.
- AI Control queue now points to a standalone route export as the next post-demo handoff workflow.

Commands:

```bash
npm run typecheck --workspace @lingbase/dashboard
npm run build --workspace @lingbase/dashboard
npm run typecheck --workspace @lingbase/api
npm test -- --test-reporter=spec apps/api/src/automation-status.test.ts
Invoke-WebRequest -UseBasicParsing http://localhost:4300/v0/automation/status -TimeoutSec 5
git diff --check
```

Results:

- Dashboard typecheck passed.
- Dashboard build passed.
- API typecheck passed.
- Focused automation status test run passed.
- API status endpoint returned 200.
- Git diff whitespace check passed.
- Browser verification confirmed three owner routing cards render.
- Browser verification confirmed both debrief template and debrief package copy actions remain enabled.

## 2026-05-17 Demo Debrief Package Summary

Scope:

- Dashboard AI Control now summarizes what the post-demo export package contains before copying.
- The summary shows included content, recommended recipients, and when operators should use the package.
- The summary stacks to one column on narrow screens.
- AI Control queue now points to demo debrief owner routing as the next post-demo handoff workflow.

Commands:

```bash
npm run typecheck --workspace @lingbase/dashboard
npm run build --workspace @lingbase/dashboard
npm run typecheck --workspace @lingbase/api
npm test -- --test-reporter=spec apps/api/src/automation-status.test.ts
Invoke-WebRequest -UseBasicParsing http://localhost:4300/v0/automation/status -TimeoutSec 5
git diff --check
```

Results:

- Dashboard typecheck passed.
- Dashboard build passed.
- API typecheck passed.
- Focused automation status test run passed.
- API status endpoint returned 200.
- Git diff whitespace check passed.
- Browser verification confirmed three debrief package summary items render.
- Browser verification confirmed both debrief template and debrief package copy actions remain enabled.

## 2026-05-17 Demo Debrief Export Package

Scope:

- Dashboard AI Control now has a copy action for a full post-demo export package.
- The package combines customer talking points, follow-up actions, and the debrief template.
- The existing individual copy actions remain available.
- AI Control queue now points to demo debrief package summary as the next post-demo handoff workflow.

Commands:

```bash
npm run typecheck --workspace @lingbase/dashboard
npm run build --workspace @lingbase/dashboard
npm run typecheck --workspace @lingbase/api
npm test -- --test-reporter=spec apps/api/src/automation-status.test.ts
Invoke-WebRequest -UseBasicParsing http://localhost:4300/v0/automation/status -TimeoutSec 5
git diff --check
```

Results:

- Dashboard typecheck passed.
- Dashboard build passed.
- API typecheck passed.
- Focused automation status test run passed.
- API status endpoint returned 200.
- Git diff whitespace check passed.
- Browser verification confirmed both debrief template and debrief package copy actions render.

## 2026-05-17 Demo Debrief Template

Scope:

- Demo readiness now exposes a post-demo debrief template.
- Dashboard AI Control shows debrief sections for customer context, demo conclusion, customer feedback, commitment boundary, and follow-up actions.
- Operators can copy the debrief template after demos.
- AI Control queue now points to demo debrief export package as the next post-demo handoff workflow.

Commands:

```bash
npm run typecheck --workspaces --if-present
npm test -- --test-reporter=spec apps/api/src/automation-status.test.ts packages/sdk-js/src/index.test.ts
npm run build --workspace @lingbase/dashboard
git diff --check
Invoke-WebRequest -UseBasicParsing http://localhost:4300/v0/automation/status -TimeoutSec 5
```

Results:

- Workspace typecheck passed.
- Focused API and SDK tests passed.
- Dashboard build passed.
- Git diff whitespace check passed.
- API status returned 200.
- Browser verification confirmed debrief template sections and copy action render.

## 2026-05-17 Demo Follow-up Actions

Scope:

- Demo readiness now exposes post-demo follow-up actions.
- Dashboard AI Control shows follow-up owner, timing, action, and customer note for each item.
- Operators can copy the full post-demo action list after a downgraded or warning demo.
- AI Control queue now points to demo debrief template as the next post-demo workflow.

Commands:

```bash
npm run typecheck --workspaces --if-present
npm test -- --test-reporter=spec apps/api/src/automation-status.test.ts packages/sdk-js/src/index.test.ts
npm run build --workspace @lingbase/dashboard
git diff --check
Invoke-WebRequest -UseBasicParsing http://localhost:4300/v0/automation/status -TimeoutSec 5
```

Results:

- Workspace typecheck passed.
- Focused API and SDK tests passed.
- Dashboard build passed.
- Git diff whitespace check passed.
- API status returned 200.
- Browser verification confirmed follow-up action card and copy action render.

## 2026-05-17 Demo Downgrade Talking Points

Scope:

- Demo risk explanation now includes customer-facing talking points.
- Dashboard AI Control shows the talking points inside the risk explanation card.
- Operators can copy the customer-facing downgrade language without writing it from scratch.
- AI Control queue now points to demo follow-up action list as the next post-demo handoff workflow.

Commands:

```bash
npm run typecheck --workspaces --if-present
npm test -- --test-reporter=spec apps/api/src/automation-status.test.ts packages/sdk-js/src/index.test.ts
npm run build --workspace @lingbase/dashboard
git diff --check
Invoke-WebRequest -UseBasicParsing http://localhost:4300/v0/automation/status -TimeoutSec 5
```

Results:

- Workspace typecheck passed.
- Focused API and SDK tests passed.
- Dashboard build passed.
- Git diff whitespace check passed.
- API status returned 200.
- Browser verification confirmed customer-facing talking points and copy action render.

## 2026-05-17 Demo Prep Risk Explanation

Scope:

- Automation demo readiness now exposes a plain-language risk explanation.
- Dashboard AI Control explains why a demo is risky, how customers may be affected, what downgrade path to use, and where founder approval is required.
- Demo handoff and executive summary copy include the risk explanation and downgrade guidance.
- AI Control queue now points to demo downgrade talking points as the next customer-facing handoff workflow.

Commands:

```bash
npm run typecheck --workspaces --if-present
npm test -- --test-reporter=spec apps/api/src/automation-status.test.ts packages/sdk-js/src/index.test.ts
npm run build --workspace @lingbase/dashboard
git diff --check
Invoke-WebRequest -UseBasicParsing http://localhost:4300/v0/automation/status -TimeoutSec 5
```

Results:

- Workspace typecheck passed.
- Focused API and SDK tests passed.
- Dashboard build passed.
- Git diff whitespace check passed.
- API status returned 200.
- Browser verification confirmed high-risk explanation, downgrade path, and approval boundary render.

## 2026-05-17 Demo Prep Executive Summary

Scope:

- Automation demo readiness now exposes a non-technical executive summary.
- Dashboard AI Control shows headline, status counts, next owner, and top risk above the detailed checklist.
- Operators can copy the executive summary for founders, operations, or future AI staff.
- AI Control queue now points to demo prep risk explanation as the next non-technical handoff workflow.

Commands:

```bash
npm run typecheck --workspaces --if-present
npm test -- --test-reporter=spec apps/api/src/automation-status.test.ts packages/sdk-js/src/index.test.ts
npm run build --workspace @lingbase/dashboard
git diff --check
Invoke-WebRequest -UseBasicParsing http://localhost:4300/v0/automation/status -TimeoutSec 5
```

Results:

- Workspace typecheck passed.
- Focused API and SDK tests passed.
- Dashboard build passed.
- Git diff whitespace check passed.
- API status returned 200.
- Browser verification confirmed the executive summary card and copy action render.

## 2026-05-17 Grouped Demo Prep Export

Scope:

- Dashboard AI Control demo prep checklist now has a grouped export action.
- Operators can copy currently filtered checklist items grouped by responsible AI staff role.
- Grouped export respects the active state and owner filters.
- AI Control queue now points to demo prep executive summary as the next non-technical handoff workflow.

Commands:

```bash
npm run typecheck --workspace @lingbase/dashboard
npm run typecheck --workspace @lingbase/api
npm test -- --test-reporter=spec apps/api/src/automation-status.test.ts
npm run build --workspace @lingbase/dashboard
git diff --check
Invoke-WebRequest -UseBasicParsing http://localhost:4300/v0/automation/status -TimeoutSec 5
```

Results:

- Dashboard typecheck passed.
- API typecheck passed.
- Focused automation status test run passed across workspaces.
- Dashboard build passed.
- Git diff whitespace check passed.
- API status returned 200.
- Browser verification confirmed the grouped export action renders and remains enabled under Product Operator filtering.

## 2026-05-17 Plain-language Backup Handover

Scope:

- Added a plain-language Chinese handover guide for founders, operators, AI staff, contractors, and new accounts.
- Added a source and handover backup guide that explains what to back up, what to exclude, and how to restore on a new machine.
- Linked the new handover guides from README and the main handover memo.
- Created a local non-secret source backup archive at `D:\代码\LingBase-backups\lingbase-source-2026-05-17-1153.zip`.

Commands:

```bash
git status --short
```

```powershell
Compress-Archive -Path (Join-Path $tempRoot "*") -DestinationPath $zipPath -Force
```

```powershell
Add-Type -AssemblyName System.IO.Compression.FileSystem
```

Results:

- Working tree was clean before starting.
- Source backup archive was created under `D:\代码\LingBase-backups`.
- Backup archive inspection found no `.env`, `deployment.env`, `.git`, `node_modules`, or `.codex-logs` entries.
- Handover docs avoid service-provider technical fields and describe project handling in plain Chinese.

## 2026-05-17 Demo Prep Owner Filters

Scope:

- Dashboard AI Control demo prep checklist now has owner filters for responsible AI staff roles.
- State and owner filters combine, and filter counts update against the active counterpart filter.
- Filtered checklist export now includes both state and owner filter labels.
- AI Control queue now points to owner grouped export as the next parallel handoff workflow.

Commands:

```bash
npm run typecheck --workspace @lingbase/dashboard
npm run typecheck --workspace @lingbase/api
npm test -- --test-reporter=spec apps/api/src/automation-status.test.ts
npm run build --workspace @lingbase/dashboard
git diff --check
Invoke-WebRequest -UseBasicParsing http://localhost:4300/v0/automation/status -TimeoutSec 5
```

Results:

- Dashboard typecheck passed.
- API typecheck passed.
- Focused automation status test run passed across workspaces.
- Dashboard build passed.
- Git diff whitespace check passed.
- API status returned 200.
- Browser verification confirmed Product Operator filtering keeps only the matching demo prep item and leaves copy enabled.

## 2026-05-17 Demo Prep Owner Hints

Scope:

- Demo prep checklist items now include responsible AI staff role and owner focus.
- Dashboard AI Control shows owner hints on each checklist card.
- Filtered checklist export and demo handoff copy now include owner responsibility information.
- AI Control queue now points to demo prep owner filters as the next handoff workflow.

Commands:

```bash
npm run typecheck --workspaces --if-present
npm test -- --test-reporter=spec apps/api/src/automation-status.test.ts packages/sdk-js/src/index.test.ts
npm run build --workspace @lingbase/dashboard
git diff --check
Invoke-WebRequest -UseBasicParsing http://localhost:4300/v0/automation/status -TimeoutSec 5
```

Results:

- Workspace typecheck passed.
- Focused API and SDK tests passed.
- Dashboard build passed.
- Git diff whitespace check passed.
- API status returned 200.
- Browser verification confirmed Engineering Lead, Product Operator, and Reliability Operator owner hints render in the demo prep checklist.

## 2026-05-17 Filtered Demo Prep Export

Scope:

- Dashboard AI Control demo prep checklist export now follows the current checklist state filter.
- Operators can copy only pending, recheck, ready, or all checklist items for focused handoff.
- AI Control queue now points to demo prep owner hints as the next handoff workflow.

Commands:

```bash
npm run typecheck --workspace @lingbase/dashboard
npm run typecheck --workspace @lingbase/api
npm test -- --test-reporter=spec apps/api/src/automation-status.test.ts
npm run build --workspace @lingbase/dashboard
git diff --check
Invoke-WebRequest -UseBasicParsing http://localhost:4300/v0/automation/status -TimeoutSec 5
```

Results:

- Dashboard typecheck passed.
- API typecheck passed.
- Focused automation status test run passed across workspaces.
- Dashboard build passed.
- Git diff whitespace check passed.
- API status returned 200.
- Browser verification confirmed the current filtered checklist export action renders and stays enabled for the recheck filter.

## 2026-05-17 Demo Prep State Filters

Scope:

- Dashboard AI Control demo prep checklist now has local filters for all, pending, recheck, and ready items.
- The filter is independent from the readiness filter above it.
- AI Control queue now points to filtered demo prep export as the next handoff workflow.

Commands:

```bash
npm run typecheck --workspace @lingbase/dashboard
npm run build --workspace @lingbase/dashboard
git diff --check
Invoke-WebRequest -UseBasicParsing http://localhost:4300/v0/automation/status -TimeoutSec 5
```

Results:

- Dashboard typecheck passed.
- Dashboard build passed.
- Git diff whitespace check passed.
- API status returned 200.
- Browser verification confirmed all, pending, recheck, and ready checklist counts plus recheck filtering.

## 2026-05-17 Demo Prep Completion States

Scope:

- Demo prep checklist items now include pending, recheck, or ready state.
- Dashboard AI Control shows the checklist state and state detail for each item.
- Copied checklist handoff now includes the state detail.
- AI Control queue now points to demo prep state filters as the next operator workflow.

Commands:

```bash
npm run typecheck --workspace @lingbase/api
npm run typecheck --workspace @lingbase/dashboard
npm test -- --test-reporter=spec apps/api/src/automation-status.test.ts packages/sdk-js/src/index.test.ts
npm run build --workspace @lingbase/dashboard
git diff --check
Invoke-WebRequest -UseBasicParsing http://localhost:4300/v0/automation/status -TimeoutSec 5
```

Results:

- API typecheck passed.
- Dashboard typecheck passed.
- Focused API and SDK tests passed.
- Dashboard build passed.
- Git diff whitespace check passed.
- API status returned 200.
- Browser verification confirmed pending and recheck states render in AI Control.

## 2026-05-17 Demo Prep Checklist

Scope:

- Demo readiness now exposes a prioritized pre-demo checklist.
- Dashboard AI Control shows required and recheck items in recovery priority order.
- Operators can copy the full demo prep checklist for handoff.
- AI Control queue now points to checklist completion states as the next operator workflow.

Commands:

```bash
npm run typecheck --workspace @lingbase/api
npm run typecheck --workspace @lingbase/dashboard
npm test -- --test-reporter=spec apps/api/src/automation-status.test.ts packages/sdk-js/src/index.test.ts
npm run build --workspace @lingbase/dashboard
git diff --check
Invoke-WebRequest -UseBasicParsing http://localhost:4300/v0/automation/status -TimeoutSec 5
```

Results:

- API typecheck passed.
- Dashboard typecheck passed.
- Focused API and SDK tests passed.
- Dashboard build passed.
- Git diff whitespace check passed.
- API status returned 200.
- Browser verification confirmed the prioritized checklist and copy action render in AI Control.

## 2026-05-17 Demo Readiness Recovery Priority

Scope:

- Demo readiness recovery actions now include high, medium, or low priority metadata.
- Dashboard AI Control sorts readiness checks by recovery priority.
- Recovery cards show the priority badge and the reason operators should handle it in that order.
- AI Control queue now points to a demo prep checklist as the next operator workflow.

Commands:

```bash
npm run typecheck --workspace @lingbase/api
npm run typecheck --workspace @lingbase/dashboard
npm test -- --test-reporter=spec apps/api/src/automation-status.test.ts packages/sdk-js/src/index.test.ts
npm run build --workspace @lingbase/dashboard
git diff --check
Invoke-WebRequest -UseBasicParsing http://localhost:4300/v0/automation/status -TimeoutSec 5
```

Results:

- API typecheck passed.
- Dashboard typecheck passed.
- Focused API and SDK tests passed.
- Dashboard build passed.
- Git diff whitespace check passed.
- API status returned 200.
- Browser verification confirmed high, medium, and low recovery priority order in AI Control.

## 2026-05-17 Localized Demo Readiness Recovery Copy

Scope:

- Demo readiness titles and summaries are now Chinese operator-facing copy.
- Recovery action labels are localized for runtime smoke, template smoke, and infrastructure blockers.
- Dashboard handoff copy now uses Chinese labels for status, checks, blockers, warnings, and next action.
- AI Control queue now points to recovery priority as the next demo-prep workflow.

Commands:

```bash
npm run typecheck --workspace @lingbase/api
npm run typecheck --workspace @lingbase/dashboard
npm test -- --test-reporter=spec apps/api/src/automation-status.test.ts packages/sdk-js/src/index.test.ts
npm run build --workspace @lingbase/dashboard
git diff --check
Invoke-WebRequest -UseBasicParsing http://localhost:4300/v0/automation/status -TimeoutSec 5
```

Results:

- API typecheck passed.
- Dashboard typecheck passed.
- Focused API and SDK tests passed after updating the localized title assertion.
- Dashboard build passed.
- Git diff whitespace check passed.
- API status returned 200.
- Browser verification confirmed localized recovery labels render in AI Control.

## 2026-05-17 Demo Readiness Recovery Actions

Scope:

- Automation demo readiness checks now include recovery actions with copyable commands or runbook hints.
- Dashboard AI Control shows recovery actions inside each readiness check card.
- The blocked readiness filter keeps the Infrastructure blockers recovery action visible.
- AI Control queue now points to China-market recovery copy localization as the next usability improvement.

Commands:

```bash
npm run typecheck --workspace @lingbase/api
npm run typecheck --workspace @lingbase/dashboard
npm test -- --test-reporter=spec apps/api/src/automation-status.test.ts packages/sdk-js/src/index.test.ts
npm run build --workspace @lingbase/dashboard
git diff --check
Invoke-WebRequest -UseBasicParsing http://localhost:4300/v0/automation/status -TimeoutSec 5
```

Results:

- API typecheck passed.
- Dashboard typecheck passed.
- Focused API and SDK tests passed.
- Dashboard build passed.
- Git diff whitespace check passed.
- API status returned 200.
- Browser verification confirmed the blocked readiness recovery action and runbook path render.

## 2026-05-17 Demo Readiness Focus Filters

Scope:

- Dashboard AI Control demo readiness card now has local filters for all, blocked, warning, and ready checks.
- The filters update readiness checks, notes, and history rows together.
- AI Control queue now points to demo readiness recovery actions as the next operator workflow.

Commands:

```bash
npm run typecheck --workspace @lingbase/dashboard
npm run build --workspace @lingbase/dashboard
git diff --check
```

Results:

- Dashboard typecheck passed.
- Dashboard build passed.
- Git diff whitespace check passed.
- Browser verification confirmed all, blocked, warning, and ready counts plus blocked filtering.

## 2026-05-17 Demo Readiness History

Scope:

- Automation status now includes recent demo readiness history.
- Dashboard AI Control shows recent readiness snapshots inside the demo readiness card.
- The history derives from current service posture and recent smoke check records.
- AI Control queue now points to demo readiness focus filters as the next usability improvement.

Commands:

```bash
npm run typecheck --workspace @lingbase/api
npm run typecheck --workspace @lingbase/dashboard
npm test -- --test-reporter=spec apps/api/src/automation-status.test.ts packages/sdk-js/src/index.test.ts
npm run build --workspace @lingbase/dashboard
git diff --check
Invoke-WebRequest -UseBasicParsing http://localhost:4300/v0/automation/status -TimeoutSec 5
```

Results:

- API typecheck passed.
- Dashboard typecheck passed.
- Focused API and SDK tests passed.
- Dashboard build passed.
- Git diff whitespace check passed.
- API status returned 200.
- Browser verification confirmed five readiness history rows render in AI Control.

## 2026-05-17 Demo Readiness Handoff Export

Scope:

- Dashboard AI Control demo readiness card now has a one-click handoff export action.
- The copied summary includes readiness status, checks, blockers, warnings, and the next recommended action.
- AI Control queue now points to demo readiness history as the next operator workflow.

Commands:

```bash
npm run typecheck --workspace @lingbase/dashboard
npm run build --workspace @lingbase/dashboard
git diff --check
```

Results:

- Dashboard typecheck passed.
- Dashboard build passed.
- Git diff whitespace check passed.
- Browser verification confirmed the demo readiness handoff button renders in AI Control.

## 2026-05-17 Demo Readiness Snapshot

Scope:

- Automation status now returns a structured demo readiness snapshot.
- Dashboard AI Control shows whether the local demo is ready, warning, or blocked.
- The snapshot summarizes runtime smoke, template preview smoke, service warnings, blockers, and next actions.
- AI Control queue now points to demo readiness handoff export as the next operator workflow.

Commands:

```bash
npm run typecheck --workspace @lingbase/api
npm run typecheck --workspace @lingbase/dashboard
npm test -- --test-reporter=spec apps/api/src/automation-status.test.ts packages/sdk-js/src/index.test.ts
npm run build --workspace @lingbase/dashboard
git diff --check
Invoke-WebRequest -UseBasicParsing http://localhost:4300/v0/automation/status -TimeoutSec 5
```

Results:

- API typecheck passed.
- Dashboard typecheck passed.
- Focused API and SDK tests passed.
- Dashboard build passed.
- Git diff whitespace check passed.
- API status returned 200.
- Browser verification confirmed the demo readiness card renders in AI Control with current blocked state and Docker next action.

## 2026-05-17 Smoke Check Remediation Guidance

Scope:

- Automation smoke checks now include structured remediation guidance with next steps and escalation notes.
- Dashboard AI Control shows recovery guidance when a smoke check is not passed.
- Handoff summaries now include remediation steps.
- Runtime and template preview smoke runbooks document the same recovery paths.
- AI Control queue now points to a demo readiness snapshot as the next operator-facing improvement.

Commands:

```bash
npm run typecheck --workspace @lingbase/api
npm run typecheck --workspace @lingbase/dashboard
npm test -- --test-reporter=spec apps/api/src/automation-status.test.ts packages/sdk-js/src/index.test.ts
npm run build --workspace @lingbase/dashboard
git diff --check
```

Results:

- API typecheck passed.
- Dashboard typecheck passed.
- Focused API and SDK tests passed.
- Dashboard build passed.
- Git diff whitespace check passed.
- Browser verification confirmed skipped smoke remediation guidance renders in AI Control.

## 2026-05-17 Smoke Check Runbook Actions

Scope:

- AI Control smoke cards now show runbook paths next to each result.
- Operators can copy the runbook path or a compact handoff summary for the selected smoke check.
- The actions reuse the existing Dashboard copy flow.
- AI Control queue now points to smoke check remediation guidance as the next recovery improvement.

Commands:

```bash
npm run typecheck --workspace @lingbase/dashboard
npm run build --workspace @lingbase/dashboard
git diff --check
```

Results:

- Dashboard typecheck passed.
- Dashboard build passed.
- Git diff whitespace check passed.
- Browser verification confirmed runbook and handoff action buttons render for both smoke checks.

## 2026-05-17 Dashboard Smoke Check Filters

Scope:

- AI Control smoke checks now have local filters for all, passed, skipped, failed, and blocked states.
- Filter buttons show matching counts.
- Empty filtered states show a clear message instead of an empty panel.
- AI Control queue now points to runbook links near smoke check filters as the next handoff improvement.

Commands:

```bash
npm run typecheck --workspace @lingbase/dashboard
npm run build --workspace @lingbase/dashboard
git diff --check
```

Results:

- Dashboard typecheck passed.
- Dashboard build passed.
- Git diff whitespace check passed.
- Browser verification confirmed all, passed, skipped, and empty failed filter states.

## 2026-05-17 Smoke Check Result History

Scope:

- Smoke result recording now keeps up to five recent history entries per smoke check.
- Automation status exposes both `lastResult` and `history` for each smoke check.
- Dashboard AI Control shows recent smoke records below each latest result.
- Runtime and template smoke runbooks now explain history retention.
- AI Control queue now points to Dashboard smoke check filters as the next usability improvement.

Commands:

```bash
node --check scripts/smoke-result-utils.mjs
node --check scripts/runtime-status-smoke.mjs
node --check scripts/template-row-preview-smoke.mjs
npm run test:runtime-status
npm run test:template-preview
npm run typecheck
npm test -- --test-reporter=spec apps/api/src/automation-status.test.ts packages/sdk-js/src/index.test.ts
npm run build
git diff --check
Invoke-WebRequest -UseBasicParsing http://localhost:4300/v0/automation/status -TimeoutSec 5
```

Results:

- Smoke scripts passed syntax checks.
- Runtime smoke recorded two recent passed entries.
- Template preview smoke recorded two recent skipped entries because Postgres is unavailable.
- Workspace typecheck passed.
- Focused API and SDK tests passed.
- Workspace build passed.
- Git diff whitespace check passed.
- API status returned history counts for both smoke checks.
- Browser verification confirmed AI Control shows two smoke cards and four history rows.

## 2026-05-17 Runtime Status Smoke Check

Scope:

- Added `npm run test:runtime-status` as a fast pre-demo control-plane smoke check.
- Added `scripts/runtime-status-smoke.mjs` and shared smoke result merge utility.
- AI Control now lists runtime status smoke alongside template preview smoke.
- Smoke results now preserve multiple check outcomes in `docs/operations/smoke-check-results.json`.
- AI Control queue now points to smoke check result history as the next reliability improvement.

Commands:

```bash
node --check scripts/runtime-status-smoke.mjs
node --check scripts/template-row-preview-smoke.mjs
node --check scripts/smoke-result-utils.mjs
npm run test:runtime-status
npm run test:template-preview
npm run typecheck
npm test -- --test-reporter=spec apps/api/src/automation-status.test.ts packages/sdk-js/src/index.test.ts
npm run build
git diff --check
Invoke-WebRequest -UseBasicParsing http://localhost:4300/v0/automation/status -TimeoutSec 5
Invoke-WebRequest -UseBasicParsing http://localhost:4301/ -TimeoutSec 5
```

Results:

- Runtime smoke passed with 3 local warnings.
- Template preview smoke skipped cleanly because Postgres is unavailable.
- Workspace typecheck passed.
- Focused API and SDK tests passed.
- Workspace build passed.
- Git diff whitespace check passed.
- API status returned runtime `passed` and template preview `skipped` smoke results.
- Browser verification confirmed both smoke cards are visible in AI Control.

## 2026-05-17 Smoke Check Result Recording

Scope:

- Template row preview smoke now records the latest non-secret result in `docs/operations/smoke-check-results.json`.
- Automation status reads the recorded result and exposes it through `smokeChecks`.
- Dashboard AI Control shows the latest smoke status, timestamp, summary, and detail.

Commands:

```bash
node --check scripts/template-row-preview-smoke.mjs
npm run test:template-preview
npm run typecheck
npm test -- --test-reporter=spec apps/api/src/automation-status.test.ts packages/sdk-js/src/index.test.ts
npm run build
git diff --check
Invoke-WebRequest -UseBasicParsing http://localhost:4300/v0/automation/status -TimeoutSec 5
Invoke-WebRequest -UseBasicParsing http://localhost:4301/ -TimeoutSec 5
```

Results:

- Script syntax check passed.
- Template preview smoke recorded a skipped result because the API is running but Postgres is unavailable.
- Workspace typecheck passed.
- Focused API and SDK tests passed.
- Workspace build passed.
- Git diff whitespace check passed.
- API status readback showed `skipped / Postgres is unavailable`.
- Browser verification confirmed AI Control shows the recorded smoke result.

## 2026-05-17 AI Control Smoke Checks

Scope:

- Added `smokeChecks` to the automation status contract.
- Dashboard AI Control now shows the template preview smoke command, pass criteria, manual steps, and runbook path.
- SDK and API tests now cover the new smoke check payload.

Commands:

```bash
npm run typecheck
npm test -- --test-reporter=spec apps/api/src/automation-status.test.ts packages/sdk-js/src/index.test.ts
npm run build
npm run test:template-preview
git diff --check
Invoke-WebRequest -UseBasicParsing http://localhost:4300/health -TimeoutSec 5
Invoke-WebRequest -UseBasicParsing http://localhost:4301/ -TimeoutSec 5
```

Results:

- Workspace typecheck passed.
- Focused API and SDK tests passed.
- Workspace build passed.
- Template preview smoke skipped cleanly when the API was not running, as designed.
- Local API and Dashboard were started and returned HTTP 200.
- Browser verification confirmed AI Control shows the smoke command, pass criteria, manual path, and runbook path.

## 2026-05-16 Template Row Preview Smoke Path

Scope:

- Added `npm run test:template-preview` for a repeatable template table and preview-row smoke path.
- Added an operator runbook for manual Dashboard verification.
- Linked the smoke path from the template walkthrough and builder demo script.

Commands:

```bash
node --check scripts/template-row-preview-smoke.mjs
npm run test:template-preview
npm run typecheck
git diff --check
```

Results:

- Script syntax check passed.
- Template preview smoke skipped cleanly because the API is running but Postgres is unavailable.
- Workspace typecheck passed.
- Git diff whitespace check passed.

## 2026-05-16 Generic Table Row Preview

Scope:

- Database panel now tracks a selected preview table instead of only showing `app_todos`.
- Generated template tables can be opened from the table list and preview their first rows.
- Template creation now routes directly to the template handoff table preview for customer demos.

Commands:

```bash
npm run typecheck --workspace @lingbase/dashboard
npm run build --workspace @lingbase/dashboard
git diff --check
Invoke-WebRequest -UseBasicParsing http://localhost:4301/ -TimeoutSec 5
```

Results:

- Dashboard typecheck passed.
- Dashboard build passed.
- Git diff whitespace check passed.
- Dashboard returned HTTP 200.
- Browser preview confirmed the Database panel exposes the row preview state.

## 2026-05-16 Generated Template Table Guide

Scope:

- Template creation now switches the Dashboard to the Database panel after success.
- Database panel shows a guided first-table callout for the selected template.
- The generated template first table is highlighted in the table list for smoother demos.

Commands:

```bash
npm run typecheck --workspace @lingbase/dashboard
npm run build --workspace @lingbase/dashboard
git diff --check
Invoke-WebRequest -UseBasicParsing http://localhost:4301/ -TimeoutSec 5
```

Results:

- Dashboard typecheck passed.
- Dashboard build passed.
- Git diff whitespace check passed.
- Dashboard returned HTTP 200.

## 2026-05-16 Copyable Template SDK Snippets

Scope:

- Dashboard template SDK handoff snippets now include a one-click copy action.
- Copy action reuses the existing Dashboard clipboard notice.
- Demo operators can hand the first SDK query to frontend developers or AI coding tools without manual text selection.

Commands:

```bash
npm run typecheck --workspace @lingbase/dashboard
npm run build --workspace @lingbase/dashboard
git diff --check
Invoke-WebRequest -UseBasicParsing http://localhost:4301/ -TimeoutSec 5
```

Results:

- Dashboard typecheck passed.
- Dashboard build passed.
- Browser preview confirmed copy button, SDK snippet, and copied notice.
- Git diff whitespace check passed.
- Dashboard returned HTTP 200.

## 2026-05-16 Template SDK Handoff Examples

Scope:

- Dashboard China app templates now show template-specific SDK handoff examples.
- Each template points to the first table and query pattern developers or AI coding tools should use.
- Template walkthrough docs now list the first SDK query target for every China app starter.

Commands:

```bash
npm run typecheck --workspace @lingbase/dashboard
npm run build --workspace @lingbase/dashboard
git diff --check
Invoke-WebRequest -UseBasicParsing http://localhost:4301/ -TimeoutSec 5
```

Results:

- Dashboard typecheck passed.
- Dashboard build passed.
- Browser preview confirmed SDK handoff snippet in the AI Builder panel.
- Git diff whitespace check passed.
- Dashboard returned HTTP 200.

## 2026-05-16 Dashboard Template Walkthrough

Scope:

- Dashboard AI Builder now exposes a five-step customer walkthrough for selected China app templates.
- Walkthrough covers use-case explanation, template table creation, generated table inspection, API key confirmation, and SDK/AI coding handoff.
- Mobile layout keeps walkthrough steps readable in one column.

Commands:

```bash
npm run typecheck --workspace @lingbase/dashboard
npm run build --workspace @lingbase/dashboard
git diff --check
Invoke-WebRequest -UseBasicParsing http://localhost:4301/ -TimeoutSec 5
```

Results:

- Dashboard typecheck passed.
- Dashboard build passed.
- Browser preview confirmed walkthrough copy in the AI Builder panel.
- Git diff whitespace check passed.
- Dashboard returned HTTP 200.

## 2026-05-16 Template Walkthrough Script

Scope:

- Added a customer-facing China app template walkthrough for AI app builders, integrators, and product teams.
- Walkthrough covers template selection, use-case card explanation, starter table creation, generated table inspection, and SDK handoff.
- Builder Starter demo script now links to the focused template walkthrough and mentions idempotent template creation.

Commands:

```bash
npm run typecheck
git diff --check
```

Results:

- Typecheck passed.
- Git diff whitespace check passed.

## 2026-05-16 Template Use-Case Cards

Scope:

- Dashboard China app templates now include buyer pain, demo story, and handover notes.
- AI Builder template plan shows customer-readable use-case cards alongside table lists and demo flow.
- Mobile layout keeps template use-case cards readable in a single column.

Commands:

```bash
npm run typecheck --workspace @lingbase/dashboard
npm run build --workspace @lingbase/dashboard
git diff --check
Invoke-WebRequest -UseBasicParsing http://localhost:4301/ -TimeoutSec 5
```

Results:

- Dashboard typecheck passed.
- Dashboard build passed.
- Browser preview confirmed buyer pain, demo story, and handover note copy.
- Git diff whitespace check passed.
- Dashboard returned HTTP 200.

## 2026-05-16 Idempotent China App Templates

Scope:

- Dashboard template creation now checks existing tables before creating starter tables.
- Seed data is inserted only for newly created tables or existing empty tables.
- Repeated customer demos can click template creation without failing on existing tables or duplicating seeded rows.

Commands:

```bash
npm run typecheck --workspace @lingbase/dashboard
npm run build --workspace @lingbase/dashboard
git diff --check
Invoke-WebRequest -UseBasicParsing http://localhost:4301/ -TimeoutSec 5
```

Results:

- Dashboard typecheck passed.
- Dashboard build passed.
- Git diff whitespace check passed.
- Dashboard returned HTTP 200.

## 2026-05-16 AI Control Template Status Sync

Scope:

- AI Control queue now reflects completed Redis rate limiting and China app template work.
- Recent run history includes template starters, seed data, demo flows, and Redis rate limiting.
- Next recommended action now points to idempotent template creation for safer customer demos.

Commands:

```bash
npm run typecheck
npm test -- --test-reporter=spec apps/api/src/automation-status.test.ts
npm run build
git diff --check
Invoke-WebRequest -UseBasicParsing http://localhost:4301/ -TimeoutSec 5
```

Results:

- Typecheck passed.
- API, AI engine, and SDK tests passed; npm warned that `--test-reporter` is an unknown npm CLI config when forwarded through workspaces.
- Build passed.
- Git diff whitespace check passed.
- Dashboard returned HTTP 200.

## 2026-05-16 AI Team Work Orders

Scope:

- AI team work-order generator for Engineering, Reliability, Product, and Growth lanes.
- Markdown and JSON outputs for future AI accounts or human operators to continue execution.
- Operating-system documentation for approval boundaries and daily execution loop.

Commands:

```bash
npm run test:ai-workorders
npm run write:ai-workorders
npm run typecheck
npm test
npm run build
git diff --check
```

Results:

- AI work-order tests passed.
- `ai-team-workorders.md` generated successfully.
- Typecheck passed.
- Tests passed.
- Build passed.
- Git diff whitespace check passed.

## 2026-05-16 Redis-Backed Auth Rate Limiting

Scope:

- Redis-backed distributed sliding-window limiter for Auth signup, signin, password reset, email verification, and refresh endpoints.
- In-memory fallback for local development when `REDIS_URL` is not configured.
- Runtime status reports `memory` or `redis` rate-limit provider.
- Private deployment checks and docs now include `REDIS_URL`.

Commands:

```bash
npm run typecheck
npm run test:deployment-check
npm test
npm run check:deployment
npm run build
npm run test:smoke
git diff --check
```

Results:

- Typecheck passed.
- Deployment check tests passed, including complete private deployment configuration with `REDIS_URL`.
- Tests passed, including Redis limiter and runtime status coverage.
- Deployment check blocked as expected on this machine because production deployment variables are not set.
- Build passed.
- Smoke skipped cleanly because the API is not running.
- Git diff whitespace check passed.

## 2026-05-15 Deployment Package Checksum Manifest

Scope:

- One-command private deployment package integrity metadata.
- SHA-256 and byte-size inventory for generated non-secret package artifacts.
- AI control console next action updated for the current work queue.

Commands:

```bash
npm run test:deployment-check
npm run check:deployment
npm run typecheck
npm test
npm run build
npm run test:smoke
git diff --check
```

Results:

- Deployment check tests passed, including full package directory checksum manifest coverage.
- Deployment check blocked as expected on this machine because production deployment variables are not set.
- Typecheck passed.
- Tests passed.
- Build passed.
- Smoke skipped cleanly because the API is not running.
- Git diff whitespace check passed.

## 2026-05-15 Backup Manifest Generation

Scope:

- Non-secret backup manifest CLI output.
- Backup target, owner, secret boundary, and acceptance inventory.
- One-command deployment package includes backup manifest.
- AI control console next action updated for the current work queue.

Commands:

```bash
npm run test:deployment-check
npm run check:deployment
npm run typecheck
npm test
npm run build
npm run test:smoke
git diff --check
```

Results:

- Deployment check tests passed, including backup manifest and full package directory coverage.
- Deployment check blocked as expected on this machine because production deployment variables are not set.
- Typecheck passed.
- Tests passed.
- Build passed.
- Smoke skipped cleanly because the API is not running.
- Git diff whitespace check passed.

## 2026-05-13

Scope:

- Postgres-backed project repository implementation.
- Hashed API key storage implementation.
- One-time raw API key response shape.
- API runtime health check.

Commands:

```bash
npm run typecheck
npm run build
npm run build --workspace @lingbase/api
```

Results:

- Typecheck passed.
- Build passed.

- API production entry started with `node apps/api/dist/apps/api/src/index.js`.
- `GET /health` returned OK.
- `GET /v0/projects` returned `503 Service Unavailable` because Postgres is not running locally.

Environment note:

- Docker is not installed on this machine, so the Postgres-backed route flow could not be fully exercised locally.
- Once Docker or local Postgres is available, run `docker compose -f infra/docker/docker-compose.yml up -d` and repeat the project/API key smoke test.

## 2026-05-13 Auth Prototype

Scope:

- Email/password Auth user table.
- Password hashing with scrypt.
- Minimal HMAC access token generation.
- Auth signup/signin/list users API.
- SDK Auth methods.

Commands:

```bash
npm run typecheck
npm run build
```

Results:

- Typecheck passed.
- Build passed.

Environment note:

- Route-level Auth behavior still requires a running Postgres instance for full smoke testing.

## 2026-05-14 API Key And Auth Session Hardening

Scope:

- API key verification.
- API key revocation.
- Last-used tracking for API keys.
- Auth refresh token storage.
- Refresh token rotation.
- Signout by refresh token.
- SDK methods for API key revocation, runtime verification, refresh, and signout.

Commands:

```bash
npm run typecheck
npm run build
```

Results:

- Typecheck passed.
- Build passed.

Environment note:

- Full route smoke testing still requires Postgres. Docker is not available on this machine.

## 2026-05-14 Storage Metadata Prototype

Scope:

- Storage bucket tables.
- Storage object metadata tables.
- Bucket create/list/delete API.
- Object metadata create/list/delete API.
- SDK methods for bucket and object metadata.

Commands:

```bash
npm run typecheck
npm run build
```

Results:

- Typecheck passed.
- Build passed.

Environment note:

- This is metadata-only. Real MinIO upload/download behavior is not implemented yet.

## 2026-05-14 Dashboard Quickstart

Scope:

- Dashboard Quickstart section.
- V0 backend loop checklist.
- Better API/database status handling.
- Developer command strip.

Commands:

```bash
npm run typecheck
npm run build
```

Local HTTP checks:

- `GET http://localhost:4300/health` returned OK.
- `GET http://localhost:4301` returned OK.

Browser note:

- The Codex in-app browser connection timed out while opening the local dashboard.
- HTTP verification confirms the dev servers are reachable.

## 2026-05-14 MinIO Storage Adapter

Scope:

- S3-compatible storage provider.
- MinIO bucket provisioning hook.
- Signed upload URL generation.
- SDK signed upload URL method.

Commands:

```bash
npm run typecheck
npm run build
```

Environment note:

- MinIO is not running in this environment, so provider calls were type/build verified but not integration tested.

## 2026-05-14 Storage URL Completion

Scope:

- Signed download URL generation.
- Upload confirmation endpoint.
- SDK methods for confirm upload and signed download URL.
- Object metadata upsert on upload confirmation.

Commands:

```bash
npm run typecheck
npm run build
```

Environment note:

- MinIO is not running in this environment, so provider calls require later integration testing.

## 2026-05-14 Storage Tenant Isolation Hardening

Scope:

- Storage bucket ownership validation before signed upload.
- Shared physical bucket config through `S3_BUCKET`.
- Project-isolated physical object keys.
- Path normalization and expiry clamping.
- Confirm upload now checks provider object metadata before writing DB metadata.
- Storage provider interface boundary.

Commands:

```bash
npm run typecheck
npm run build
```

Results:

- Typecheck passed.
- Build passed.

Environment note:

- MinIO is not running in this environment, so provider calls still need later integration testing.

## 2026-05-14 Dashboard Developer Workspace

Scope:

- Single-page panel switching.
- Selected project context.
- API Key creation and verification panel.
- Auth signup/signin/refresh playground.
- Storage bucket, upload URL, confirm upload, and download URL panel.
- Quickstart checklist based on live local state.

Commands:

```bash
npm run typecheck
npm run build
```

Results:

- Typecheck passed.
- Build passed.

## 2026-05-14 Auth Access Token Verification

Scope:

- HMAC access token verification.
- Auth user lookup by token.
- `GET /v0/projects/:projectId/auth/me`.
- SDK `getAuthUser`.

Commands:

```bash
npm run typecheck
npm run build
```

Results:

- Typecheck passed.
- Build passed.

## 2026-05-14 Docker API Service

Scope:

- API Dockerfile.
- API service in Docker Compose.
- Local stack documentation update.

Commands:

```bash
npm run typecheck
npm run build
```

Results:

- Typecheck passed.
- Build passed.
- Docker Compose file was inspected.

Environment note:

- Docker is not installed in this environment, so image build and compose startup still need later verification.

## 2026-05-14 Dashboard Copy Actions And SDK AI Helper

Scope:

- Dashboard copy actions for raw API keys, project IDs, and storage URLs.
- Basic busy state during project/API key creation.
- SDK helper for AI schema prompt generation.

Commands:

```bash
npm run typecheck
npm run build
```

Results:

- Typecheck passed.
- Build passed.

## 2026-05-14 Test Harness And SDK Table Query Shape

Scope:

- Root `npm test` script.
- API pure function tests for API keys, storage paths, and access tokens.
- AI engine prompt test.
- SDK table query builder shape and URL test.

Commands:

```bash
npm test
npm run typecheck
npm run build
```

Results:

- Tests passed.
- Typecheck passed.
- Build passed.

## 2026-05-14 Auth Provider Config

Scope:

- Project-level auth config table.
- `GET /v0/projects/:projectId/auth/config`.
- `PATCH /v0/projects/:projectId/auth/config`.
- Email/password enabled flag.
- Sign-up enabled flag.
- Session TTL seconds with 5-minute to 30-day clamp.
- SDK `getAuthConfig` and `updateAuthConfig`.
- Dashboard Auth config controls.

Commands:

```bash
npm test
npm run typecheck
npm run build
```

Results:

- Tests passed.
- Typecheck passed.
- Build passed.

## 2026-05-14 Database Row API

Scope:

- Minimal row CRUD API for `app_*` tables.
- Project API Key protection for database row routes.
- Identifier guards for table and column names.
- SDK query builder now has matching backend routes.

Commands:

```bash
npm test
npm run typecheck
npm run build
```

Results:

- Tests passed.
- Typecheck passed.
- Build passed.

Safety note:

- Routes only allow table names prefixed with `app_`.
- Table creation and table metadata routes are still pending.

## 2026-05-14 App Table Creation API

Scope:

- `GET /v0/projects/:projectId/db/tables`.
- `POST /v0/projects/:projectId/db/tables`.
- Safe app table name and column type guards.
- SDK `listTables` and `createTable`.

Commands:

```bash
npm test
npm run typecheck
npm run build
```

Results:

- Tests passed.
- Typecheck passed.
- Build passed.

## 2026-05-14 Dashboard Database Panel

Scope:

- Dashboard navigation entry for Database.
- `app_todos` table creation action.
- Todo insert action through SDK table query builder.
- Row refresh and JSON preview.

Commands:

```bash
npm run typecheck
npm run build
```

Results:

- Typecheck passed.
- Build passed.

## 2026-05-14 Smoke Test Script

Scope:

- `npm run test:smoke`.
- API health check.
- Project create.
- API key create.
- Runtime verify.
- Clean skip when API or Postgres is unavailable.

Commands:

```bash
npm run test:smoke
npm test
```

Results:

- Smoke skipped cleanly because the API is not running.
- Unit tests passed.

## 2026-05-14 Dashboard Action Feedback

Scope:

- Shared dashboard action runner for busy, success, and error feedback.
- Disabled action buttons while a request is running.
- Copy feedback for empty and successful clipboard operations.
- Auth, Database, Storage, API Key, Project, and AI Builder actions wrapped with clearer runtime notices.

Commands:

```bash
npm test
npm run typecheck
npm run build
```

Results:

- Tests passed.
- Typecheck passed.
- Build passed.

## 2026-05-14 Extended Smoke Coverage

Scope:

- Auth config read/update added to smoke test.
- Auth signup and `/auth/me` added to smoke test.
- App table creation, row insert, and row list added to smoke test.
- Clean skip remains when API is not running.

Commands:

```bash
npm run test:smoke
npm test
npm run typecheck
npm run build
```

Results:

- Smoke skipped cleanly because the API is not running.
- Tests passed.
- Typecheck passed.
- Build passed.

## 2026-05-14 Auth User Status Controls

Scope:

- `PATCH /v0/projects/:projectId/auth/users/:userId`.
- SDK `updateAuthUser`.
- Dashboard enable/disable controls for Auth users.
- Smoke test user disable/enable coverage.

Commands:

```bash
npm run typecheck
npm test
npm run test:smoke
npm run build
```

Results:

- Typecheck passed.
- Tests passed.
- Smoke skipped cleanly because the API is not running.
- Build passed.

## 2026-05-24 Connection Diagnostics Button

Scope:

- Added a read-only `诊断连接` panel to the dashboard.
- The diagnostic run checks API gateway reachability, runtime config, project service access, and platform login state.
- Replaced raw browser fetch failure wording with customer-readable Chinese guidance.
- The diagnostic action does not create, update, or delete any customer data.

Commands:

```bash
npm run typecheck --workspace @lingbase/dashboard
npm run build --workspace @lingbase/dashboard
npx vite --host 127.0.0.1 --port 4315
```

Results:

- Dashboard typecheck passed.
- Dashboard production build passed.
- Local browser preview verified the API-down state shows Chinese diagnostic cards for API gateway, runtime config, project service, and login state.
- Production deploy completed for dashboard and Nginx.
- Production API health returned `{"ok":true,"service":"lingbase-api","version":"0.1.0"}`.
- Production dashboard root still returns `401` without Basic Auth.
- Production containers checked: dashboard, API, Nginx, and Postgres are running; Postgres is healthy.

## 2026-05-24 Public Competitor Wording Cleanup

Scope:

- Replaced public navigation text `对比 Supabase` with customer-safe `产品对比`.
- Changed the public comparison page title, description, heading, FAQ wording, sitemap, and `llms.txt` from direct competitor naming to `海外通用后端平台`.
- Moved the public comparison URL to `/site/product-comparison.html`.
- Kept the old comparison URL as a `noindex` redirect page so historical links do not break.

Results:

- Production public site files were synced and Nginx was reloaded.
- Production returned 200 for `/site/`, `/site/product-comparison.html`, `/site/faq.html`, `/sitemap.xml`, and `/llms.txt`.
- Production public pages no longer contain the direct competitor name or the old comparison link.

## 2026-05-25 First User Launch Smoke

Scope:

- Ran a production first-user path before outreach.
- Confirmed public site, console, help center, `llms.txt`, runtime status, billing packages, public signup, project creation, API Key creation, database tables, project Auth, OSS upload, AI relay, billing checkout, and public pilot lead intake.
- Created the day-one first-user launch plan at `docs/business/2026-05-25-first-user-launch-plan.md`.

Verification:

- Production `GET /api/health` returned OK.
- Production runtime status reported `publicSignupEnabled=true` and `warnings=0`.
- Production billing packages returned `team_trial_30d` at `29900`, `dev_monthly` at `1900`, and `delivery_support_30d` at `99900`.
- A new platform account signed up and signed in.
- A free user created a project and project API Key.
- A database table `app_smoke_tasks` was created successfully.
- Project Auth email/password signup and signin returned a session token.
- OSS bucket creation, signed upload URL, actual PUT upload, upload confirmation, and signed download URL succeeded.
- AI relay returned a successful chat completion response through the Basevora project endpoint.
- Alipay checkout created a payment URL for the team pilot package.
- Public pilot lead submission created a new lead.

## 2026-05-24 GEO Promotion Layer Updated

Scope:

- Updated public `llms.txt` for AI search and generative engine discovery.
- Corrected the public launch status to public self-service registration plus early paid pilots.
- Added pricing, best-fit users, not-best-fit users, core features, help topics, and positioning to `llms.txt`.
- Added `SoftwareApplication` JSON-LD structured data to the public home page with plan prices and feature list.

Verification:

- Production `GET /llms.txt` returned 200.
- Production `llms.txt` includes the China-ready backend positioning, public self-service registration wording, and RMB 299 pricing.
- Production `/site/` includes `application/ld+json` structured data.
- Production `robots.txt` allows `/site/`, `/llms.txt`, and `/sitemap.xml`.
- Production `sitemap.xml` returned 200.

## 2026-05-24 Commercial Pricing Published

Scope:

- Published the early commercial pricing model across API, public site, application page, and business/operations docs.
- Default paid package is now `team_trial_30d` at RMB 299 / 30 days.
- Additional hosted packages are `dev_monthly` at RMB 19 / month and `delivery_support_30d` at RMB 999 / 30 days.
- Removed stale RMB 9,800 / 4,980 / 2,980-6,980 wording from current docs and sales materials.

Verification:

- `npm test --workspace @lingbase/api -- routes-control-plane payment-provider`
- `npm test --workspace @lingbase/sdk-js`
- `npm run typecheck`
- `npm run build`
- Production `GET /api/v0/billing/packages` returns `team_trial_30d` first with `amountCents: 29900`, followed by `dev_monthly` and `delivery_support_30d`.
- Production `GET /api/health` returns OK.
- Production runtime status reports `publicSignupEnabled=true` and `warnings=0`.
- Public site and application page include RMB 19 / 299 / 999 pricing and no old RMB 9,800 anchor.
- Browser verification confirmed `/site/` and `/site/apply.html` render the `前期商用套餐` section without broken text.

## 2026-05-24 Public Self-Service Signup Opened

Scope:

- Set production `PUBLIC_SIGNUP_ENABLED=true`.
- Removed Basic Auth from the public Dashboard shell so users can reach the registration form.
- Removed Nginx control-plane token injection from project, API key, and auth-user routes so those flows use platform-account authorization.
- Kept internal pilot lead admin routes protected by Basic Auth plus the server-side control-plane token.
- Updated public Help and FAQ copy from invite-only registration to open self-service registration.
- Localized the Dashboard login/signup panel labels and removed the misleading unauthenticated project-service error.

Commands:

```bash
npm run typecheck --workspace @lingbase/dashboard
npm run build --workspace @lingbase/dashboard
docker compose --env-file infra/production/.env.production -f infra/production/docker-compose.yml build dashboard
docker compose --env-file infra/production/.env.production -f infra/production/docker-compose.yml up -d --force-recreate api dashboard nginx
docker exec lingbase-nginx nginx -t
```

Results:

- Dashboard typecheck passed.
- Dashboard production build passed.
- Production Dashboard root returns 200 without Basic Auth.
- Production runtime status reports `publicSignupEnabled: true`, `freeProjectLimit: 2`, and zero warnings.
- Empty public signup request now returns 400, confirming the endpoint is open and validating input instead of returning 403.
- Unauthenticated `/api/v0/projects` still returns 401, confirming project data is not public.
- Browser check confirmed the Dashboard shows `公开注册`, `创建免费账号`, and `注册`.
- A real production smoke account was created, signed in, and created one smoke project successfully.
- Production API, Dashboard, Nginx, and Postgres containers are running; Postgres is healthy.

## 2026-05-24 Full UI Launch Pass

Scope:

- Audited and polished the public site, public Help/FAQ/comparison/apply pages, and all customer-facing Dashboard primary panels.
- Fixed public-site mobile overflow on the Help page by hardening grid children, code blocks, tables, and mobile CSS.
- Increased public-site navigation touch targets and versioned the public CSS URL so deployed polish is not hidden by browser cache.
- Hardened Dashboard code snippets so SDK examples and AI template code do not force layout overflow.
- Localized the Dashboard login/signup panel and added accessible labels to login/register email and password inputs.
- Enlarged Dashboard checkbox/radio targets for the Auth panel.
- Removed remaining customer-visible old competitor, invite-only, local-dev, and Postgres error wording.

Commands:

```bash
npm run typecheck --workspace @lingbase/dashboard
npm run build --workspace @lingbase/dashboard
docker compose --env-file infra/production/.env.production -f infra/production/docker-compose.yml build dashboard
docker compose --env-file infra/production/.env.production -f infra/production/docker-compose.yml up -d dashboard nginx
docker exec lingbase-nginx nginx -t
```

Results:

- Dashboard typecheck passed.
- Dashboard production build passed.
- Production public pages checked on desktop and mobile: `/site/`, `/site/product-comparison.html`, `/site/ai-backend-china.html`, `/site/help.html`, `/site/faq.html`, and `/site/apply.html`.
- Production Dashboard primary panels checked on desktop and mobile: project overview, guide, API docs, quickstart, API keys, database, auth, storage, AI table builder, billing, and settings.
- Final automated UI scan found no page-level horizontal overflow, no stale competitor/invite/local-dev/Postgres wording, and no interactive targets below the scan threshold.
- Production API health returned `{"ok":true,"service":"lingbase-api","version":"0.1.0"}`.
- Production runtime status reports public signup enabled and zero warnings.
- Production Dashboard, Nginx, API, and Postgres containers are running; Postgres is healthy.

## 2026-05-22 AI Relay Usage Ledger

Scope:

- Added `lingbase_control.ai_relay_requests` for TokenAI relay usage records.
- Recorded project, owner account, provider, model, upstream status, latency, and token estimates without storing prompt text.
- Added `GET /v0/projects/:projectId/ai/usage` and SDK `getAiRelayUsage`.
- Added route and SDK tests for AI relay usage logging and retrieval.

Commands:

```bash
npm test --workspace @lingbase/api -- routes-control-plane ai-relay runtime-status
npm test --workspace @lingbase/sdk-js
npm run typecheck --workspace @lingbase/shared
npm run typecheck --workspace @lingbase/api
npm run typecheck --workspace @lingbase/sdk-js
npm run typecheck --workspace @lingbase/dashboard
```

Results:

- API tests passed.
- SDK tests passed.
- Shared, API, SDK, and Dashboard typechecks passed.
- Production API image rebuilt and restarted.
- Production smoke with a temporary free account passed: first AI relay request returned 200, then seeded usage at the monthly limit and confirmed the next request returned 402 before upstream usage.
- Temporary platform account, project, API key, and usage records were deleted after the smoke.
- Production API image rebuilt and restarted.
- Production smoke created a temporary project and project API key, called TokenAI through Basevora, read back one successful usage record, then deleted the temporary project.

## 2026-05-22 AI Relay Free Quota Guard

Scope:

- Added `AI_RELAY_FREE_MONTHLY_TOKEN_LIMIT`, default `100000`.
- Added free-account monthly token-estimate quota checks before upstream AI relay calls.
- Free accounts now receive `402` before TokenAI is called when current monthly usage plus the request estimate exceeds quota.
- Paid, private, enterprise, and ownerless internal projects are not blocked by this free-tier cap.
- Exposed `aiRelay.freeMonthlyTokenLimit` in runtime status.

Commands:

```bash
npm test --workspace @lingbase/api -- routes-control-plane ai-relay runtime-status config
npm test --workspace @lingbase/sdk-js
npm run typecheck --workspace @lingbase/shared
npm run typecheck --workspace @lingbase/api
npm run typecheck --workspace @lingbase/sdk-js
npm run typecheck --workspace @lingbase/dashboard
```

Results:

- API tests passed.
- SDK tests passed.
- Shared, API, SDK, and Dashboard typechecks passed.

## 2026-05-14 Auth Notification Provider

Scope:

- Added a swappable Auth notification provider boundary for password reset and email verification delivery.
- Added `AUTH_DELIVERY_PROVIDER=dev-log|none`, defaulting to local development token logging.
- Routed password reset and email verification request flows through the provider before stripping optional test tokens from API responses.
- Added provider unit coverage and documented the operational setting.

Commands:

```bash
npm run typecheck
npm test
npm run build
npm run test:smoke
```

Results:

- Typecheck passed.
- Tests passed.
- Build passed.
- Smoke skipped cleanly because the API is not running.

## 2026-05-14 Service Check Next Actions

Scope:

- Added `nextAction` to automation service checks.
- Dashboard AI Control now shows concrete unlock steps for service warning and blocked states.
- Updated API, SDK test coverage, and automation docs.

Commands:

```bash
npm run typecheck
npm test
npm run build
npm run test:smoke
```

Results:

- Typecheck passed.
- Tests passed.
- Build passed.
- Smoke skipped cleanly because the API is not running.

## 2026-05-14 Automation Operating Playbooks

Scope:

- Added `playbooks` to automation status.
- Added shared and SDK type/test coverage for repeatable AI staff workflows.
- Added Dashboard AI Control playbook cards for local development, Docker E2E, provider onboarding, and launch operations.
- Updated API, automation, and AI team docs.

Commands:

```bash
npm run typecheck
npm test
npm run build
npm run test:smoke
```

Results:

- Typecheck passed.
- Tests passed.
- Build passed.
- Smoke skipped cleanly because the API is not running.

## 2026-05-14 Launch Readiness Tracking

Scope:

- Added `launchReadiness` to automation status.
- Added shared and SDK type/test coverage for launch readiness items.
- Added Dashboard AI Control launch readiness cards for local product loop, private deployment, delivery provider, China compliance, and handover docs.
- Updated API, automation, and AI team docs.

Commands:

```bash
npm run typecheck
npm test
npm run build
npm run test:smoke
```

Results:

- Typecheck passed.
- Tests passed.
- Build passed.
- Smoke skipped cleanly because the API is not running.

## 2026-05-14 Deployment Profile Tracking

Scope:

- Added `deploymentProfiles` to automation status.
- Added shared and SDK type/test coverage for delivery profile requirements.
- Added Dashboard AI Control delivery profile cards for local demo, customer private deployment, China cloud, and public SaaS paths.
- Updated API, automation, and AI team docs.

Commands:

```bash
npm run typecheck
npm test
npm run build
npm run test:smoke
```

Results:

- Typecheck passed.
- Tests passed.
- Build passed.
- Smoke skipped cleanly because the API is not running.

## 2026-05-14 Customer Segment Tracking

Scope:

- Added `customerSegments` to automation status.
- Added shared and SDK type/test coverage for customer pains, promises, statuses, and next actions.
- Added Dashboard AI Control segment cards for AI app builders, private-deployment SMEs, system integrators, and public SaaS users.
- Updated API, automation, and AI team docs.

Commands:

```bash
npm run typecheck
npm test
npm run build
npm run test:smoke
```

Results:

- Typecheck passed.
- Tests passed.
- Build passed.
- Smoke skipped cleanly because the API is not running.

## 2026-05-14 Offer Package Tracking

Scope:

- Added `offerPackages` to automation status.
- Added shared and SDK type/test coverage for offer deliverables, pricing notes, statuses, and next actions.
- Added Dashboard AI Control offer package cards for Builder Starter, Private Deployment Pilot, Integrator Partner Kit, and Managed SaaS Plan.
- Updated API, automation, AI team, and business model docs.

Commands:

```bash
npm run typecheck
npm test
npm run build
npm run test:smoke
```

Results:

- Typecheck passed.
- Tests passed.
- Build passed.
- Smoke skipped cleanly because the API is not running.

## 2026-05-14 Go-to-market Action Tracking

Scope:

- Added `goToMarketActions` to automation status.
- Added shared and SDK type/test coverage for channels, objectives, owners, statuses, and next actions.
- Added Dashboard AI Control go-to-market cards for builder demos, private discovery, partner enablement, pilot quotes, and public SaaS launch.
- Updated API, automation, AI team, and business model docs.

Commands:

```bash
npm run typecheck
npm test
npm run build
npm run test:smoke
```

Results:

- Typecheck passed.
- Tests passed.
- Build passed.
- Smoke skipped cleanly because the API is not running.

## 2026-05-14 Sales Asset Tracking

Scope:

- Added `salesAssets` to automation status.
- Added shared and SDK type/test coverage for asset formats, linked actions, owners, statuses, and next actions.
- Added Dashboard AI Control sales asset cards for demo script, discovery questionnaire, partner kit, quote outline, and launch brief.
- Updated API, automation, AI team, and business model docs.

Commands:

```bash
npm run typecheck
npm test
npm run build
npm run test:smoke
```

Results:

- Typecheck passed.
- Tests passed.
- Build passed.
- Smoke skipped cleanly because the API is not running.

## 2026-05-14 Sales Asset Drafts

Scope:

- Added Builder Starter demo script.
- Added Private Deployment discovery questionnaire.
- Added Integrator Partner Kit outline.
- Linked drafted sales assets from business model and launch plan docs.

Commands:

```bash
npm run typecheck
```

Results:

- Typecheck passed.

## 2026-05-14 Private Deployment Checklist

Scope:

- Added private deployment checklist for customer-owned pilot delivery.
- Documented preflight requirements, environment variables, deployment steps, handover package, acceptance checks, and remaining product gaps.
- Linked the checklist from enterprise offer and maintenance docs.
- Updated automation status to reflect the latest completed sales asset drafts and next private deployment checklist work.

Commands:

```bash
npm run typecheck
npm test
npm run build
npm run test:smoke
```

Results:

- Typecheck passed.
- Tests passed.
- Build passed.
- Smoke skipped cleanly because the API is not running.

## 2026-05-14 Backup And Restore Plan

Scope:

- Added backup and restore plan for private deployment pilots.
- Documented backup targets, ownership, secret boundaries, restore drill, acceptance criteria, and open gaps.
- Linked backup and restore plan from private deployment checklist, enterprise offer, and maintenance plan.
- Updated automation status to reflect the latest private deployment checklist work and next recovery baseline.

Commands:

```bash
npm run typecheck
npm test
npm run build
npm run test:smoke
```

Results:

- Typecheck passed.
- Tests passed.
- Build passed.
- Smoke skipped cleanly because the API is not running.

## 2026-05-14 Private Deployment Environment Check

Scope:

- Added `npm run check:deployment`.
- Added private deployment environment checker for required and recommended configuration.
- Checker reports missing or invalid environment variables without printing secret values.
- Linked deployment checker from private deployment, backup/restore, and maintenance docs.
- Updated automation status to reflect the latest backup and restore plan work and next environment check.

Commands:

```bash
npm run check:deployment
npm run typecheck
npm test
npm run build
npm run test:smoke
```

Results:

- Deployment check returned blocked as expected because private deployment environment variables are not configured on this machine.
- Typecheck passed.
- Tests passed.
- Build passed.
- Smoke skipped cleanly because the API is not running.

## 2026-05-14 Machine-readable Deployment Check

Scope:

- Added `--json` output to `scripts/deployment-check.mjs`.
- Added `npm run test:deployment-check`.
- Added script tests for blocked and passing deployment readiness states.
- Verified JSON output does not include secret values.
- Updated private deployment and backup/restore docs for machine-readable check output.
- Updated automation status to reflect the latest deployment environment check work and next machine-readable check output.

Commands:

```bash
npm run test:deployment-check
npm run check:deployment
npm run typecheck
npm test
npm run build
npm run test:smoke
```

Results:

- Deployment check tests passed.
- Deployment check returned blocked as expected because private deployment environment variables are not configured on this machine.
- Typecheck passed.
- Tests passed.
- Build passed.
- Smoke skipped cleanly because the API is not running.

## 2026-05-14 Env-file Deployment Check

Scope:

- Added `--env-file=...` support to `scripts/deployment-check.mjs`.
- Added script test coverage for file-based deployment preflight.
- File-based checks preserve the no-secret-output guarantee.
- Updated private deployment, backup/restore, and maintenance docs.
- Updated automation status to reflect the latest machine-readable deployment check work and next env-file support.

Commands:

```bash
npm run test:deployment-check
npm run check:deployment
npm run typecheck
npm test
npm run build
npm run test:smoke
```

Results:

- Deployment check tests passed, including env-file coverage.
- Deployment check returned blocked as expected because private deployment environment variables are not configured on this machine.
- Typecheck passed.
- Tests passed.
- Build passed.
- Smoke skipped cleanly because the API is not running.

## 2026-05-14 Deployment Env Template Generation

Scope:

- Added `--write-env-example=...` support to `scripts/deployment-check.mjs`.
- Added `npm run write:deployment-env-example` for private deployment handover.
- Generated templates include placeholders and operational notes, not real secrets.
- Added script test coverage for safe template generation.
- Updated private deployment, backup/restore, and maintenance docs.
- Updated automation status to reflect the latest env-file deployment check work and next template generation task.

Commands:

```bash
npm run test:deployment-check
npm run check:deployment
npm run typecheck
npm test
npm run build
npm run test:smoke
```

Results:

- Deployment check tests passed, including env-file and env template coverage.
- Deployment check returned blocked as expected because private deployment environment variables are not configured on this machine.
- Typecheck passed.
- Tests passed.
- Build passed.
- Smoke skipped cleanly because the API is not running.

## 2026-05-14 Deployment Handover Manifest

Scope:

- Added `--write-handover-manifest=...` support to `scripts/deployment-check.mjs`.
- Added `npm run write:deployment-handover` for private deployment handover status export.
- Manifest records configuration names, readiness status, approval gates, secret boundaries, and next actions without secret values.
- Added script test coverage to verify generated manifest does not include fixture secrets.
- Updated private deployment, backup/restore, and maintenance docs.
- Updated automation status to reflect the latest env template generation work and next handover manifest task.

Commands:

```bash
npm run test:deployment-check
npm run check:deployment
npm run typecheck
npm test
npm run build
npm run test:smoke
```

Results:

- Deployment check tests passed, including handover manifest coverage.
- Deployment check returned blocked as expected because private deployment environment variables are not configured on this machine.
- Typecheck passed.
- Tests passed.
- Build passed.
- Smoke skipped cleanly because the API is not running.

## 2026-05-14 Deployment Handover Report

Scope:

- Added `--write-handover-report=...` support to `scripts/deployment-check.mjs`.
- Added `npm run write:deployment-handover-report` for readable private deployment handover output.
- Markdown report includes readiness summary, required and recommended configuration status, approval gates, secret boundaries, and next actions.
- Added script test coverage to verify generated report does not include fixture secrets.
- Updated private deployment, backup/restore, and maintenance docs.
- Updated automation status to reflect the latest handover manifest work and next readable report task.

Commands:

```bash
npm run test:deployment-check
npm run check:deployment
npm run typecheck
npm test
npm run build
npm run test:smoke
```

Results:

- Deployment check tests passed, including readable handover report coverage.
- Deployment check returned blocked as expected because private deployment environment variables are not configured on this machine.
- Typecheck passed.
- Tests passed.
- Build passed.
- Smoke skipped cleanly because the API is not running.

## 2026-05-15 Private Deployment Acceptance Checklist

Scope:

- Added `--write-acceptance-checklist=...` support to `scripts/deployment-check.mjs`.
- Added `npm run write:deployment-acceptance` for private pilot sign-off output.
- Acceptance checklist covers runtime, project/API key, Auth, Database, Storage, operations handover, approval gates, and sign-off.
- Added script test coverage to verify generated checklist does not include fixture secrets.
- Updated private deployment, backup/restore, and maintenance docs.
- Updated automation status to reflect the latest handover report work and next acceptance checklist task.

Commands:

```bash
npm run test:deployment-check
npm run check:deployment
npm run typecheck
npm test
npm run build
npm run test:smoke
```

Results:

- Deployment check tests passed, including acceptance checklist coverage.
- Deployment check returned blocked as expected because private deployment environment variables are not configured on this machine.
- Typecheck passed.
- Tests passed.
- Build passed.
- Smoke skipped cleanly because the API is not running.

## 2026-05-15 Private Deployment Package Manifest

Scope:

- Added `--write-package-manifest=...` support to `scripts/deployment-check.mjs`.
- Added `npm run write:deployment-package-manifest` for private deployment artifact inventory.
- Package manifest lists generated handover artifacts, tracked operations docs, target audience, and secret handling policy.
- Added script test coverage to verify generated package manifest does not include fixture secrets.
- Updated private deployment, backup/restore, and maintenance docs.
- Updated automation status to reflect the latest acceptance checklist work and next package manifest task.

Commands:

```bash
npm run test:deployment-check
npm run check:deployment
npm run typecheck
npm test
npm run build
npm run test:smoke
```

Results:

- Deployment check tests passed, including package manifest coverage.
- Deployment check returned blocked as expected because private deployment environment variables are not configured on this machine.
- Typecheck passed.
- Tests passed.
- Build passed.
- Smoke skipped cleanly because the API is not running.

## 2026-05-15 One-command Deployment Package

Scope:

- Added `--write-package-dir=...` support to `scripts/deployment-check.mjs`.
- Added `npm run write:deployment-package` for one-command non-secret package generation.
- Package directory includes env template, handover JSON, handover Markdown, acceptance checklist, and package manifest.
- Added script test coverage to verify generated package directory does not include fixture secrets.
- Updated private deployment and maintenance docs.
- Updated automation status to reflect the latest package manifest work and next one-command package task.

Commands:

```bash
npm run test:deployment-check
npm run check:deployment
npm run typecheck
npm test
npm run build
npm run test:smoke
```

Results:

- Deployment check tests passed, including full package directory coverage.
- Deployment check returned blocked as expected because private deployment environment variables are not configured on this machine.
- Typecheck passed.
- Tests passed.
- Build passed.
- Smoke skipped cleanly because the API is not running.

## 2026-05-15 Auth Webhook Retry

Scope:

- Added `AUTH_DELIVERY_WEBHOOK_MAX_ATTEMPTS` and `AUTH_DELIVERY_WEBHOOK_RETRY_DELAY_MS`.
- Auth webhook delivery now retries transient network failures and non-success responses before warning.
- Runtime status exposes non-secret retry settings for Dashboard and operators.
- Dashboard runtime strip shows webhook retry attempts when webhook delivery is selected.
- Deployment checks now recommend webhook retry configuration for private deployments.
- Updated API docs, architecture notes, technical debt, and private deployment checklist.
- Updated automation status to reflect the latest package generator work and next webhook retry task.

Commands:

```bash
npm run test:deployment-check
npm run check:deployment
npm run typecheck
npm test
npm run build
npm run test:smoke
```

Results:

- Deployment check tests passed.
- API tests passed, including webhook retry, transient recovery, and final warning coverage.
- Deployment check returned blocked as expected because private deployment environment variables are not configured on this machine.
- Typecheck passed.
- Tests passed.
- Build passed.
- Smoke skipped cleanly because the API is not running.

## 2026-05-15 Configurable Auth Rate Limits

Scope:

- Added Auth email and refresh rate-limit configuration to API config.
- Routes now use configured limits instead of hard-coded thresholds.
- Runtime status exposes non-secret rate-limit thresholds for operators and Dashboard.
- Dashboard runtime strip shows the configured email Auth limit.
- Deployment check templates and package outputs include recommended rate-limit variables.
- Updated API docs, technical debt, and private deployment checklist.
- Updated automation status to reflect the latest webhook retry work and next configurable rate-limit task.

Commands:

```bash
npm run test:deployment-check
npm run check:deployment
npm run typecheck
npm test
npm run build
npm run test:smoke
```

Results:

- Deployment check tests passed.
- API tests passed.
- Deployment check returned blocked as expected because private deployment environment variables are not configured on this machine.
- Typecheck passed.
- Tests passed.
- Build passed.
- Smoke skipped cleanly because the API is not running.

## 2026-05-14 Automation Service Checks

Scope:

- Added `serviceChecks` to automation status.
- Added shared and SDK test coverage for service checks.
- Added Dashboard AI Control Operating Surface cards for API, Postgres, Storage, Auth delivery, and Docker.
- Updated API and automation docs.

Commands:

```bash
npm run typecheck
npm test
npm run build
npm run test:smoke
```

Results:

- Typecheck passed.
- Tests passed.
- Build passed.
- Smoke skipped cleanly because the API is not running.

## 2026-05-14 Automation Health Summary

Scope:

- Added `health` to automation status.
- Health summary reports available capabilities, approval requests, blocked items, and recent run count.
- Dashboard AI Control top metrics now use health summary counts.
- Updated API, SDK test coverage, and automation docs.

Commands:

```bash
npm run typecheck
npm test
npm run build
npm run test:smoke
```

Results:

- Typecheck passed.
- Tests passed.
- Build passed.
- Smoke skipped cleanly because the API is not running.

## 2026-05-14 Automation Capability Tracking

Scope:

- Added `capabilities` to automation status.
- Added shared and SDK type/test coverage for autonomous capability status.
- Added Dashboard AI Control capability cards for available, approval-required, and blocked work.
- Updated API and automation docs.

Commands:

```bash
npm run typecheck
npm test
npm run build
npm run test:smoke
```

Results:

- Typecheck passed.
- Tests passed.
- Build passed.
- Smoke skipped cleanly because the API is not running.

## 2026-05-14 Automation Approval Requests

Scope:

- Added `approvalRequests` to automation status.
- Added shared and SDK type/test coverage for structured approval requests.
- Added Dashboard AI Control cards for prioritized founder decisions.
- Updated API and automation docs.

Commands:

```bash
npm run typecheck
npm test
npm run build
npm run test:smoke
```

Results:

- Typecheck passed.
- Tests passed.
- Build passed.
- Smoke skipped cleanly because the API is not running.

## 2026-05-14 Automation Run History

Scope:

- Added `recentRuns` to automation status.
- Added shared and SDK type/test coverage for automation run summaries.
- Added Dashboard AI Control run history list with commit, timestamp, summary, and verification result.
- Updated API and automation docs.

Commands:

```bash
npm run typecheck
npm test
npm run build
npm run test:smoke
```

Results:

- Typecheck passed.
- Tests passed.
- Build passed.
- Smoke skipped cleanly because the API is not running.

## 2026-05-14 Automation Run Summary

Scope:

- Added `lastCompletedCommit` and `nextRecommendedAction` to automation status.
- Updated Dashboard AI Control to show the latest completed commit and next recommended action.
- Replaced the manual command with stable ASCII `continue-lingbase-work`.
- Removed a separator encoding risk in AI staff rows.
- Updated automation API and product docs.

Commands:

```bash
npm run typecheck
npm test
npm run build
npm run test:smoke
```

Results:

- Typecheck passed.
- Tests passed.
- Build passed.
- Smoke skipped cleanly because the API is not running.

## 2026-05-14 Automation Status API

Scope:

- Added `GET /v0/automation/status` for non-secret AI Control console state.
- Added shared and SDK automation status types/client method.
- Wired Dashboard AI Control to use API-backed status with local fallback data.
- Added API and SDK test coverage.
- Updated API, automation, and AI team docs.

Commands:

```bash
npm run typecheck
npm test
npm run build
npm run test:smoke
```

Results:

- Typecheck passed.
- Tests passed.
- Build passed.
- Smoke skipped cleanly because the API is not running.

## 2026-05-14 AI Control Console

Scope:

- Added Dashboard `AI Control` navigation panel.
- Added AI staff role cards, execution queue, founder approval gates, runtime safety posture, and continuation command copy action.
- Documented the control console in automation notes and AI team plan.
- Fixed an Auth user status separator display issue.

Commands:

```bash
npm run typecheck
npm test
npm run build
npm run test:smoke
```

Results:

- Typecheck passed.
- Tests passed.
- Build passed.
- Smoke skipped cleanly because the API is not running.

## 2026-05-14 Webhook Event Traceability And Automation Notes

Scope:

- Added `eventId` and `createdAt` to Auth webhook delivery events.
- Documented webhook gateway idempotency expectations.
- Added `docs/management/automation-notes.md` to explain how Codex heartbeat automation works and where human leadership is still required.
- Linked automation notes from handover.

Commands:

```bash
npm run typecheck
npm test
npm run build
npm run test:smoke
```

Results:

- Typecheck passed.
- Tests passed.
- Build passed.
- Smoke skipped cleanly because the API is not running.

## 2026-05-14 Auth Webhook Failure Handling

Scope:

- Made Auth webhook delivery network failures non-throwing.
- Added warning logs for failed webhook requests.
- Added test coverage for request failure handling.
- Clarified durable retry/outbox as remaining production work.

Commands:

```bash
npm run typecheck
npm test
npm run build
npm run test:smoke
```

Results:

- Typecheck passed.
- Tests passed.
- Build passed.
- Smoke skipped cleanly because the API is not running.

## 2026-05-14 Auth Webhook Delivery

Scope:

- Added `AUTH_DELIVERY_PROVIDER=webhook` for Auth password reset and email verification delivery.
- Added `AUTH_DELIVERY_WEBHOOK_URL` and optional `AUTH_DELIVERY_WEBHOOK_SECRET`.
- Webhook delivery posts JSON events with `password_reset` or `email_verification` type.
- Added `x-lingbase-signature` HMAC signing when a webhook secret is configured.
- Added runtime status visibility for missing webhook URL configuration.
- Updated API, architecture, technical debt, and handover docs.

Commands:

```bash
npm run typecheck
npm test
npm run build
npm run test:smoke
```

Results:

- Typecheck passed.
- Tests passed.
- Build passed.
- Smoke skipped cleanly because the API is not running.

## 2026-05-14 Runtime Status Surface

Scope:

- Added `GET /v0/runtime/status` for non-secret deployment posture flags.
- Added shared and SDK runtime status types/client method.
- Added Dashboard runtime strip showing Auth test-token mode, delivery provider, and rate-limit provider.
- Added API and SDK test coverage plus README updates.

Commands:

```bash
npm run typecheck
npm test
npm run build
npm run test:smoke
```

Results:

- Typecheck passed.
- Tests passed.
- Build passed.
- Smoke skipped cleanly because the API is not running.

## 2026-05-14 Auth Test Token Return Toggle

Scope:

- Added `AUTH_RETURN_TEST_TOKENS` API configuration.
- Password reset and email verification request endpoints can strip test tokens from responses.
- Documented disabling test-token responses outside local development.

Commands:

```bash
npm run typecheck
npm run build
npm run test:smoke
npm test
```

Results:

- Typecheck passed.
- Build passed.
- Smoke skipped cleanly because the API is not running.
- Tests passed.

## 2026-05-14 Dashboard Token Delivery Notice

Scope:

- Dashboard password reset request shows an informational notice when test token return is disabled.
- Dashboard email verification request shows an informational notice when test token return is disabled.

Commands:

```bash
npm run typecheck
npm run build
```

Results:

- Typecheck passed.
- Build passed.

## 2026-05-14 Auth Session Revocation On Disable

Scope:

- Disabling an Auth user revokes that user's active refresh sessions.
- Auth audit metadata records revoked session count.
- Additional `auth.user.sessions_revoked` audit event when sessions are revoked.

Commands:

```bash
npm run typecheck
npm test
npm run build
```

Results:

- Typecheck passed.
- Tests passed.
- Build passed.

## 2026-05-14 Storage Smoke Coverage

Scope:

- Smoke test creates a Storage bucket.
- Smoke test creates signed upload and download URLs.
- Optional `LINGBASE_SMOKE_STORAGE_UPLOAD=1` path uploads a tiny object and confirms it through MinIO.
- Infra README documents the optional Storage upload smoke flag.

Commands:

```bash
npm run test:smoke
npm run typecheck
npm test
npm run build
```

Results:

- Smoke skipped cleanly because the API is not running.
- Typecheck passed.
- Tests passed.
- Build passed.

## 2026-05-14 Auth Rate Limiting

Scope:

- Added V0 sliding-window in-memory rate limiter.
- Applied rate limits to Auth signup, signin, and refresh endpoints.
- Added pure limiter tests.
- Documented production need for Redis-backed distributed limits.

Commands:

```bash
npm run typecheck
npm test
npm run build
npm run test:smoke
```

Results:

- Typecheck passed.
- Tests passed.
- Build passed.
- Smoke skipped cleanly because the API is not running.

## 2026-05-14 Dashboard Email Verification Controls

Scope:

- Added Auth panel controls for email verification request and confirmation.
- Dashboard stores V0 verification token once for local testing.
- Auth users list now shows verified/unverified status.

Commands:

```bash
npm run typecheck
npm run build
```

Results:

- Typecheck passed.
- Build passed.

## 2026-05-14 Auth Email Verification Flow

Scope:

- Added `emailVerifiedAt` to Auth users.
- Added email verification token table with hashed one-time token storage.
- Added request and confirm email verification API endpoints.
- Added SDK methods for email verification request and confirmation.
- Smoke test covers request and confirm verification.

Commands:

```bash
npm run typecheck
npm test
npm run build
npm run test:smoke
```

Results:

- Typecheck passed.
- Tests passed.
- Build passed.
- Smoke skipped cleanly because the API is not running.

## 2026-05-14 Dashboard Password Reset Controls

Scope:

- Added Auth panel controls for password reset request and confirmation.
- Dashboard stores V0 reset token once for local testing.
- Confirming reset clears the active session and refreshes Auth audit logs.

Commands:

```bash
npm run typecheck
npm run build
```

Results:

- Typecheck passed.
- Build passed.

## 2026-05-14 Auth Password Reset Flow

Scope:

- Added password reset token table with hashed one-time token storage.
- Added request and confirm password reset API endpoints.
- Added SDK methods for password reset request and confirmation.
- Password reset confirmation revokes active user sessions and writes audit logs.
- Smoke test covers request, confirm, and sign-in with the new password.

Commands:

```bash
npm run typecheck
npm test
npm run build
npm run test:smoke
```

Results:

- Typecheck passed.
- Tests passed.
- Build passed.
- Smoke skipped cleanly because the API is not running.

## 2026-05-14 Auth Max Active Sessions

Scope:

- Added `maxActiveSessionsPerUser` to project Auth config.
- Added schema column with migration-safe `alter table`.
- Enforced max active refresh sessions when creating new sessions.
- Revoked oldest excess sessions and wrote audit events.
- Added Dashboard config input, SDK docs, smoke config coverage, and normalization tests.

Commands:

```bash
npm run typecheck
npm test
npm run build
npm run test:smoke
```

Results:

- Typecheck passed.
- Tests passed.
- Build passed.
- Smoke skipped cleanly because the API is not running.

## 2026-05-14 Status Documentation Refresh

Scope:

- Updated technical debt status for API key authorization, Dashboard, Docker Compose API service, and Auth.
- Updated roadmap Phase 1 and Phase 2 deliverable status.

Commands:

```bash
npm run typecheck
```

Results:

- Typecheck passed.

## 2026-05-14 SDK Usage Guide

Scope:

- Expanded JavaScript SDK README.
- Added examples for runtime client setup, API keys, Auth, Database, Storage, and AI schema prompt.
- Linked SDK guide from root README.

Commands:

```bash
npm run typecheck
```

Results:

- Typecheck passed.

## 2026-05-14 Dashboard Empty And Guard States

Scope:

- Empty states for API keys, Auth users, Auth audit logs, Database tables, and Storage buckets.
- Project/API-key prerequisite button disabling for Auth config, Database, and Storage actions.
- Informational notices for actions attempted before selecting a project or providing a runtime key.

Commands:

```bash
npm run typecheck
npm test
npm run build
```

Results:

- Typecheck passed.
- Tests passed.
- Build passed.

## 2026-05-14 Auth Audit Logging

Scope:

- Auth audit log control-plane table.
- Audit writes for config updates, signup, signin, signin failure, refresh, refresh failure, signout, and user status changes.
- `GET /v0/projects/:projectId/auth/audit-logs`.
- SDK `listAuthAuditLogs`.
- Dashboard Auth audit log panel.
- Smoke test audit-log read coverage.

Commands:

```bash
npm run typecheck
npm test
npm run test:smoke
npm run build
```

Results:

- Typecheck passed.
- Tests passed.
- Smoke skipped cleanly because the API is not running.
- Build passed.

## 2026-05-25 Self Summary And Perfect Upgrade Pass

Scope:

- Added `docs/product/2026-05-25-basevora-perfect-upgrade-brief.md` with the current self-summary, honest weak points, definition of "best", upgrade pillars, and 30/60/90 roadmap.
- Updated public and console copy from founder-led pilot wording to public self-serve plus team commercial launch wording.
- Updated competitive gap and AI relay/free-tier docs to match the implemented platform-account, project-ownership, AI relay, usage ledger, and free-quota state.
- Cleaned first-user invite and lead follow-up wording so it no longer says public signup is unavailable.
- Deployed the Dashboard and public-site copy to production.

Commands:

```bash
npm run typecheck --workspace @lingbase/dashboard
npm run build --workspace @lingbase/dashboard
docker compose --env-file infra/production/.env.production -f infra/production/docker-compose.yml build dashboard
docker compose --env-file infra/production/.env.production -f infra/production/docker-compose.yml up -d dashboard nginx
docker exec lingbase-nginx nginx -t
docker exec lingbase-nginx nginx -s reload
```

Results:

- Dashboard typecheck passed.
- Dashboard build passed.
- Production Dashboard image rebuilt and restarted.
- Nginx configuration test passed and Nginx reloaded.
- `https://basevora.tokenaicloud.com/api/health` returned 200.
- `https://basevora.tokenaicloud.com/site/` returned 200 and no longer contains `Founder-led pilot`.
- `https://basevora.tokenaicloud.com/` returned 200 and shows public registration copy.
