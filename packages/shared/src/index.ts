export type ProjectStatus = "active" | "paused";

export interface LingBaseProject {
  id: string;
  name: string;
  region: "local" | "cn-north" | "cn-east";
  status: ProjectStatus;
  createdAt: string;
}

export interface ProjectApiKey {
  id: string;
  projectId: string;
  name: string;
  prefix: string;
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
}

export interface CreateProjectInput {
  name: string;
  region?: LingBaseProject["region"];
}

export interface CreateApiKeyInput {
  name: string;
}

export interface HealthResponse {
  ok: boolean;
  service: string;
  version: string;
}

export interface RuntimeStatusResponse {
  ok: true;
  service: string;
  version: string;
  auth: {
    returnTestTokens: boolean;
    deliveryProvider: "dev-log" | "none" | "webhook";
    deliveryWebhookConfigured: boolean;
    deliveryWebhookMaxAttempts: number;
    deliveryWebhookRetryDelayMs: number;
  };
  rateLimit: {
    provider: "memory" | "redis";
    authEmailMax: number;
    authEmailWindowMs: number;
    authRefreshMax: number;
    authRefreshWindowMs: number;
  };
  warnings: string[];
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
  status: "active" | "disabled";
  createdAt: string;
  lastSignInAt?: string;
  emailVerifiedAt?: string;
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
  | "auth.user.status_updated"
  | "auth.user.sessions_revoked"
  | "auth.password_reset.requested"
  | "auth.password_reset.confirmed"
  | "auth.password_reset.failed"
  | "auth.email_verification.requested"
  | "auth.email_verification.confirmed"
  | "auth.email_verification.failed";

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
