# Competitive Gap Closure

## Current Position

Basevora is ready for controlled commercial testing with confirmed customers. It supports platform accounts, project ownership, project API keys, Auth, database tables, OSS-backed storage, hosted AI relay, usage guardrails, SMS/email integrations, and payment-link based commercial entry.

It should not be described as a full Supabase replacement or an open self-serve SaaS.

Sharper category:

> A China-ready backend and AI delivery console for teams building AI products.

## Remaining Weak Points

- Order-to-plan activation after payment still needs a stronger automated lifecycle.
- Usage metering is strong for AI relay, but SMS, storage, database rows, file bandwidth, and project activity still need customer-visible rollups.
- Billing still needs invoice, refund, failed-payment, manual adjustment, and customer-visible order history workflows.
- Realtime subscriptions are not shipped.
- Row-level permission policy UI is not shipped.
- Serverless functions, scheduled jobs, and webhook job runner are not shipped.
- Public docs need fuller SDK examples, cURL recipes, mini-program examples, and copy-ready troubleshooting.
- Template marketplace and one-click AI app starter flow are not shipped.
- Team collaboration needs member invites, RBAC, scoped API keys, and audit logs.

## Stronger Positioning

Do not fight Supabase head-on as a cheaper database dashboard.

Position Basevora as:

> A China-ready backend and AI delivery console for teams building AI products.

This makes the product easier to sell because buyers feel the pain around China SMS, email, OSS, deployment, AI provider routing, launch handoff, and operations more sharply than they feel generic database feature differences.

## Commercial Wedge

The current wedge is controlled commercial delivery for real customer projects:

- Confirmed customers receive owner-opened accounts.
- One real project validates Auth, SMS/email, file upload, database tables, API keys, AI relay, payment links, and launch handover.
- Private deployment remains a higher-ticket option when the customer needs their own cloud account, provider keys, data boundary, or delivery support.

## AI Relay Business Rule

Hosted users should use Basevora's AI relay by default.

Reasons:

- Reduces setup work for non-technical users.
- Lets Basevora meter usage and prevent abuse.
- Keeps upstream keys out of the browser.
- Creates margin if TokenAI procurement is cheaper than retail usage.
- Makes support easier because Basevora sees request status and provider failures.

Exception:

- Enterprise and private deployment customers can bring their own keys when they own provider billing and compliance.

## Later Hosted Plan Draft

Do not advertise this externally yet.

- Individual hosted plan: limited projects, Basevora-managed AI relay, fair-use quota, community/self-serve support.
- Team hosted plan: more projects, higher AI/SMS/storage limits, team collaboration, priority support.
- Private deployment: annual or project-based pricing, customer cloud account, customer-owned keys by default.

## Next Build Order

1. Complete order-to-entitlement activation after payment.
2. Add customer-visible usage rollups for AI, SMS, storage, database rows, file bandwidth, and project activity.
3. Upgrade first-run onboarding: guided checklist, sample project, copy-ready code, and no blank screens.
4. Add team members, RBAC, scoped API keys, and audit logs.
5. Add public docs with SDK examples, cURL recipes, mini-program examples, and troubleshooting.
6. Add template starters for knowledge base, customer service, order assistant, internal report, and mini-program backend.
7. Add realtime, RLS policy UI, functions, scheduled jobs, and webhook runner.
