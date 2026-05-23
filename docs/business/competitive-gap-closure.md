# Competitive Gap Closure

## Current Weak Points

Basevora is now usable for a founder-led production pilot, but it is not yet a broad self-serve Supabase replacement.

The main gaps are:

- No Basevora console account system yet, so projects are not owned by platform users.
- No free/paid plan enforcement.
- No usage metering for AI calls, SMS, storage, database rows, or bandwidth.
- No billing, invoice, refund, and failed-payment workflow.
- No realtime subscriptions.
- No row-level permission policy UI.
- No serverless functions or webhook job runner.
- No public docs site with full SDK examples.
- No template marketplace or one-click AI app starter flow.

## Stronger Positioning

Do not fight Supabase head-on as a cheaper database dashboard.

Position Basevora as:

> A China-ready backend and AI delivery console for teams building AI products.

This makes the product easier to sell because buyers feel the pain around China SMS, email, OSS, deployment, AI provider routing, launch handoff, and operations more sharply than they feel generic database feature differences.

## Paid Wedge

The first commercial wedge should remain paid pilot and private delivery:

- Founder or small team building an AI product.
- Needs Auth, SMS, file upload, database, API keys, and an AI app backend quickly.
- Wants someone to help ship the backend and deployment, not only rent infrastructure.

The hosted SaaS wedge can come after platform accounts, project limits, metering, and AI relay are enforced.

## AI Relay Business Rule

Hosted users should use Basevora's AI relay by default.

Reasons:

- Reduces setup work for non-technical users.
- Lets Basevora meter usage and prevent free-tier abuse.
- Keeps upstream keys out of the browser.
- Creates margin if TokenAI procurement is cheaper than retail usage.
- Makes support easier because Basevora sees request status and provider failures.

Exception:

- Enterprise and private deployment customers can bring their own keys when they own provider billing and compliance.

## Free Tier Draft

Free hosted plan:

- 2 active projects.
- Basevora-managed AI relay required.
- Fair-use AI quota to be finalized before public signup.
- Email/SMS quotas to be limited and abuse-checked.
- Community/self-serve support only.

Paid hosted plan:

- More projects.
- Higher AI/SMS/storage limits.
- Team collaboration.
- Priority support.
- Optional BYOK if it does not weaken billing and support.

Private deployment:

- Annual or pilot pricing.
- Customer cloud account.
- Customer-owned keys by default, Basevora relay optional.

## Next Build Order

1. Platform accounts and Dashboard login.
2. Project ownership and plan entitlement table.
3. AI relay endpoint with TokenAI-compatible upstream.
4. Usage ledger and monthly rollups.
5. Free plan enforcement: 2 active projects per account.
6. Billing and upgrade path.
7. Realtime, RLS policy UI, functions, and public docs.

## Founder Inputs Needed Later

- TokenAI API base URL and key.
- Free quota amount.
- Paid hosted price.
- Whether BYOK is allowed for paid hosted users.
- Legal terms for AI relay data handling.
