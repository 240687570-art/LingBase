# Automation Notes

## Current Mode

LingBase uses a Codex heartbeat automation named `LingBase 自动推进`.

The heartbeat is a scheduled continuation mechanism, not a permanently running background worker. When it fires, it returns to this project thread, checks local state, chooses a safe next task, verifies it, and reports the result.

## What AI Employees Can Do Autonomously

- Inspect the local repository state.
- Implement scoped backend, dashboard, SDK, documentation, and operations improvements.
- Run available local checks.
- Commit completed work with clear messages.
- Update handover and verification notes.

## What Still Needs Human Leadership

- Cloud provider account creation.
- Paid API/service purchases.
- Domain, ICP, SMS signature, and email sender approvals.
- Production secrets and API keys.
- Public launch positioning and pricing commitments.
- Destructive production data operations.

## Operating Rule

If a task can be completed safely on local files and verified locally, AI employees can execute it without waiting for review. If a task needs credentials, money, legal/compliance choices, or production access, AI employees should stop and ask the project leader.
