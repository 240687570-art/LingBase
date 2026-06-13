import type {
  ForgeRun,
  ForgeRunCapability,
  ForgeSandboxApplyResult,
  ForgeSandboxRun,
  RuntimeStatusResponse
} from "@lingbase/shared";

export type Panel =
  | "overview"
  | "guide"
  | "apiDocs"
  | "quickstart"
  | "forge"
  | "authGoal"
  | "dataGoal"
  | "storageGoal"
  | "aiGoal"
  | "billingGoal"
  | "keys"
  | "database"
  | "auth"
  | "storage"
  | "ai"
  | "billing"
  | "teams"
  | "leads"
  | "control"
  | "settings";

export type NoticeTone = "info" | "success" | "error" | "warning";

export type SmokeFilter = "all" | "passed" | "skipped" | "failed" | "blocked";

export type DemoReadinessFilter = "all" | "blocked" | "warning" | "ready";

export type DemoPrepFilter = "all" | "pending" | "recheck" | "ready";

export type DemoPrepOwnerFilter = "all" | string;

export type DiagnosticStatus = "passed" | "warning" | "failed";

export interface DiagnosticCheck {
  label: string;
  status: DiagnosticStatus;
  detail: string;
  nextAction: string;
}

export interface QuickstartItem {
  label: string;
  done: boolean;
  detail: string;
  panel: Panel;
  action: string;
}

export interface UserGoalCard {
  title: string;
  outcome: string;
  plainStep: string;
  panel: Panel;
  action: string;
  icon: unknown;
}

export interface BillingCheckoutOptions {
  openPaymentPage?: boolean;
}

export interface ForgeStarter {
  id: string;
  title: string;
  scene: string;
  outcome: string;
  defaultBrief: string;
  files: string[];
  capabilities: ForgeRunCapability[];
  capabilityLabels: string[];
}

export interface ForgeRunHistoryEntry {
  run: ForgeRun;
  starterTitle: string;
  starterId: string;
  failureLog?: string;
  savedAt: string;
}

export interface ForgeChatMessage {
  role: "user" | "assistant" | "system";
  content: string;
}

export type LaunchCheckStatus = "ready" | "warning" | "blocked";

export type LaunchApprovalStatus = "go" | "review" | "no-go";

export type ForgeCapabilityBenchmarkStatus =
  RuntimeStatusResponse["forgeRunner"]["capabilityBenchmark"]["items"][number]["status"];

export interface LaunchCheck {
  id: string;
  label: string;
  status: LaunchCheckStatus;
  scope: string;
  summary: string;
  detail: string;
  nextAction: string;
  envKeys?: string[];
  verifyCommand?: string;
  actionPanel?: Panel;
  actionLabel?: string;
}

export interface LaunchApprovalGate {
  id: string;
  title: string;
  status: LaunchApprovalStatus;
  ownerRole: string;
  evidence: string;
  nextAction: string;
  relatedCheckIds: string[];
}

export interface ProductionHandoffEnvGroup {
  title: string;
  ownerRole: string;
  envKeys: string[];
  note: string;
  verifyCommand: string;
}

export interface ProductionEnvGroupSummary extends ProductionHandoffEnvGroup {
  currentCount: number;
  secretCount: number;
}
