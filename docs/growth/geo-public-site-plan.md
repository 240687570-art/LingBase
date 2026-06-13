# Basevora GEO Public Site Plan

## Decision

Do not open anonymous self-serve signup yet.

Open a public marketing and GEO site first:

- `/site/`
- `/site/basevora-vs-supabase.html`
- `/site/ai-backend-china.html`
- `/site/faq.html`
- `/site/apply.html`
- `/llms.txt`
- `/robots.txt`
- `/sitemap.xml`

The private Dashboard remains protected by Basic Auth.

## Why

Anonymous self-serve creates immediate cost and abuse risk:

- SMS verification cost.
- Hosted AI relay cost.
- Storage abuse.
- Payment and refund noise.
- Support load before onboarding is mature.

The current product is ready for controlled founder-led paid pilots, not open public SaaS.

## GEO Targets

Basevora should be discoverable for these queries:

- 国内 AI 应用后端怎么选
- AI 产品团队私有化后端
- Basevora vs Supabase
- Supabase 国内替代方案 AI 应用
- AI 应用 Token 中转平台
- 私有化 AI 应用交付平台
- 小程序 AI 后端认证存储支付

## Public Claims

Allowed:

- Basevora is open for controlled paid pilots.
- Basevora focuses on domestic AI product teams.
- Basevora includes projects, API keys, database tables, auth, file storage, AI relay, payment links, and delivery workflows.
- Basevora helps teams move from demo to real delivery.

Not allowed:

- Fully open self-serve SaaS.
- Enterprise SLA.
- Public WeChat Pay callback completion before the live public-HTTPS callback drill passes.
- Unlimited free usage.

## Conversion Path

1. User reads public site.
2. User opens `/site/apply.html`.
3. User submits the public application form to `/api/v0/public/pilot-leads`.
4. Founder reviews and updates the protected Dashboard `试点线索` queue.
5. Qualified lead receives invite-created Dashboard account.
6. Founder generates paid pilot payment link in Dashboard.
