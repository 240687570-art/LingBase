import type { AutomationStatusResponse } from "@lingbase/shared";

export function buildAutomationStatus(): AutomationStatusResponse {
  return {
    ok: true,
    mode: "heartbeat",
    cadence: "Every 30 minutes when the Codex heartbeat automation is active.",
    manualCommand: "continue-lingbase-work",
    lastCompletedCommit: "f03f6e6 feat: add automation run history",
    nextRecommendedAction: "Add structured approval requests so the founder can see exactly which blocked actions need a decision.",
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
        status: "done",
        detail: "Track recent commits, verification results, and next recommended action in the control console."
      },
      {
        label: "Add structured approval requests",
        status: "running",
        detail: "Make founder decision gates actionable with priority, reason, and blocked action."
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
    ],
    approvalRequests: [
      {
        id: "approval_docker_host",
        title: "Choose Docker-capable verification environment",
        priority: "medium",
        reason: "Postgres, Redis, and MinIO end-to-end smoke tests cannot run on this machine until Docker is available.",
        blockedAction: "Run Docker Compose end-to-end verification for API, Database, and Storage flows."
      },
      {
        id: "approval_delivery_provider",
        title: "Choose first real notification provider",
        priority: "high",
        reason: "Auth password reset and email verification can send signed webhooks, but first-party email or SMS delivery needs provider credentials and sender approval.",
        blockedAction: "Connect Aliyun, Tencent Cloud, private SMTP, or customer notification gateway for production delivery."
      },
      {
        id: "approval_public_positioning",
        title: "Confirm public launch positioning",
        priority: "low",
        reason: "Docs and growth plans can be drafted locally, but public claims and pricing should match the founder's strategy.",
        blockedAction: "Publish landing copy, pricing promises, and launch materials."
      }
    ],
    recentRuns: [
      {
        id: "run_2026_05_14_run_history",
        completedAt: "2026-05-14T07:53:23.897Z",
        summary: "Added automation run history to AI Control with commit, timestamp, summary, and verification result.",
        commit: "f03f6e6 feat: add automation run history",
        verification: "typecheck, test, build passed; smoke skipped because API is not running"
      },
      {
        id: "run_2026_05_14_automation_status",
        completedAt: "2026-05-14T06:52:22.837Z",
        summary: "Added Automation Status API and wired Dashboard AI Control to API-backed state.",
        commit: "50a9094 feat: add automation status api",
        verification: "typecheck, test, build passed; smoke skipped because API is not running"
      },
      {
        id: "run_2026_05_14_control_console",
        completedAt: "2026-05-14T06:30:00.000Z",
        summary: "Added Dashboard AI Control console with staff, queue, approval gates, and runtime posture.",
        commit: "55d6c2a feat: add ai execution control console",
        verification: "typecheck, test, build passed; smoke skipped because API is not running"
      },
      {
        id: "run_2026_05_14_webhook_delivery",
        completedAt: "2026-05-14T05:40:00.000Z",
        summary: "Added signed Auth webhook delivery for China-market notification gateway integration.",
        commit: "3a2579e feat: add auth webhook delivery",
        verification: "typecheck, test, build passed; smoke skipped because API is not running"
      }
    ]
  };
}
