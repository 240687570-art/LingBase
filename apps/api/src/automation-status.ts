import type { AutomationStatusResponse } from "@lingbase/shared";

export function buildAutomationStatus(): AutomationStatusResponse {
  return {
    ok: true,
    mode: "heartbeat",
    cadence: "Every 30 minutes when the Codex heartbeat automation is active.",
    manualCommand: "continue-lingbase-work",
    lastCompletedCommit: "50a9094 feat: add automation status api",
    nextRecommendedAction: "Persist automation run history and approval decisions after the V0 control surface is stable.",
    staff: [
      {
        role: "Engineering Lead",
        owner: "Codex",
        status: "active",
        focus: "Backend, SDK, Dashboard, verification, and commits"
      },
      {
        role: "Product Operator",
        owner: "AI Staff",
        status: "queued",
        focus: "China-market packaging, launch checklist, and customer workflow"
      },
      {
        role: "Reliability Operator",
        owner: "AI Staff",
        status: "queued",
        focus: "Runtime posture, delivery safety, smoke tests, and handover notes"
      },
      {
        role: "Growth Operator",
        owner: "AI Staff",
        status: "queued",
        focus: "Docs, content calendar, community tasks, and onboarding copy"
      }
    ],
    queue: [
      {
        label: "Build runnable V0 backend loop",
        status: "done",
        detail: "Projects, API keys, Auth, Database, Storage, SDK, and Dashboard are in place."
      },
      {
        label: "Harden Auth delivery for China-market integration",
        status: "done",
        detail: "Signed webhook delivery supports customer notification gateways."
      },
      {
        label: "Add operator control surface",
        status: "done",
        detail: "AI Control now has a dashboard surface and API-backed status."
      },
      {
        label: "Add automation run history",
        status: "running",
        detail: "Track recent commits, verification results, and next recommended action in the control console."
      },
      {
        label: "Run Docker Compose end-to-end",
        status: "blocked",
        detail: "Waiting for Docker on this machine or a Docker-capable host."
      },
      {
        label: "Connect first real delivery provider",
        status: "blocked",
        detail: "Needs cloud account, sender approval, SMS signature, or email credentials."
      }
    ],
    approvalGates: [
      "Cloud provider account and paid service choices",
      "Domain, ICP, email sender, and SMS signature approvals",
      "Production secrets, API keys, and customer data access",
      "Public pricing, launch promises, and legal/compliance wording"
    ]
  };
}
