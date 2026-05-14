# Automation Notes

## Current Mode

LingBase uses a Codex heartbeat automation named `LingBase 自动推进`.

The heartbeat is a scheduled continuation mechanism, not a permanently running background worker. When it fires, it returns to this project thread, checks local state, chooses a safe next task, verifies it, and reports the result.

The Dashboard also includes an `AI Control` console. It is the product-facing control surface for this operating model: AI staff roles, execution queue, runtime safety posture, human approval gates, and the manual continuation command are visible in one place.

The API exposes this same non-secret operating state at `GET /v0/automation/status`, and the Dashboard uses it when the API is available. The response includes recent run summaries so the founder can inspect completed automation work without reading git logs first. The manual continuation command is `continue-lingbase-work`, which is stable across locale and terminal encodings.

Approval requests are structured separately from the general approval gates. They show the exact blocked action, priority, and reason so the founder can decide what to unlock next.

Capabilities are also structured. They mark what AI staff can run autonomously, what requires founder approval, and what is blocked by local environment constraints.

The `health` summary rolls those lists into quick operating metrics: available capabilities, approval requests, blocked items, and recent runs.

Service checks summarize the local operating surface, including API, Postgres, Storage, Auth delivery, and Docker availability. Each service check includes a next action so blocked or warning states point to a concrete unlock step.

Operating playbooks define repeatable AI staff routines for local development, Docker end-to-end verification, delivery provider onboarding, and launch operations drafting. They are intentionally non-secret and visible in the Dashboard so a future account, AI worker, or human operator can continue the project without reconstructing the process from chat history.

Launch readiness items track what is ready for a China-market V0 and what still needs founder approval. The current checklist covers the local product loop, private deployment package, email/SMS delivery, China compliance decisions, and docs handover.

Deployment profiles compare local demo, customer private deployment, China-cloud managed deployment, and public SaaS launch paths. This keeps delivery strategy visible without needing cloud credentials or commercial commitments in the repository.

Customer segments connect automation work to market demand. The current segments are AI app builders, private-deployment SMEs, system integrators, and public SaaS users, each with a pain, promise, status, and next action.

Offer packages translate those segments into commercial drafts. They make it clear which packages are ready for demo copy, which need founder pricing approval, and which remain blocked until compliance, billing, or production operations exist.

Go-to-market actions break offer packages into executable operating work such as builder demos, private deployment discovery, partner enablement, pilot quote preparation, and later public SaaS launch work.

Sales assets identify draftable materials for those actions: demo scripts, discovery questionnaires, partner kit outlines, quote outlines, and launch briefs. Assets that imply pricing, SLA, compliance, or public claims remain approval-gated.

## What AI Employees Can Do Autonomously

- Inspect the local repository state.
- Implement scoped backend, dashboard, SDK, documentation, and operations improvements.
- Run available local checks.
- Commit completed work with clear messages.
- Update handover and verification notes.
- Keep the `AI Control` console aligned with the real operating model.

## What Still Needs Human Leadership

- Cloud provider account creation.
- Paid API/service purchases.
- Domain, ICP, SMS signature, and email sender approvals.
- Production secrets and API keys.
- Public launch positioning and pricing commitments.
- Destructive production data operations.

## Operating Rule

If a task can be completed safely on local files and verified locally, AI employees can execute it without waiting for review. If a task needs credentials, money, legal/compliance choices, or production access, AI employees should stop and ask the project leader.
