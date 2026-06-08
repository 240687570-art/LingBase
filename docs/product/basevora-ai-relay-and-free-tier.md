# Basevora AI Relay And Free Tier Policy

## Decision

Basevora Hosted should use a managed AI relay by default. Free and standard hosted projects must call model APIs through the Basevora relay, not through customer-provided browser-side keys.

Private deployment and enterprise managed plans can be exceptions. They may use Basevora relay, customer-owned model credentials, or a hybrid route when the contract, compliance boundary, and support scope are explicit.

## Why This Matters

The weak point against Supabase/Firebase/Appwrite is not just missing features. They already have trust, docs, templates, scale, and a developer habit loop.

Basevora's sharper wedge is:

- China-ready backend pieces in one console: Auth, SMS, email, OSS, database, API keys, SDK, and operations checks.
- AI product development workflow: schema, templates, handoff material, and launch readiness.
- Managed AI routing: users do not need to learn provider accounts, quota, upstream compatibility, or key safety before building.

The relay turns AI calls into a platform control point: usage metering, abuse prevention, billing, support debugging, and future marketplace packaging.

## Hosted SaaS Rule

For Basevora Hosted:

- Ordinary users get the first 2 projects free.
- Free projects must use Basevora-managed AI relay.
- Free projects should have monthly AI usage quota and rate limits before public signup opens.
- AI relay API keys must never be exposed to the browser or SDK consumer.
- Model calls should be logged as metered usage without storing full sensitive prompts by default.
- Paid upgrades increase project count, usage quota, team seats, support level, and deployment options.

## Private Deployment Rule

For private deployment:

- Do not force Basevora relay unless the customer wants managed AI spend and model routing.
- Customer-owned provider credentials are allowed when the customer owns compliance and billing.
- Basevora-managed relay can be priced as an add-on because it creates ongoing operating cost and support responsibility.

## Technical Enforcement Status

The platform now has platform accounts, Dashboard sessions, project ownership, project API keys, Auth, Storage, SMS/email integrations, AI relay, usage ledger, and production operations. The "2 free projects per ordinary user" rule can be enforced around account-owned projects.

Current enforcement map:

- `platform_accounts`: Basevora console users. Implemented.
- `platform_sessions`: login sessions for the Basevora console. Implemented.
- `projects.owner_account_id`: project ownership. Implemented.
- `project_plan_entitlements`: free, paid, private, enterprise limits. Partially implemented; still needs full order-to-entitlement activation.
- `ai_relay_requests`: usage ledger with project, account, provider, token estimate, status, and latency. Implemented.
- `project_usage_rollups`: daily/monthly usage summaries for billing and abuse checks. Needed next for customer-visible usage.

## Environment Boundary

The API now has these non-secret configuration switches:

- `AI_RELAY_PROVIDER=none|tokenai`
- `AI_RELAY_BASE_URL=...`
- `AI_RELAY_API_KEY=...`
- `AI_RELAY_MODEL=...`
- `AI_RELAY_REQUIRED_FOR_HOSTED=true|false`
- `AI_RELAY_RATE_LIMIT_MAX=20`
- `AI_RELAY_RATE_LIMIT_WINDOW_MS=60000`
- `AI_RELAY_FREE_MONTHLY_TOKEN_LIMIT=100000`
- `FREE_PROJECT_LIMIT=2`

When hosted enforcement is enabled, production validation must fail unless the AI relay provider, base URL, and API key are present.

## Developer-Facing Endpoint

Hosted apps should call Basevora instead of calling TokenAI directly:

```http
POST /v0/projects/{projectId}/ai/chat/completions
Authorization: Bearer {project_api_key}
Content-Type: application/json
```

The request body follows the OpenAI-compatible chat completions shape:

```json
{
  "messages": [
    { "role": "user", "content": "Write a welcome message." }
  ]
}
```

Basevora injects the server-side relay key and forwards the request to the configured upstream endpoint. Streaming is intentionally blocked until the relay can meter, timeout, and audit streaming responses safely.

The first production guardrail is a per-project and per-IP AI relay limit. The default is 20 chat completion requests per 60 seconds.

The second guardrail is a free-account monthly token estimate cap. The default is 100,000 estimated tokens per free account per calendar month. Free accounts are blocked with `402` before Basevora calls the upstream AI relay when the account is already over quota or the current request would exceed the quota. Paid, private, and enterprise accounts are not blocked by this free-tier cap.

Usage can be inspected per project:

```http
GET /v0/projects/{projectId}/ai/usage?limit=50
Authorization: Bearer {project_api_key}
```

The usage ledger stores status, upstream HTTP status, latency, model, and token estimates. It intentionally does not store full prompt or completion text by default.

## Recommended Rollout

1. Keep private deployment flexible and sell it as paid pilot work.
2. Add platform account login for the Basevora console. Done.
3. Add project ownership and free project limit. Done.
4. Add AI relay endpoint with TokenAI-compatible upstream routing. Done.
5. Add usage ledger. Done.
6. Add monthly free quota. Done.
7. Add paid entitlements. In progress.
8. Enable `AI_RELAY_REQUIRED_FOR_HOSTED=true` only after paid entitlements and public abuse limits pass.
9. Publicly describe the free plan as "2 projects free, managed AI relay included within fair-use quota".

## Open Inputs

- Default model list and fallback model.
- Free monthly token or RMB credit limit.
- Whether paid hosted users can bring their own provider key.
