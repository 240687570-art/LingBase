# China App Template Walkthrough

Purpose:

- Show a founder, product manager, or integrator how LingBase turns a Chinese business scenario into a runnable backend starter.
- Keep the walkthrough grounded in local Dashboard behavior.
- Avoid pricing, SLA, public SaaS, or compliance promises.

Audience:

- AI app builders who need a backend quickly.
- System integrators preparing customer demos.
- Product teams validating mini-program, private commerce, ticketing, or AI knowledge-base ideas.

## Demo Path

### 1. Start From A Business Scenario

Open the Dashboard and choose `AI 建表`.

Say:

LingBase starts from Chinese business scenarios, not from abstract database tables. The template already explains buyer pain, a demo story, and the handover note so a non-engineering stakeholder can understand why this backend exists.

Show:

- `小程序会员`
- `私域电商`
- `企业工单`
- `知识库助手`

### 2. Explain The Use-Case Card

For the selected template, walk through:

- Buyer pain: what customer problem this starter solves.
- Demo story: the shortest live path to prove value.
- Handover note: which real customer projects this starter can become.

Suggested script:

This card is what we use with the customer. It turns the backend from a table list into a business conversation: why the customer cares, what we can show in five minutes, and what the delivery team can build next.

### 3. Create The Starter Tables

Click `创建模板表`.

Say:

LingBase creates the backend starter tables and prepares demo data. The creation flow is idempotent, so repeated demos do not fail just because the tables already exist.

Show:

- The template table list.
- The seed data note.
- The success notice after creation.

### 4. Inspect The Generated Backend

Open the `数据表` panel.

Confirm the row preview smoke path:

- The guided callout names the first table for the selected template.
- The first table is highlighted.
- The row preview heading shows the same table name.
- Clicking `预览` on another generated table switches the preview area.

Show at least two generated tables for the chosen template:

- 小程序会员: `app_members`, `app_member_orders`
- 私域电商: `app_customers`, `app_commerce_orders`
- 企业工单: `app_companies`, `app_tickets`
- 知识库助手: `app_knowledge_docs`, `app_ai_questions`

Say:

The customer sees a concrete backend surface: tables, columns, and sample rows. Developers can continue from here through the Dashboard or SDK.

### 5. Hand Off To SDK Next Steps

Open `API 密钥`, confirm the project has a verified API key, then show this SDK shape:

```ts
import { createClient } from "@lingbase/sdk-js";

const lingbase = createClient({
  baseUrl: "http://localhost:4300",
  apiKey: process.env.LINGBASE_API_KEY
});

const rows = await lingbase
  .from("PROJECT_ID", "app_members")
  .select({ limit: 10 });
```

For other templates, replace `app_members` with one generated table name.

Template-specific first SDK queries:

- 小程序会员: query `app_members` for the member center or CRM first screen.
- 私域电商: query `app_commerce_orders` for the order dashboard first screen.
- 企业工单: query `app_tickets` for the service desk or customer-success first screen.
- 知识库助手: query `app_ai_questions` for the AI support quality and handoff first screen.

Say:

The handoff is practical: choose a business template, create backend tables, verify sample data, then let the app or AI coding tool call the SDK.

For repeatable operator verification, use `docs/operations/template-row-preview-smoke.md`.

## Template-Specific Talk Tracks

### 小程序会员

- Pain: member, points, orders, and coupons are scattered across tools.
- Demo: create member, add order, show points change, explain coupon redemption.
- Next build: mini-program member center, store staff console, CRM follow-up.

### 私域电商

- Pain: WeChat customer source, payment status, and commission settlement are hard to reconcile.
- Demo: create customer, product, order, and commission record.
- Next build: private commerce admin, promoter dashboard, after-sales workflow.

### 企业工单

- Pain: enterprise customer issues live in group chats and are hard to track.
- Demo: create company, create high-priority ticket, add comments, show SLA risk.
- Next build: customer success console, implementation handover, service desk.

### 知识库助手

- Pain: knowledge documents, AI answers, source hits, feedback, and human handoff are not tracked together.
- Demo: import doc, split chunks, record AI answer, create handoff.
- Next build: AI customer service, internal knowledge assistant, after-sales bot.

## Guardrails

- Do not promise hosted production readiness.
- Do not promise compliance approval, ICP completion, or SLA.
- Do not expose real API keys in recordings.
- Do not claim Docker E2E is complete until Docker verification runs.
- Keep this positioned as a local V0 demo and private-deployment-ready direction.

## Follow-Up Questions

- Which template is closest to the customer's first use case?
- Does the customer need mini-program, web app, or internal admin first?
- Which generated table should be connected to the first frontend screen?
- Does the customer need private deployment, or is this only a local prototype today?
- Which notification provider, storage provider, or AI model provider will the customer require later?
