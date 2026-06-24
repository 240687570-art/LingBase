export type ProjectStatus = "active" | "paused";

export interface LingBaseProject {
  id: string;
  name: string;
  region: "local" | "cn-north" | "cn-east";
  status: ProjectStatus;
  ownerAccountId?: string;
  createdAt: string;
}


export type ApiKeyScope = "read" | "write" | "auth" | "storage" | "database" | "ai" | "admin";

export const ALL_API_KEY_SCOPES: ApiKeyScope[] = ["read", "write", "auth", "storage", "database", "ai", "admin"];

export interface ProjectApiKey {
  id: string;
  projectId: string;
  name: string;
  prefix: string;
  scopes: ApiKeyScope[];
  createdAt: string;
  lastUsedAt?: string;
  revokedAt?: string;
}

export interface CreatedProjectApiKey extends ProjectApiKey {
  rawKey: string;
}

export interface VerifiedProjectApiKey {
  id: string;
  projectId: string;
  name: string;
  prefix: string;
  scopes: ApiKeyScope[];
}

export interface CreateProjectInput {
  name: string;
  region?: LingBaseProject["region"];
}

export interface PlatformAccount {
  id: string;
  email: string;
  role: "user" | "admin";
  status: "active" | "disabled";
  plan: "free" | "paid" | "private" | "enterprise";
  createdAt: string;
  lastSignInAt?: string;
}

export interface CreatePlatformAccountInput {
  email: string;
  password: string;
  role?: PlatformAccount["role"];
  plan?: PlatformAccount["plan"];
}

export interface PublicPlatformSignupInput {
  email: string;
  password: string;
}

export interface PlatformSignInInput {
  email: string;
  password: string;
}

export interface PlatformSession {
  account: PlatformAccount;
  accessToken: string;
  expiresAt: string;
}

export type BillingPaymentProvider = "wechat" | "alipay";
export type BillingOrderStatus = "pending" | "paid" | "closed" | "failed";

export interface BillingPackage {
  id: string;
  name: string;
  amountCents: number;
  currency: "CNY";
  description: string;
}

