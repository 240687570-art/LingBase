# Builder Starter Demo Script

Purpose:

- Show an AI app builder how LingBase creates a usable backend loop quickly.
- Keep the demo grounded in implemented V0 behavior.
- Avoid public pricing, compliance, or hosted SaaS promises.

Audience:

- Solo AI app builders.
- Small product teams prototyping AI tools.
- Developers comparing Supabase-like workflows for China-friendly delivery.

## Demo Story

LingBase gives a builder the minimum backend foundation for an AI app:

1. Create a project.
2. Generate a project API key.
3. Configure Auth.
4. Create an app table.
5. Store object metadata and signed storage URLs.
6. Use the JavaScript SDK.
7. Generate an AI schema prompt.

For China app template demos, use `docs/growth/template-walkthrough.md` as the focused talk track from template selection to generated tables, seeded demo data, and SDK next steps.

For repeatable operator verification of generated template rows, use `docs/operations/template-row-preview-smoke.md` or run:

```bash
npm run test:template-preview
```

## 10-minute Flow

### 0:00 Opening

Say:

LingBase is an AI-native backend foundation for Chinese developers and teams that want a fast local backend loop, private deployment path, and AI-assisted operations.

Show:

- Dashboard Quickstart.
- API health state.
- AI Control console.

### 1:00 Project And API Key

Show:

- Create a project.
- Generate an API key.
- Copy project ID and raw key once.

Call out:

- Raw API keys are shown once.
- Stored API keys are hashed.
- Project-scoped API keys protect privileged routes.

### 2:30 Auth

Show:

- Email/password signup.
- Signin.
- Session refresh.
- Auth user list.
- Email verification or password reset request in local mode.

Call out:

- Local development can return test tokens.
- Production should disable token return and use configured delivery.
- Signed webhook delivery can connect to customer notification gateways.

### 4:30 Database

Show:

- Create an `app_todos` table.
- Insert a row.
- List rows through the Dashboard.
- For a customer-facing template demo, switch to `AI 建表`, choose a China app template, and create its starter tables.
- Confirm the Database panel highlights the template first table and shows preview rows.

Call out:

- App tables are guarded with safe names and column types.
- The SDK query shape matches backend routes.
- Template creation is idempotent for safer repeated demos.

### 6:00 Storage

Show:

- Create a bucket.
- Create signed upload and download URL metadata.
- Confirm object metadata after upload.

Call out:

- MinIO/S3-compatible provider exists.
- Full object upload verification needs Docker or MinIO running.

### 7:30 SDK

Show a short JavaScript snippet:

```ts
import { createClient } from "@lingbase/sdk-js";

const lingbase = createClient({
  baseUrl: "http://localhost:4300",
  apiKey: process.env.LINGBASE_API_KEY
});

const projects = await lingbase.listProjects();
```

Call out:

- SDK is the fastest handoff for app builders.
- Auth, Database, Storage, Runtime, and AI schema helper methods exist.

### 8:30 AI Schema Prompt

Show:

- AI Builder panel.
- Generate schema prompt from app idea.

Call out:

- The goal is not to replace engineering judgment.
- The helper turns product intent into safer structured backend planning.

### 9:30 Close

Say:

This V0 is ready for local demos and builder onboarding. Private deployment and production provider setup are tracked separately in AI Control because they need Docker verification, provider choice, and founder approval.

## Demo Guardrails

- Do not promise public hosted availability yet.
- Do not promise final pricing.
- Do not claim compliance readiness.
- Do not claim Docker E2E is complete until Docker verification runs.
- Do not expose secrets in recorded material.

## Follow-up CTA Draft

Use this for private conversations:

If you are building an AI app and want a fast backend loop that can later move toward private deployment, LingBase is ready for a local walkthrough. The next useful feedback is where your current backend setup slows you down: Auth, data tables, storage, notification delivery, or deployment handover.
