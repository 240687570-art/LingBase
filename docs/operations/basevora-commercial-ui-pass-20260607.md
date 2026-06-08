# Basevora Commercial UI Pass 2026-06-07

## Scope

- Surface: Dashboard authenticated product console.
- Register: product UI, not marketing site.
- User target: Chinese non-technical customers who need to create, test, and hand off an AI product without understanding API, database, or deployment terms first.

## Changes

- Renamed top-level navigation from technical labels to task labels:
  - `项目概览` -> `工作台`
  - `使用教程` -> `新手教程`
  - `API 文档` -> `接入代码`
  - `开发工坊` -> `AI 写页面`
  - `开始接入` -> `上线向导`
  - `API 密钥` -> `项目密钥`
  - `数据表` -> `业务数据`
  - `用户认证` -> `用户登录`
  - `文件存储` -> `文件上传`
  - `AI 建表` -> `数据模板`
  - `账单支付` -> `收款`
  - `项目设置` -> `设置`
- Replaced visible English section labels in the beginner path with Chinese task labels.
- Changed onboarding and overview copy to refer to `项目密钥`, `服务端凭证`, `接入代码`, `数据模板`, and `收款`.
- Updated data-template guidance so ordinary users start from business scenarios instead of database terminology.
- Reworked `AI 写页面` into a chat-style development entry:
  - Users describe the page in natural Chinese instead of filling an engineering-only form.
  - Suggested prompts cover member admin, AI customer service, file upload, and payment pages.
  - The panel now explains the full AI development chain: requirement breakdown, page plan, server proxy, frontend skeleton, sandbox verification, writeback audit, and release package.
  - The existing Forge task pack, sandbox, writeback, and release-package capabilities remain available below the conversational entry.
- Added true Forge conversation context:
  - `CreateForgeRunInput` now accepts multi-turn conversation messages.
  - Forge runs persist a normalized conversation summary, clarification questions, and implementation assumptions.
  - Task packs include the conversation context, so sandbox, history, and handoff can trace the original user request.
  - AI Relay planning prompts receive the conversation context before generating file plans, patch drafts, and verification guidance.
- Added controlled repository context reading:
  - Forge creation reads safe source context from the configured repository root.
  - The reader includes `package.json` scripts and a limited set of relevant source/style/API files.
  - It blocks `.env`, secrets, `node_modules`, build outputs, `.git`, and unsafe relative paths.
  - Task packs and AI planning prompts now include repository context, so generated plans are grounded in real project files.
- Added Codex-style patch review board:
  - After a Forge run is generated, users immediately see file count, risk level, verification command count, and repository context status.
  - Patch cards show per-file path, risk, summary, and copyable diff before users run sandbox checks.
  - The review board keeps sandbox execution visible next to the generated changes, instead of burying it in the long task pack.
- Upgraded sandbox verification into a user-readable review:
  - The sandbox result now shows overall status, file patch status, command status, and the execution mode in Chinese.
  - Failed patches and commands produce direct next-step guidance so non-technical users know whether to rerun, ask AI to fix, or wait for Admin writeback.
  - File and command results are separated, with copyable command actions and a copyable review report for handoff.
- Added one-click AI repair for sandbox failures:
  - When a sandbox run has rejected patches, failed commands, or blocked commands, users can click `让 AI 修复`.
  - The repair task carries the original objective, sandbox status, failed files, failed commands, exit codes, output previews, and log paths into the next Forge run.
  - This removes the need for ordinary users to manually copy terminal logs before asking AI for the next patch.
- Page-structured the release package:
  - Release handoff now starts with plain-language delivery steps before showing Git commands.
  - Users can see changed file count, verification count, risk count, rollback readiness, owner roles, and the next release action.
  - Developer-facing commit, PR, command, checklist, and rollback details remain copyable below the user-readable summary.
- Started commercial UI quality uplift:
  - Reduced decorative background noise and tightened the product-console visual system.
  - Reworked login/register copy from account mechanics to the product outcome: moving an AI product toward handoff.
  - Refined the overview hero, account panel, proof cards, spacing, shadows, and status hierarchy for a more mature product feel.
- Kept developer-facing terms where required in code snippets and internal controls.

## Verification Plan

- Run Dashboard typecheck.
- Run Dashboard production build.
- Run whitespace diff check.
- Open Dashboard in browser and verify the ordinary user first screen, navigation, and core panels do not show confusing trial/internal language.

## Remaining Commercial Risks

- `PRODUCT.md` and `DESIGN.md` were added on 2026-06-07 so employees and AI agents share one product/design standard.
- Some operator-only/internal copy still contains technical terms such as API Key, runtime, sandbox, and development workshop. That is acceptable only behind internal operator gates.
- The public domain `basevora.com` still needs DNS and ICP progress after the existing Alibaba Cloud filing order is released.
