# Basevora Product Context

Updated: 2026-06-07

## Register

product

## Product

Basevora is a Chinese AI product workspace for building, testing, and handing over real business applications. It combines project setup, server keys, business data, user login, file upload, AI relay, payment readiness, launch checks, and AI-assisted page development in one commercial console.

The product is not a public marketing site first. The primary surface is an authenticated product console for people who need to get an AI business product working.

## Users

- Non-technical founders and operators in China who want to build and launch a small AI product or business app.
- Small teams that have a real customer project, delivery deadline, or commercial validation goal.
- Developers or AI agents who need a controlled backend, project keys, data tables, auth, storage, AI relay, and launch checklist.
- Internal Basevora operators who open accounts, check production readiness, handle customer projects, and review writeback or release records.

## User Reality

Most ordinary users do not understand API keys, databases, auth, object storage, AI relay, sandbox, patch, runtime, or deployment vocabulary. They should not need to understand those terms before they can make progress.

The product should translate engineering actions into business tasks:

- `API key` becomes `项目密钥` or `服务端凭证`.
- `database` becomes `业务数据`.
- `auth` becomes `用户登录`.
- `storage` becomes `文件上传`.
- `AI relay` becomes `AI 中转`.
- `Forge` becomes `AI 写页面`.
- `sandbox` is allowed inside AI writing flows, but must be paired with plain-language status and next actions.

## Product Promise

Basevora helps users move from idea or demo to a real, testable, commercial-ready application path.

It should feel like:

- Say what you want to build.
- Basevora creates the project path.
- Basevora shows what is ready, what is missing, and what to do next.
- AI can prepare pages and code changes, but risky actions remain reviewable and controlled.
- Launch and handoff are documented, not improvised.

## Current Commercial State

Basevora is open for account registration and internal/customer testing. It should be treated as commercial console work, not public traffic promotion.

Current production domain:

- `https://basevora.tokenaicloud.com`

Public positioning:

- Do not call the product `Codex`.
- Customer-facing AI coding capability is `Basevora Forge` internally, shown in UI as `AI 写页面`.
- It is acceptable to say Forge is being built toward a Codex-class AI coding workflow.
- Do not claim full Codex parity until model-driven patch generation, isolated execution, verified writeback, PR/review handoff, and audit records are all enabled and tested in production.
- In the customer UI, describe the current state as a reviewable AI coding workflow: page plan, patch preview, sandbox review, repair loop, controlled writeback, and release handoff. Do not present it as fully autonomous code-to-production.

## Core Capabilities

- Account registration and login.
- Project creation and project selection.
- Project keys and server credential handoff.
- Business data tables and Chinese scenario templates.
- User login/auth setup.
- File upload/storage setup.
- AI relay for server-side model calls.
- Payment readiness and checkout guidance.
- Launch readiness checks and commercial approval gates.
- AI page writing:
  - Chat-style requirement intake.
  - Suggested business page prompts.
  - Task pack generation.
  - Repository context reading.
  - Patch review board.
  - Sandbox verification review.
  - One-click AI repair for failed sandbox checks.
  - Controlled writeback and release package foundations.

## Product Principles

1. Ordinary users start from outcomes, not infrastructure.
2. Every major screen must answer: what is this, is it ready, what should I do next?
3. Risky engineering actions must be reviewable before execution.
4. The product should avoid demo, trial, pilot, internal, or test wording in ordinary user paths.
5. Technical vocabulary can appear in code snippets, admin-only panels, logs, and developer handoff areas, but it should not be the first thing a normal user sees.
6. AI should act like a careful product engineer: explain assumptions, show file changes, run checks, expose failures, and keep an audit trail.
7. Commercial readiness matters more than feature spectacle.

## Navigation Standard

Customer-visible navigation should use task labels:

- 工作台
- 新手教程
- 接入代码
- AI 写页面
- 上线向导
- 项目密钥
- 业务数据
- 用户登录
- 文件上传
- 数据模板
- 收款
- 设置

Internal/operator-only entries must stay hidden from ordinary users unless role-gated:

- 客户跟进
- 运营控制台
- 商用线索
- AI 总控台
- Runtime/debug/admin-only diagnostics

## AI Writing Standard

`AI 写页面` should feel conversational, but still professional and controlled.

Required loop:

1. User describes the page in plain Chinese.
2. Basevora turns it into a concrete task pack.
3. User sees a code change preview before execution.
4. Sandbox review explains file results and command results.
5. Failed checks can be sent back to AI for repair.
6. Real repository writeback requires policy, permissions, and clear review.
7. Release package explains commit, PR, verification, risks, and rollback.

The first screen of `AI 写页面` must explain the capability boundary in plain language:

- It can prepare code plans, patch previews, verification steps, and handoff packages.
- It is still moving toward a full AI coding loop.
- It cannot yet promise one-sentence automatic coding, testing, commit, and production launch.

## Tone

Plain, direct, calm Chinese. The product should sound like a capable delivery lead sitting next to the user.

Use:

- `下一步`
- `已就绪`
- `需要补齐`
- `先完成这个`
- `可继续验证`
- `管理员确认后写入`

Avoid:

- Empty hype.
- Overclaiming autonomy.
- Unexplained English labels.
- Scary technical errors without recovery action.
- Public claims that imply fully autonomous code execution or guaranteed launch.

## Commercial Boundaries

Basevora can help users launch and test real products, but it should not imply:

- ICP filing is automatically completed.
- Payment provider compliance is guaranteed.
- WeChat mini program submission is included by default.
- Customer production code is rewritten without review.
- AI-generated patches are safe without sandbox and human approval.

## Success Metric

A non-technical user should be able to log in, create or choose a project, understand the core workspace, ask AI to prepare a page, see what will change, run a validation path, and know the next commercial launch step without needing a developer to explain the interface.