export interface BillingOrder {
  id: string;
  accountId: string;
  packageId: string;
  provider: BillingPaymentProvider;
  outTradeNo: string;
  amountCents: number;
  currency: "CNY";
  status: BillingOrderStatus;
  paymentUrl?: string;
  codeUrl?: string;
  providerTradeNo?: string;
  paidAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface CreateBillingCheckoutInput {
  provider: BillingPaymentProvider;
  packageId?: string;
}

export interface BillingCheckout {
  order: BillingOrder;
  payment: {
    provider: BillingPaymentProvider;
    mode: "redirect" | "native_qr";
    paymentUrl?: string;
    codeUrl?: string;
  };
}

export type ForgeRunRepositoryKind = "react-vite" | "nextjs" | "node-api" | "fullstack";
export type ForgeRunCapability = "auth" | "database" | "storage" | "ai" | "billing";
export type ForgeRunPhaseStatus = "ready" | "manual" | "blocked";
export type ForgeFileChangeType = "create" | "update";

export interface CreateForgeRunInput {
  objective: string;
  repositoryKind?: ForgeRunRepositoryKind;
  projectId?: string;
  tableName?: string;
  capabilities?: ForgeRunCapability[];
  files?: string[];
  verificationCommands?: string[];
  failureLog?: string;
  conversation?: CreateForgeConversationMessage[];
  repositoryContext?: ForgeRepositoryContext;
  directPatch?: CreateForgeDirectPatchInput;
}

export interface CreateForgeDirectPatchInput {
  path: string;
  unifiedDiff: string;
  summary?: string;
  risk?: ForgePatchRisk;
}

export type ForgeConversationRole = "user" | "assistant" | "system";

export interface CreateForgeConversationMessage {
  role: ForgeConversationRole;
  content: string;
}

export interface ForgeRepositoryContextFile {
  path: string;
  purpose: string;
  contentPreview: string;
  truncated: boolean;
}

export interface ForgeRepositoryContext {
  rootLabel: string;
  packageScripts: Record<string, string>;
  files: ForgeRepositoryContextFile[];
  skipped: string[];
}

export interface ForgeRepositoryTreeEntry {
  name: string;
  path: string;
  type: "file" | "directory";
  size?: number;
  childrenHint?: boolean;
}

export interface ForgeRepositoryTreeResponse {
  rootLabel: string;
  path: string;
  allowedPathPrefixes: string[];
  entries: ForgeRepositoryTreeEntry[];
  skipped: string[];
}

export interface ForgeRepositoryFileResponse {
  rootLabel: string;
  path: string;
  size: number;
  content: string;
  truncated: boolean;
}

export interface ForgeConversationMessage extends CreateForgeConversationMessage {
  id: string;
  createdAt: string;
}

export interface ForgeConversationContext {
  messages: ForgeConversationMessage[];
  summary: string;
  clarificationQuestions: string[];
  assumptions: string[];
}

export interface ForgeRunPhase {
  id: string;
  title: string;
  detail: string;
  status: ForgeRunPhaseStatus;
  expectedOutput: string;
}

export interface ForgeFilePlan {
  path: string;
  purpose: string;
  changeType: ForgeFileChangeType;
  patchDraft: string;
}

export interface ForgeVerificationStep {
  command: string;
  purpose: string;
  expected: string;
}

export type ForgePatchRisk = "low" | "medium" | "high";

export interface ForgePatchDraft {
  path: string;
  summary: string;
  risk: ForgePatchRisk;
  unifiedDiff: string;
}

export interface ForgeSandboxCommand {
  command: string;
  purpose: string;
  timeoutSeconds: number;
  successSignal: string;
}

export interface ForgeSandboxPlan {
  id: string;
  mode: "local-sandbox";
  workspaceStrategy: string;
  safetyChecks: string[];
  commands: ForgeSandboxCommand[];
  reportTemplate: string;
}

export interface ForgeRun {
  id: string;
  objective: string;
  repositoryKind: ForgeRunRepositoryKind;
  projectId?: string;
  tableName: string;
  capabilities: ForgeRunCapability[];
  conversation?: ForgeConversationContext;
  repositoryContext?: ForgeRepositoryContext;
  phases: ForgeRunPhase[];
  files: ForgeFilePlan[];
  verification: ForgeVerificationStep[];
  patches: ForgePatchDraft[];
  sandbox: ForgeSandboxPlan;
  recovery: string[];
  taskPack: string;
  createdAt: string;
}

export interface ForgeRunHistoryItem {
  id: string;
  objective: string;
  repositoryKind: ForgeRunRepositoryKind;
  projectId?: string;
  tableName: string;
  capabilities: ForgeRunCapability[];
  patchCount: number;
  verificationCount: number;
  repairStatus: ForgeRunPhaseStatus;
  createdAt: string;
}

export type ForgeSandboxRunMode = "virtual-patch" | "isolated-runner";
export type ForgeSandboxRunStatus = "passed" | "failed" | "blocked" | "queued";
export type ForgeSandboxPatchStatus = "applied" | "rejected";
export type ForgeSandboxCommandStatus = "queued" | "blocked" | "passed" | "failed";
export type ForgeSandboxChangeType = "create" | "update" | "delete" | "unknown";
export type ForgeSandboxChangeStatus = "ready" | "blocked";
export type ForgeSandboxApplyStatus = "applied" | "blocked" | "failed";
export type ForgeSandboxApplyCheckStatus = "passed" | "blocked" | "failed";
export type ForgeSandboxApplyActorType = "control-plane" | "platform-account";

export interface ForgeSandboxPatchResult {
  path: string;
  status: ForgeSandboxPatchStatus;
  detail: string;
  appliedLines: number;
  durationMs?: number;
  logPath?: string;
}

export interface ForgeSandboxCommandResult {
  command: string;
  purpose: string;
  timeoutSeconds: number;
  status: ForgeSandboxCommandStatus;
  detail: string;
  exitCode?: number;
  durationMs?: number;
  outputPreview?: string;
  logPath?: string;
}

export interface ForgeSandboxChange {
  path: string;
  changeType: ForgeSandboxChangeType;
  status: ForgeSandboxChangeStatus;
  risk: ForgePatchRisk;
  summary: string;
  detail: string;
  appliedLines: number;
  diffPreview?: string;
  logPath?: string;
}

export interface ForgeSandboxRun {
  id: string;
  forgeRunId: string;
  /** @deprecated Use forgeRunId. Kept for persisted data and older SDK clients. */
  codexRunId: string;
  mode: ForgeSandboxRunMode;
  status: ForgeSandboxRunStatus;
  patchStatus: ForgeSandboxRunStatus;
  commandStatus: ForgeSandboxRunStatus;
  summary: string;
  workspaceStrategy: string;
  workspacePath?: string;
  artifactPaths?: string[];
  durationMs?: number;
  patchResults: ForgeSandboxPatchResult[];
  commandResults: ForgeSandboxCommandResult[];
  changeSet: ForgeSandboxChange[];
  report: string;
  createdAt: string;
}

export interface ForgeSandboxApplyCheck {
  id: string;
  label: string;
  status: ForgeSandboxApplyCheckStatus;
  detail: string;
}

export interface ForgeSandboxApplyActor {
  type: ForgeSandboxApplyActorType;
  id?: string;
  email?: string;
}

export interface ForgeSandboxReleaseCommand {
  label: string;
  command: string;
  purpose: string;
}

export interface ForgeSandboxReleaseChecklistItem {
  label: string;
  detail: string;
}

export interface ForgeSandboxReleasePackage {
  title: string;
  commitMessage: string;
  pullRequestTitle: string;
  pullRequestBody: string;
  riskSummary: string[];
  verificationCommands: string[];
  gitCommands?: ForgeSandboxReleaseCommand[];
  releaseChecklist?: ForgeSandboxReleaseChecklistItem[];
  rollbackCommand?: string;
  rollbackPlan?: string[];
  changedFiles: ForgeSandboxChange[];
  nextSteps: string[];
  userNextSteps?: string[];
  generatedAt: string;
}

export interface ForgeSandboxApplyResult {
  id: string;
  forgeRunId: string;
  /** @deprecated Use forgeRunId. Kept for older SDK clients. */
  codexRunId: string;
  sandboxRunId: string;
  status: ForgeSandboxApplyStatus;
  summary: string;
  repositoryRoot: string;
  actor?: ForgeSandboxApplyActor;
  changeSet: ForgeSandboxChange[];
  checks: ForgeSandboxApplyCheck[];
  patchBundlePath?: string;
  rollbackCommand?: string;
  releasePackage?: ForgeSandboxReleasePackage;
  appliedAt?: string;
  createdAt: string;
}

export type CodexRunRepositoryKind = ForgeRunRepositoryKind;
export type CodexRunCapability = ForgeRunCapability;
export type CodexRunPhaseStatus = ForgeRunPhaseStatus;
export type CodexFileChangeType = ForgeFileChangeType;
export type CreateCodexRunInput = CreateForgeRunInput;
export type CodexRunPhase = ForgeRunPhase;
export type CodexFilePlan = ForgeFilePlan;
export type CodexVerificationStep = ForgeVerificationStep;
export type CodexPatchRisk = ForgePatchRisk;
export type CodexPatchDraft = ForgePatchDraft;
export type CodexSandboxCommand = ForgeSandboxCommand;
export type CodexSandboxPlan = ForgeSandboxPlan;
export type CodexRun = ForgeRun;
export type CodexRunHistoryItem = ForgeRunHistoryItem;
export type CodexSandboxRunMode = ForgeSandboxRunMode;
export type CodexSandboxRunStatus = ForgeSandboxRunStatus;
export type CodexSandboxPatchStatus = ForgeSandboxPatchStatus;
export type CodexSandboxCommandStatus = ForgeSandboxCommandStatus;
export type CodexSandboxChangeType = ForgeSandboxChangeType;
export type CodexSandboxChangeStatus = ForgeSandboxChangeStatus;
export type CodexSandboxApplyStatus = ForgeSandboxApplyStatus;
export type CodexSandboxApplyCheckStatus = ForgeSandboxApplyCheckStatus;
export type CodexSandboxApplyActorType = ForgeSandboxApplyActorType;
export type CodexSandboxPatchResult = ForgeSandboxPatchResult;
export type CodexSandboxCommandResult = ForgeSandboxCommandResult;
export type CodexSandboxChange = ForgeSandboxChange;
export type CodexSandboxRun = ForgeSandboxRun;
export type CodexSandboxApplyCheck = ForgeSandboxApplyCheck;
export type CodexSandboxApplyActor = ForgeSandboxApplyActor;
export type CodexSandboxReleaseCommand = ForgeSandboxReleaseCommand;
export type CodexSandboxReleaseChecklistItem = ForgeSandboxReleaseChecklistItem;
export type CodexSandboxReleasePackage = ForgeSandboxReleasePackage;
export type CodexSandboxApplyResult = ForgeSandboxApplyResult;

export type PilotLeadStatus = "new" | "qualified" | "contacted" | "won" | "lost";

export interface PilotLead {
  id: string;
  name?: string;
  company?: string;
  contact: string;
  projectType: string;
  currentStage: string;
  mainPain: string;
  sourcePath?: string;
  status: PilotLeadStatus;
  score?: number;
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

export interface CreatePilotLeadInput {
  name?: string;
  company?: string;
  contact: string;
  projectType: string;
  currentStage: string;
  mainPain: string;
  sourcePath?: string;
}

export interface UpdatePilotLeadInput {
  status?: PilotLeadStatus;
  score?: number;
  notes?: string;
}

export interface CreateApiKeyInput {
  name: string;
  scopes?: ApiKeyScope[];
}

export interface HealthResponse {
  ok: boolean;
  service: string;
  version: string;
}

export type ForgeCapabilityBenchmarkStatus = "ready" | "partial" | "blocked" | "planned";

export interface ForgeCapabilityBenchmarkItem {
  id: string;
  label: string;
  status: ForgeCapabilityBenchmarkStatus;
  current: string;
  target: string;
  nextAction: string;
}

export interface ForgeCapabilityBenchmark {
  target: "codex-class-ai-coding-loop";
  publicLabel: string;
  level: "preflight" | "sandboxed" | "writeback-ready";
  score: number;
  summary: string;
  nextMilestone: string;
  items: ForgeCapabilityBenchmarkItem[];
}

export interface RuntimeStatusResponse {
  ok: true;
  service: string;
  version: string;
  platform: {
    publicSignupEnabled: boolean;
  };
  auth: {
    returnTestTokens: boolean;
    deliveryProvider: "dev-log" | "none" | "webhook" | "smtp";
    deliveryWebhookConfigured: boolean;
    deliveryWebhookMaxAttempts: number;
    deliveryWebhookRetryDelayMs: number;
    smtpConfigured: boolean;
  };
  sms: {
    provider: "none" | "tencent-cloud" | "webhook";
    configured: boolean;
    sdkAppIdConfigured: boolean;
    signNameConfigured: boolean;
    templateIdConfigured: boolean;
    webhookConfigured: boolean;
    webhookMaxAttempts: number;
    webhookRetryDelayMs: number;
  };
  aiRelay: {
    provider: "none" | "tokenai" | "qwen";
    configured: boolean;
    requiredForHosted: boolean;
    rateLimitMax: number;
    rateLimitWindowMs: number;
    freeMonthlyTokenLimit: number;
    freeProjectLimit: number;
  };
  billing: {
    wechatPayConfigured: boolean;
    wechatPayApiBaseUrlOverridden: boolean;
    wechatPayCallbackConfigured: boolean;
    alipayConfigured: boolean;
  };
  rateLimit: {
    provider: "memory" | "redis";
    authEmailMax: number;
    authEmailWindowMs: number;
    authRefreshMax: number;
    authRefreshWindowMs: number;
  };
  controlPlane: {
    tokenConfigured: boolean;
  };
  forgeRunner: {
    repositoryRoot: string | null;
    workspaceRoot: string | null;
    enabled: boolean;
    workspaceRootConfigured: boolean;
    maxCommandTimeoutSeconds: number;
    writebackPolicy: {
      allowedPathPrefixes: string[];
      requiredCommands: string[];
      requiredBranch?: string;
    };
    capabilityBenchmark: ForgeCapabilityBenchmark;
  };
  warnings: string[];
}

export interface AiChatMessage {
  role: "system" | "user" | "assistant" | "tool";
  content: string;
  name?: string;
}

export interface AiChatCompletionInput {
  model?: string;
  messages: AiChatMessage[];
  temperature?: number;
  max_tokens?: number;
  response_format?: Record<string, unknown>;
  tools?: unknown[];
  tool_choice?: unknown;
  [key: string]: unknown;
}

export interface AiRelayUsageRecord {
  id: string;
  projectId: string;
  accountId?: string;
  provider: "tokenai";
  model?: string;
  status: "success" | "upstream_error";
  upstreamStatus?: number;
  promptTokensEstimate: number;
  completionTokensEstimate: number;
  totalTokensEstimate: number;
  latencyMs: number;
  errorCode?: string;
  createdAt: string;
}

export interface AiRelayUsageSummary {
  projectId: string;
  requestCount: number;
  successCount: number;
  upstreamErrorCount: number;
  promptTokensEstimate: number;
  completionTokensEstimate: number;
  totalTokensEstimate: number;
}

export interface AutomationStaffMember {
  role: string;
  owner: string;
  status: "active" | "queued" | "blocked";
  focus: string;
}

export interface AutomationQueueItem {
  label: string;
  status: "done" | "running" | "queued" | "blocked";
  detail: string;
}

export interface AutomationRunSummary {
  id: string;
  completedAt: string;
  summary: string;
  commit: string;
  verification: string;
}

export interface AutomationApprovalRequest {
  id: string;
  title: string;
  priority: "low" | "medium" | "high";
  reason: string;
  blockedAction: string;
}

export interface AutomationCapability {
  id: string;
  label: string;
  status: "available" | "needs-approval" | "blocked";
  detail: string;
}

export interface AutomationHealthSummary {
  availableCapabilities: number;
  approvalRequests: number;
  blockedItems: number;
  recentRuns: number;
}

export interface AutomationServiceCheck {
  id: string;
  label: string;
  status: "ok" | "warning" | "blocked";
  detail: string;
  nextAction: string;
}

export interface AutomationPlaybook {
  id: string;
  title: string;
  trigger: string;
  steps: string[];
  owner: string;
  status: "ready" | "needs-approval" | "blocked";
}

export interface AutomationLaunchReadinessItem {
  id: string;
  area: string;
  status: "ready" | "needs-approval" | "blocked";
  owner: string;
  detail: string;
  nextAction: string;
}

export interface AutomationDeploymentProfile {
  id: string;
  name: string;
  fit: string;
  status: "ready" | "needs-approval" | "blocked";
  requirements: string[];
  nextAction: string;
}

export interface AutomationCustomerSegment {
  id: string;
  name: string;
  pain: string;
  promise: string;
  status: "ready" | "needs-discovery" | "blocked";
  nextAction: string;
}

export interface AutomationOfferPackage {
  id: string;
  name: string;
  targetSegment: string;
  status: "draft-ready" | "needs-approval" | "blocked";
  deliverables: string[];
  pricingNote: string;
  nextAction: string;
}

export interface AutomationGoToMarketAction {
  id: string;
  channel: string;
  objective: string;
  owner: string;
  status: "ready" | "drafting" | "needs-approval" | "blocked";
  nextAction: string;
}

export interface AutomationSalesAsset {
  id: string;
  title: string;
  linkedAction: string;
  format: "demo-script" | "questionnaire" | "partner-kit" | "quote-outline" | "launch-brief";
  owner: string;
  status: "ready-to-draft" | "needs-approval" | "blocked";
  nextAction: string;
}

export interface AutomationSmokeCheck {
  id: string;
  title: string;
  command: string;
  status: "ready" | "blocked";
  purpose: string;
  remediation: {
    summary: string;
    nextSteps: string[];
    escalation: string;
  };
  passCriteria: string[];
  manualSteps: string[];
  docPath: string;
  lastResult: {
    status: "not-run" | "passed" | "skipped" | "failed";
    checkedAt?: string;
    summary: string;
    detail: string;
  };
  history: Array<{
    status: "passed" | "skipped" | "failed";
    checkedAt: string;
    summary: string;
    detail: string;
  }>;
}

export interface AutomationDemoReadiness {
  status: "ready" | "warning" | "blocked";
  title: string;
  summary: string;
  updatedAt: string;
  checks: Array<{
    label: string;
    status: "ready" | "warning" | "blocked";
    detail: string;
    nextAction: string;
    recoveryAction: {
      label: string;
      command: string;
      docPath: string;
      priority: "high" | "medium" | "low";
      reason: string;
    };
  }>;
  blockers: string[];
  warnings: string[];
  executiveSummary: {
    headline: string;
    decision: string;
    nextOwner: string;
    topRisk: string;
    pendingCount: number;
    recheckCount: number;
    readyCount: number;
    ownerLoads: Array<{
      ownerRole: string;
      pending: number;
      recheck: number;
      ready: number;
      total: number;
    }>;
  };
  riskExplanation: {
    level: "low" | "medium" | "high";
    plainReason: string;
    customerImpact: string;
    downgradePath: string;
    approvalNeeded: string;
    ownerRole: string;
    talkingPoints: string[];
  };
  followUpActions: Array<{
    ownerRole: string;
    title: string;
    timing: string;
    action: string;
    customerNote: string;
  }>;
  debriefTemplate: {
    title: string;
    sections: Array<{
      heading: string;
      prompts: string[];
    }>;
  };
  prepChecklist: Array<{
    label: string;
    priority: "high" | "medium" | "low";
    required: boolean;
    state: "pending" | "recheck" | "ready";
    stateDetail: string;
    ownerRole: string;
    ownerFocus: string;
    action: string;
    command: string;
    docPath: string;
  }>;
  history: Array<{
    status: "ready" | "warning" | "blocked";
    checkedAt: string;
    summary: string;
    blockers: number;
    warnings: number;
  }>;
}

export interface AutomationStatusResponse {
  ok: true;
  mode: "heartbeat";
  cadence: string;
  manualCommand: string;
  lastCompletedCommit: string;
  nextRecommendedAction: string;
  staff: AutomationStaffMember[];
  queue: AutomationQueueItem[];
  recentRuns: AutomationRunSummary[];
  approvalRequests: AutomationApprovalRequest[];
  capabilities: AutomationCapability[];
  approvalGates: string[];
  health: AutomationHealthSummary;
  serviceChecks: AutomationServiceCheck[];
  playbooks: AutomationPlaybook[];
  launchReadiness: AutomationLaunchReadinessItem[];
  deploymentProfiles: AutomationDeploymentProfile[];
  customerSegments: AutomationCustomerSegment[];
  offerPackages: AutomationOfferPackage[];
  goToMarketActions: AutomationGoToMarketAction[];
  salesAssets: AutomationSalesAsset[];
  smokeChecks: AutomationSmokeCheck[];
  demoReadiness: AutomationDemoReadiness;
}

export interface AuthUser {
  id: string;
  projectId: string;
  email: string;
  phoneNumber?: string;
  status: "active" | "disabled";
  createdAt: string;
  lastSignInAt?: string;
  emailVerifiedAt?: string;
  phoneVerifiedAt?: string;
}

export interface UpdateAuthUserInput {
  status: AuthUser["status"];
}

export interface SignUpInput {
  email: string;
  password: string;
}

export interface SignInInput {
  email: string;
  password: string;
}

export interface AuthSession {
  user: AuthUser;
  accessToken: string;
  refreshToken: string;
  expiresAt: string;
}

export interface AuthSessionInfo {
  id: string;
  projectId: string;
  userId: string;
  createdAt: string;
  expiresAt: string;
  revokedAt: string | null;
}


export interface ActiveSessionSummary {
  id: string;
  userId: string;
  createdAt: string;
  expiresAt: string;
  isCurrent: boolean;
}

export interface RefreshSessionInput {
  refreshToken: string;
}

export interface SignOutInput {
  refreshToken: string;
}

export interface RequestPasswordResetInput {
  email: string;
}

export interface RequestedPasswordReset {
  ok: true;
  resetToken?: string;
  expiresAt?: string;
}

export interface ConfirmPasswordResetInput {
  resetToken: string;
  password: string;
}

export interface RequestEmailVerificationInput {
  email: string;
}

export interface RequestedEmailVerification {
  ok: true;
  verificationToken?: string;
  expiresAt?: string;
}

export interface ConfirmEmailVerificationInput {
  verificationToken: string;
}

export interface RequestPhoneVerificationInput {
  phoneNumber: string;
}

export interface RequestedPhoneVerification {
  ok: true;
  verificationCode?: string;
  expiresAt?: string;
}

export interface ConfirmPhoneVerificationInput {
  phoneNumber: string;
  code: string;
}

export interface ProjectAuthConfig {
  projectId: string;
  emailPasswordEnabled: boolean;
  signUpEnabled: boolean;
  sessionTtlSeconds: number;
  maxActiveSessionsPerUser: number;
  updatedAt: string;
}

export interface UpdateProjectAuthConfigInput {
  emailPasswordEnabled?: boolean;
  signUpEnabled?: boolean;
  sessionTtlSeconds?: number;
  maxActiveSessionsPerUser?: number;
}

export type AuthAuditAction =
  | "auth.config.updated"
  | "auth.user.signed_up"
  | "auth.user.signed_in"
  | "auth.user.signin_failed"
  | "auth.session.refreshed"
  | "auth.session.refresh_failed"
  | "auth.session.signed_out"
  | "auth.session.revoked"
  | "auth.user.status_updated"
  | "auth.user.sessions_revoked"
  | "auth.user.sessions_admin_revoked"
  | "auth.password_reset.requested"
  | "auth.password_reset.confirmed"
  | "auth.password_reset.failed"
  | "auth.email_verification.requested"
  | "auth.email_verification.confirmed"
  | "auth.email_verification.failed"
  | "auth.phone_verification.requested"
  | "auth.phone_verification.confirmed"
  | "auth.phone_verification.failed";

export interface AuthAuditLog {
  id: string;
  projectId: string;
  actorType: "system" | "api_key" | "auth_user";
  actorId?: string;
  userId?: string;
  action: AuthAuditAction;
  metadata: Record<string, unknown>;
  createdAt: string;
}

export interface StorageBucket {
  id: string;
  projectId: string;
  name: string;
  visibility: "public" | "private";
  provider: "minio" | "oss" | "cos";
  createdAt: string;
}

export interface StorageObject {
  id: string;
  projectId: string;
  bucketId: string;
  bucketName: string;
  path: string;
  size: number;
  contentType?: string;
  publicUrl?: string;
  createdAt: string;
}

export interface CreateStorageBucketInput {
  name: string;
  visibility?: StorageBucket["visibility"];
}

export interface CreateStorageObjectInput {
  path: string;
  size?: number;
  contentType?: string;
}

export interface CreateUploadUrlInput {
  bucketName: string;
  path: string;
  contentType?: string;
  expiresInSeconds?: number;
}

export interface SignedUploadUrl {
  bucketName: string;
  path: string;
  url: string;
  method: "PUT";
  headers: Record<string, string>;
  expiresInSeconds: number;
}

export interface CreateDownloadUrlInput {
  bucketName: string;
  path: string;
  expiresInSeconds?: number;
}

export interface SignedDownloadUrl {
  bucketName: string;
  path: string;
  url: string;
  expiresInSeconds: number;
}

export type AppColumnType = "text" | "integer" | "boolean" | "jsonb" | "timestamptz";

export interface CreateAppTableColumnInput {
  name: string;
  type: AppColumnType;
  nullable?: boolean;
}

export interface CreateAppTableInput {
  tableName: string;
  columns: CreateAppTableColumnInput[];
}

export interface AppTableColumn {
  name: string;
  type: string;
  nullable: boolean;
}

export interface AppTable {
  tableName: string;
  columns: AppTableColumn[];
}

// ==================== Team Management Types ====================

export type TeamRole = "owner" | "admin" | "developer" | "viewer";
export type TeamMemberStatus = "active" | "inactive" | "invited";
export type InvitationStatus = "pending" | "accepted" | "expired" | "cancelled";

export interface TeamMember {
  id: string;
  projectId: string;
  accountId: string;
  email: string;
  role: TeamRole;
  status: TeamMemberStatus;
  invitedBy?: string;
  joinedAt?: string;
  invitedAt: string;
  lastActiveAt?: string;
}

export interface TeamInvitation {
  id: string;
  projectId: string;
  email: string;
  role: TeamRole;
  status: InvitationStatus;
  invitedBy: string;
  invitedAt: string;
  expiresAt: string;
  acceptedAt?: string;
  token: string;
}

export interface CreateTeamInvitationInput {
  email: string;
  role: TeamRole;
}

export interface UpdateTeamMemberInput {
  memberId: string;
  role?: TeamRole;
  status?: TeamMemberStatus;
}

export interface TeamPermissions {
  database: "read" | "write" | "admin";
  auth: "read" | "write" | "admin";
  storage: "read" | "write" | "admin";
  billing: "read" | "write" | "admin";
  settings: "read" | "admin";
}

export const ROLE_PERMISSIONS: Record<TeamRole, TeamPermissions> = {
  owner: {
    database: "admin",
    auth: "admin",
    storage: "admin",
    billing: "admin",
    settings: "admin",
  },
  admin: {
    database: "admin",
    auth: "admin",
    storage: "admin",
    billing: "write",
    settings: "admin",
  },
  developer: {
    database: "write",
    auth: "write",
    storage: "write",
    billing: "read",
    settings: "read",
  },
  viewer: {
    database: "read",
    auth: "read",
    storage: "read",
    billing: "read",
    settings: "read",
  },
};