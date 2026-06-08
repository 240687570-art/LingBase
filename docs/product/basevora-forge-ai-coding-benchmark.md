# Basevora Forge AI coding benchmark

Updated: 2026-06-07

## Positioning

Basevora must not use `Codex` as a product feature name. The customer-facing capability is **Basevora Forge**.

The internal benchmark is `Codex-class AI coding loop`: understand a repository task, produce a reviewable plan, generate a patch, run it in isolation, verify commands, then hand over an auditable release package.

## Commercial wording

Allowed:

- Basevora Forge is being built toward a Codex-class AI coding workflow.
- Forge can prepare task packs, file plans, patch drafts, sandbox preflight reports, writeback policy checks, and release handoff records.
- Automatic repository writeback is only available when the isolated runner, allowed paths, required commands, branch policy, and admin approval are configured.

Not allowed:

- Do not say Basevora is Codex.
- Do not say Forge has reached Codex parity until model-driven patch generation, isolated execution, verified writeback, PR/review handoff, and audit records are all enabled and tested in production.
- Do not expose internal Codex/development screenshots or test routes to customers.

## Current capability matrix

The canonical runtime signal is `/v0/runtime/status` -> `forgeRunner.capabilityBenchmark`.

Statuses:

- `ready`: available in the current runtime.
- `partial`: usable as a controlled internal step, but not enough for open customer self-service.
- `blocked`: should not be sold or exposed as autonomous behavior.
- `planned`: documented roadmap only.

Runtime levels:

- `preflight`: task pack, plan, sandbox report, and audit foundations exist, but production cannot run or write patches automatically.
- `sandboxed`: isolated runner is enabled, but writeback/approval is not fully commercial-ready.
- `writeback-ready`: isolated runner plus writeback policy are ready; next target is PR/review automation and queueing.

## Current engineering status

- AI Relay now optionally enhances Forge task packs, file plans, patch drafts, and verification wording.
- The deterministic Forge template remains the fallback when AI Relay is not configured or the upstream request fails.
- AI suggestions are constrained to existing planned paths; unsafe paths or mismatched diffs are ignored.
- Forge now grounds AI coding prompts with safe repository context, including requested files, package scripts, common app/API entry files, relative imports, and nearby page/style files.
- Production still keeps isolated execution and repository writeback disabled.
- The Dashboard now explains the capability boundary in plain language: Forge is a reviewable AI coding workflow today, not full autonomous coding-to-production.

## Next engineering milestones

1. Expand repository context with symbol search, test discovery, and larger project maps so AI patch drafts can reason across more files.
2. Enable isolated runner only in a controlled production workspace with command allowlists and timeout limits.
3. Require `FORGE_WRITEBACK_REQUIRED_BRANCH` before automatic writeback.
4. Add PR creation or review handoff instead of direct customer-visible writeback.
5. Add multi-run queueing, retry, and owner approval records.

## Release rule

AI coding can be shown to internal operators today as a controlled Forge workflow. It should not be promoted to ordinary customers as autonomous code generation until the runtime benchmark reaches `writeback-ready` and one real project passes the full release handoff.
