import type {
  AuthSession,
  AuthSessionInfo,
  AiRelayUsageRecord,
  AiRelayUsageSummary,
  BillingOrder,
  BillingOrderStatus,
  BillingPaymentProvider,
  CodexRun,
  CodexRunCapability,
  CodexRunHistoryItem,
  CodexRunPhaseStatus,
  CodexRunRepositoryKind,
  CodexSandboxApplyResult,
  CodexSandboxRun,
  CodexSandboxRunStatus,
  AuthAuditAction,
  AuthAuditLog,
  AuthUser,
  CreatedProjectApiKey,
  CreateApiKeyInput,
  CreateAppTableInput,
  CreateProjectInput,
  CreatePilotLeadInput,
  CreateStorageBucketInput,
  CreateStorageObjectInput,
  CreatePlatformAccountInput,
  LingBaseProject,
  PilotLead,
  PilotLeadStatus,
  PlatformAccount,
  PlatformSession,
  ProjectApiKey,
  ProjectAuthConfig,
  RequestedPasswordReset,
  RequestPasswordResetInput,
  RequestedEmailVerification,
  RequestEmailVerificationInput,
  RequestedPhoneVerification,
  RequestPhoneVerificationInput,
  RefreshSessionInput,
  ConfirmPasswordResetInput,
  ConfirmEmailVerificationInput,
  ConfirmPhoneVerificationInput,
  SignInInput,
  SignOutInput,
  SignUpInput,
  StorageBucket,
  StorageObject,
  AppTable,
  UpdateProjectAuthConfigInput,
  UpdatePilotLeadInput,
  UpdateAuthUserInput,
  VerifiedProjectApiKey,
  PlatformSignInInput,
  TeamMember,
  TeamInvitation,
  TeamRole,
  TeamMemberStatus
, ActiveSessionSummary} from "@lingbase/shared";
import { randomUUID } from "node:crypto";
import type { Pool } from "pg";
import {
  assertAppTableName,
  assertColumnName,
  assertColumnType,
  assertRowId,
  quoteIdentifier
} from "./database-guards.js";
import {
  createOpaqueSecret,
  createProjectApiKeySecret,
  getApiKeyPrefix,
  hashApiKey
} from "./api-keys.js";
import { hashPassword, verifyPassword } from "./passwords.js";
import { normalizeSmsPhoneNumber } from "./phone-number.js";
import { createAccessToken } from "./tokens.js";
import { defaultAuthConfig, normalizeAuthConfigUpdate } from "./auth-config.js";

interface ProjectRow {
  id: string;
  name: string;
  region: LingBaseProject["region"];
  status: LingBaseProject["status"];
  owner_account_id: string | null;
  created_at: Date;
}

interface PlatformAccountRow {
  id: string;
  email: string;
  password_hash?: string;
  role: PlatformAccount["role"];
  status: PlatformAccount["status"];
  plan: PlatformAccount["plan"];
  created_at: Date;
  last_sign_in_at: Date | null;
}

interface PlatformSessionRow extends PlatformAccountRow {
  session_id: string;
  expires_at: Date;
}

interface ApiKeyRow {
  id: string;
  project_id: string;
  name: string;
  key_prefix: string;
  scopes: string[] | null;
  created_at: Date;
  last_used_at: Date | null;
  revoked_at: Date | null;
}

interface BillingOrderRow {
  id: string;
  account_id: string;
  package_id: string;
  provider: BillingPaymentProvider;
  out_trade_no: string;
  amount_cents: number;
  currency: "CNY";
  status: BillingOrderStatus;
  payment_url: string | null;
  code_url: string | null;
  provider_trade_no: string | null;
  paid_at: Date | null;
  created_at: Date;
  updated_at: Date;
}

interface PilotLeadRow {
  id: string;
  name: string | null;
  company: string | null;
  contact: string;
  project_type: string;
  current_stage: string;
  main_pain: string;
  source_path: string | null;
  status: PilotLeadStatus;
  score: number | null;
  notes: string | null;
  created_at: Date;
  updated_at: Date;
}

interface AiRelayRequestRow {
  id: string;
  project_id: string;
  account_id: string | null;
  provider: AiRelayUsageRecord["provider"];
  model: string | null;
  status: AiRelayUsageRecord["status"];
  upstream_status: number | null;
  prompt_tokens_estimate: number;
  completion_tokens_estimate: number;
  total_tokens_estimate: number;
  latency_ms: number;
  error_code: string | null;
  created_at: Date;
}

interface CodexRunRow {
  id: string;
  project_id: string | null;
  objective: string;
  repository_kind: CodexRunRepositoryKind;
  table_name: string;
  capabilities: CodexRunCapability[];
  patch_count: number;
  verification_count: number;
  repair_status: CodexRunPhaseStatus;
  run_payload?: CodexRun | string;
  created_at: Date;
}

interface CodexSandboxRunRow {
  id: string;
  codex_run_id: string;
  status: CodexSandboxRunStatus;
  patch_status: CodexSandboxRunStatus;
  command_status: CodexSandboxRunStatus;
  run_payload?: CodexSandboxRun | string;
  created_at: Date;
}

interface CodexSandboxApplyRunRow {
  id: string;
  codex_run_id: string;
  sandbox_run_id: string;
  status: CodexSandboxApplyResult["status"];
  actor_type: string | null;
  actor_id: string | null;
  actor_email: string | null;
  run_payload?: CodexSandboxApplyResult | string;
  created_at: Date;
}

interface AuthUserRow {
  id: string;
  project_id: string;
  email: string;
  phone_number: string | null;
  status: AuthUser["status"];
  created_at: Date;
  last_sign_in_at: Date | null;
  email_verified_at: Date | null;
  phone_verified_at: Date | null;
  password_hash?: string;
}

interface AuthSessionUserRow extends AuthUserRow {
  session_id: string;
}

interface TeamMemberRow {
  id: string;
  project_id: string;
  account_id: string;
  email: string;
  role: TeamRole;
  status: TeamMemberStatus;
  invited_by: string | null;
  joined_at: Date | null;
  invited_at: Date;
  last_active_at: Date | null;
}

interface TeamInvitationRow {
  id: string;
  project_id: string;
  email: string;
  role: TeamRole;
  status: 'pending' | 'accepted' | 'expired' | 'cancelled';
  invited_by: string;
  invited_at: Date;
  expires_at: Date;
  accepted_at: Date | null;
  token: string;
}

function mapTeamMember(row: TeamMemberRow): TeamMember {
  return {
    id: row.id,
    projectId: row.project_id,
    accountId: row.account_id,
    email: row.email,
    role: row.role,
    status: row.status,
    invitedBy: row.invited_by || undefined,
    joinedAt: row.joined_at?.toISOString(),
    invitedAt: row.invited_at.toISOString(),
    lastActiveAt: row.last_active_at?.toISOString()
  };
}

function mapTeamInvitation(row: TeamInvitationRow): TeamInvitation {
  return {
    id: row.id,
    projectId: row.project_id,
    email: row.email,
    role: row.role,
    status: row.status,
    invitedBy: row.invited_by,
    invitedAt: row.invited_at.toISOString(),
    expiresAt: row.expires_at.toISOString(),
    acceptedAt: row.accepted_at?.toISOString(),
    token: row.token
  };
}

interface PasswordResetTokenUserRow extends AuthUserRow {
  reset_id: string;
}

interface EmailVerificationTokenUserRow extends AuthUserRow {
  verification_id: string;
}

interface PhoneVerificationCodeRow {
  verification_id: string;
  phone_number: string;
}

interface ProjectAuthConfigRow {
  project_id: string;
  email_password_enabled: boolean;
  sign_up_enabled: boolean;
  session_ttl_seconds: number;
  max_active_sessions_per_user: number;
  updated_at: Date;
}

interface AuthAuditLogRow {
  id: string;
  project_id: string;
  actor_type: AuthAuditLog["actorType"];
  actor_id: string | null;
  user_id: string | null;
  action: AuthAuditAction;
  metadata: Record<string, unknown>;
  created_at: Date;
}

interface StorageBucketRow {
  id: string;
  project_id: string;
  name: string;
  visibility: StorageBucket["visibility"];
  provider: StorageBucket["provider"];
  created_at: Date;
}

interface StorageObjectRow {
  id: string;
  project_id: string;
  bucket_id: string;
  bucket_name: string;
  path: string;
  size_bytes: string | number;
  content_type: string | null;
  public_url: string | null;
  created_at: Date;
}

function createId(prefix: string): string {
  return `${prefix}_${crypto.randomUUID().replaceAll("-", "").slice(0, 16)}`;
}

function mapProject(row: ProjectRow): LingBaseProject {
  return {
    id: row.id,
    name: row.name,
    region: row.region,
    status: row.status,
    ...(row.owner_account_id ? { ownerAccountId: row.owner_account_id } : {}),
    createdAt: row.created_at.toISOString()
  };
}

function mapPlatformAccount(row: PlatformAccountRow): PlatformAccount {
  return {
    id: row.id,
    email: row.email,
    role: row.role,
    status: row.status,
    plan: row.plan,
    createdAt: row.created_at.toISOString(),
    ...(row.last_sign_in_at ? { lastSignInAt: row.last_sign_in_at.toISOString() } : {})
  };
}

function mapApiKey(row: ApiKeyRow): ProjectApiKey {
  return {
    id: row.id,
    projectId: row.project_id,
    name: row.name,
    prefix: row.key_prefix,
    scopes: (row.scopes ?? ["read", "write"]) as import("@lingbase/shared").ApiKeyScope[],
    createdAt: row.created_at.toISOString(),
    ...(row.last_used_at ? { lastUsedAt: row.last_used_at.toISOString() } : {}),
    ...(row.revoked_at ? { revokedAt: row.revoked_at.toISOString() } : {})
  };
}

function mapBillingOrder(row: BillingOrderRow): BillingOrder {
  return {
    id: row.id,
    accountId: row.account_id,
    packageId: row.package_id,
    provider: row.provider,
    outTradeNo: row.out_trade_no,
    amountCents: row.amount_cents,
    currency: row.currency,
    status: row.status,
    ...(row.payment_url ? { paymentUrl: row.payment_url } : {}),
    ...(row.code_url ? { codeUrl: row.code_url } : {}),
    ...(row.provider_trade_no ? { providerTradeNo: row.provider_trade_no } : {}),
    ...(row.paid_at ? { paidAt: row.paid_at.toISOString() } : {}),
    createdAt: row.created_at.toISOString(),
    updatedAt: row.updated_at.toISOString()
  };
}

function mapPilotLead(row: PilotLeadRow): PilotLead {
  return {
    id: row.id,
    ...(row.name ? { name: row.name } : {}),
    ...(row.company ? { company: row.company } : {}),
    contact: row.contact,
    projectType: row.project_type,
    currentStage: row.current_stage,
    mainPain: row.main_pain,
    ...(row.source_path ? { sourcePath: row.source_path } : {}),
    status: row.status,
    ...(row.score !== null ? { score: row.score } : {}),
    ...(row.notes ? { notes: row.notes } : {}),
    createdAt: row.created_at.toISOString(),
    updatedAt: row.updated_at.toISOString()
  };
}

function mapAiRelayRequest(row: AiRelayRequestRow): AiRelayUsageRecord {
  return {
    id: row.id,
    projectId: row.project_id,
    ...(row.account_id ? { accountId: row.account_id } : {}),
    provider: row.provider,
    ...(row.model ? { model: row.model } : {}),
    status: row.status,
    ...(row.upstream_status ? { upstreamStatus: row.upstream_status } : {}),
    promptTokensEstimate: row.prompt_tokens_estimate,
    completionTokensEstimate: row.completion_tokens_estimate,
    totalTokensEstimate: row.total_tokens_estimate,
    latencyMs: row.latency_ms,
    ...(row.error_code ? { errorCode: row.error_code } : {}),
    createdAt: row.created_at.toISOString()
  };
}

function mapCodexRunHistory(row: CodexRunRow): CodexRunHistoryItem {
  return {
    id: row.id,
    objective: row.objective,
    repositoryKind: row.repository_kind,
    ...(row.project_id ? { projectId: row.project_id } : {}),
    tableName: row.table_name,
    capabilities: row.capabilities,
    patchCount: row.patch_count,
    verificationCount: row.verification_count,
    repairStatus: row.repair_status,
    createdAt: row.created_at.toISOString()
  };
}

function mapCodexRun(row: Pick<CodexRunRow, "run_payload" | "created_at">): CodexRun {
  const payload = typeof row.run_payload === "string"
    ? JSON.parse(row.run_payload) as CodexRun
    : row.run_payload;

  if (!payload) {
    throw new Error("Forge run payload is missing.");
  }

  return {
    ...payload,
    createdAt: payload.createdAt ?? row.created_at.toISOString()
  };
}

function mapCodexSandboxRun(row: Pick<CodexSandboxRunRow, "run_payload" | "created_at">): CodexSandboxRun {
  const payload = typeof row.run_payload === "string"
    ? JSON.parse(row.run_payload) as CodexSandboxRun
    : row.run_payload;

  if (!payload) {
    throw new Error("Forge sandbox run payload is missing.");
  }

  return {
    ...payload,
    forgeRunId: payload.forgeRunId ?? payload.codexRunId,
    codexRunId: payload.codexRunId ?? payload.forgeRunId,
    changeSet: payload.changeSet ?? [],
    createdAt: payload.createdAt ?? row.created_at.toISOString()
  };
}

function mapCodexSandboxApplyRun(
  row: Pick<CodexSandboxApplyRunRow, "run_payload" | "created_at">
): CodexSandboxApplyResult {
  const payload = typeof row.run_payload === "string"
    ? JSON.parse(row.run_payload) as CodexSandboxApplyResult
    : row.run_payload;

  if (!payload) {
    throw new Error("Forge sandbox apply run payload is missing.");
  }

  return {
    ...payload,
    forgeRunId: payload.forgeRunId ?? payload.codexRunId,
    codexRunId: payload.codexRunId ?? payload.forgeRunId,
    changeSet: payload.changeSet ?? [],
    checks: payload.checks ?? [],
    createdAt: payload.createdAt ?? row.created_at.toISOString()
  };
}

function mapAuthUser(row: AuthUserRow): AuthUser {
  return {
    id: row.id,
    projectId: row.project_id,
    email: row.email,
    ...(row.phone_number ? { phoneNumber: row.phone_number } : {}),
    status: row.status,
    createdAt: row.created_at.toISOString(),
    ...(row.last_sign_in_at ? { lastSignInAt: row.last_sign_in_at.toISOString() } : {}),
    ...(row.email_verified_at ? { emailVerifiedAt: row.email_verified_at.toISOString() } : {}),
    ...(row.phone_verified_at ? { phoneVerifiedAt: row.phone_verified_at.toISOString() } : {})
  };
}

function createPhoneAuthEmail(phoneNumber: string): string {
  return `${phoneNumber.replace(/^\+/, "")}@phone.auth.lingbase.local`;
}

function createVerificationCode(): string {
  const value = crypto.getRandomValues(new Uint32Array(1))[0] ?? 0;
  return String(value % 1_000_000).padStart(6, "0");
}

function mapProjectAuthConfig(row: ProjectAuthConfigRow): ProjectAuthConfig {
  return {
    projectId: row.project_id,
    emailPasswordEnabled: row.email_password_enabled,
    signUpEnabled: row.sign_up_enabled,
    sessionTtlSeconds: row.session_ttl_seconds,
    maxActiveSessionsPerUser: row.max_active_sessions_per_user,
    updatedAt: row.updated_at.toISOString()
  };
}

function mapAuthAuditLog(row: AuthAuditLogRow): AuthAuditLog {
  return {
    id: row.id,
    projectId: row.project_id,
    actorType: row.actor_type,
    ...(row.actor_id ? { actorId: row.actor_id } : {}),
    ...(row.user_id ? { userId: row.user_id } : {}),
    action: row.action,
    metadata: row.metadata,
    createdAt: row.created_at.toISOString()
  };
}

function mapStorageBucket(row: StorageBucketRow): StorageBucket {
  return {
    id: row.id,
    projectId: row.project_id,
    name: row.name,
    visibility: row.visibility,
    provider: row.provider,
    createdAt: row.created_at.toISOString()
  };
}

function mapStorageObject(row: StorageObjectRow): StorageObject {
  return {
    id: row.id,
    projectId: row.project_id,
    bucketId: row.bucket_id,
    bucketName: row.bucket_name,
    path: row.path,
    size: Number(row.size_bytes),
    ...(row.content_type ? { contentType: row.content_type } : {}),
    ...(row.public_url ? { publicUrl: row.public_url } : {}),
    createdAt: row.created_at.toISOString()
  };
}

export class LingBaseStore {
  constructor(
    private readonly pool: Pool,
    private readonly apiKeyPepper: string,
    private readonly jwtSecret: string,
    private readonly sessionTtlSeconds: number
  ) {}

  async createPlatformAccount(input: CreatePlatformAccountInput): Promise<PlatformAccount> {
    const email = input.email.trim().toLowerCase();
    const result = await this.pool.query<PlatformAccountRow>(
      `
        insert into lingbase_control.platform_accounts (id, email, password_hash, role, plan, status)
        values ($1, $2, $3, $4, $5, 'active')
        returning id, email, role, status, plan, created_at, last_sign_in_at
      `,
      [
        createId("acct"),
        email,
        hashPassword(input.password),
        input.role ?? "user",
        input.plan ?? "free"
      ]
    );

    return mapPlatformAccount(result.rows[0]!);
  }

  async signInPlatformAccount(input: PlatformSignInInput): Promise<PlatformSession | undefined> {
    const email = input.email.trim().toLowerCase();
    const accountResult = await this.pool.query<PlatformAccountRow>(
      `
        select id, email, password_hash, role, status, plan, created_at, last_sign_in_at
        from lingbase_control.platform_accounts
        where lower(email) = lower($1)
      `,
      [email]
    );
    const accountRow = accountResult.rows[0];

    if (!accountRow || accountRow.status !== "active" || !accountRow.password_hash) {
      return undefined;
    }

    if (!verifyPassword(input.password, accountRow.password_hash)) {
      return undefined;
    }

    await this.pool.query(
      `
        update lingbase_control.platform_accounts
        set last_sign_in_at = now()
        where id = $1
      `,
      [accountRow.id]
    );

    const accessToken = createOpaqueSecret("bv_platform");
    const expiresAt = new Date(Date.now() + this.sessionTtlSeconds * 1000);
    await this.pool.query(
      `
        insert into lingbase_control.platform_sessions (id, account_id, token_hash, expires_at)
        values ($1, $2, $3, $4)
      `,
      [createId("psess"), accountRow.id, hashApiKey(accessToken, this.apiKeyPepper), expiresAt]
    );

    return {
      account: mapPlatformAccount({ ...accountRow, last_sign_in_at: new Date() }),
      accessToken,
      expiresAt: expiresAt.toISOString()
    };
  }

  async verifyPlatformSession(accessToken: string): Promise<PlatformAccount | undefined> {
    const tokenHash = hashApiKey(accessToken, this.apiKeyPepper);
    const result = await this.pool.query<PlatformSessionRow>(
      `
        select
          s.id as session_id,
          s.expires_at,
          a.id,
          a.email,
          a.role,
          a.status,
          a.plan,
          a.created_at,
          a.last_sign_in_at
        from lingbase_control.platform_sessions s
        join lingbase_control.platform_accounts a on a.id = s.account_id
        where s.token_hash = $1
          and s.revoked_at is null
          and s.expires_at > now()
          and a.status = 'active'
      `,
      [tokenHash]
    );
    const row = result.rows[0];
    return row ? mapPlatformAccount(row) : undefined;
  }

  async getPlatformAccount(accountId: string): Promise<PlatformAccount | undefined> {
    const result = await this.pool.query<PlatformAccountRow>(
      `
        select id, email, role, status, plan, created_at, last_sign_in_at
        from lingbase_control.platform_accounts
        where id = $1
      `,
      [accountId]
    );
    const row = result.rows[0];
    return row ? mapPlatformAccount(row) : undefined;
  }

  async countOwnedProjects(ownerAccountId: string): Promise<number> {
    const result = await this.pool.query<{ count: string }>(
      `
        select count(*)::text as count
        from lingbase_control.projects
        where owner_account_id = $1 and status = 'active'
      `,
      [ownerAccountId]
    );

    return Number(result.rows[0]?.count ?? 0);
  }

  async listProjects(ownerAccountId?: string): Promise<LingBaseProject[]> {
    if (ownerAccountId) {
      const result = await this.pool.query<ProjectRow>(
        `
          select id, name, region, status, owner_account_id, created_at
          from lingbase_control.projects
          where owner_account_id = $1
          order by created_at desc
        `,
        [ownerAccountId]
      );

      return result.rows.map(mapProject);
    }

    const result = await this.pool.query<ProjectRow>(`
      select id, name, region, status, owner_account_id, created_at
      from lingbase_control.projects
      order by created_at desc
    `);

    return result.rows.map(mapProject);
  }

  async createProject(input: CreateProjectInput, ownerAccountId?: string): Promise<LingBaseProject> {
    const result = await this.pool.query<ProjectRow>(
      `
        insert into lingbase_control.projects (id, name, region, status, owner_account_id)
        values ($1, $2, $3, 'active', $4)
        returning id, name, region, status, owner_account_id, created_at
      `,
      [createId("proj"), input.name.trim(), input.region ?? "local", ownerAccountId ?? null]
    );

    return mapProject(result.rows[0]!);
  }

  async getProject(projectId: string): Promise<LingBaseProject | undefined> {
    const result = await this.pool.query<ProjectRow>(
      `
        select id, name, region, status, owner_account_id, created_at
        from lingbase_control.projects
        where id = $1
      `,
      [projectId]
    );

    const row = result.rows[0];
    return row ? mapProject(row) : undefined;
  }

  async listApiKeys(projectId: string): Promise<ProjectApiKey[]> {
    const result = await this.pool.query<ApiKeyRow>(
      `
        select id, project_id, name, key_prefix, created_at
          , last_used_at, revoked_at
        from lingbase_control.project_api_keys
        where project_id = $1 and revoked_at is null
        order by created_at desc
      `,
      [projectId]
    );

    return result.rows.map(mapApiKey);
  }

  async createApiKey(
    projectId: string,
    input: CreateApiKeyInput
  ): Promise<CreatedProjectApiKey> {
    const { rawKey, prefix, hash } = createProjectApiKeySecret(this.apiKeyPepper);



    const result = await this.pool.query<ApiKeyRow>(
      `
        insert into lingbase_control.project_api_keys (id, project_id, name, key_hash, key_prefix)
        values ($1, $2, $3, $4, $5)
        returning id, project_id, name, key_prefix, created_at, last_used_at, revoked_at
      `,
      [createId("key"), projectId, input.name.trim(), hash, prefix]
    );

    return {
      ...mapApiKey(result.rows[0]!),
      rawKey
    };
  }

  async revokeApiKey(projectId: string, keyId: string): Promise<boolean> {
    const result = await this.pool.query(
      `
        update lingbase_control.project_api_keys
        set revoked_at = now()
        where project_id = $1 and id = $2 and revoked_at is null
      `,
      [projectId, keyId]
    );

    return (result.rowCount ?? 0) > 0;
  }

  async createBillingOrder(input: {
    accountId: string;
    packageId: string;
    provider: BillingPaymentProvider;
    outTradeNo: string;
    amountCents: number;
    paymentUrl?: string;
    codeUrl?: string;
  }): Promise<BillingOrder> {
    const result = await this.pool.query<BillingOrderRow>(
      `
        insert into lingbase_control.billing_orders (
          id,
          account_id,
          package_id,
          provider,
          out_trade_no,
          amount_cents,
          payment_url,
          code_url
        )
        values ($1, $2, $3, $4, $5, $6, $7, $8)
        returning
          id,
          account_id,
          package_id,
          provider,
          out_trade_no,
          amount_cents,
          currency,
          status,
          payment_url,
          code_url,
          provider_trade_no,
          paid_at,
          created_at,
          updated_at
      `,
      [
        createId("bill"),
        input.accountId,
        input.packageId,
        input.provider,
        input.outTradeNo,
        input.amountCents,
        input.paymentUrl ?? null,
        input.codeUrl ?? null
      ]
    );

    return mapBillingOrder(result.rows[0]!);
  }

  async updateBillingOrderPayment(input: {
    orderId: string;
    paymentUrl?: string;
    codeUrl?: string;
  }): Promise<BillingOrder | undefined> {
    const result = await this.pool.query<BillingOrderRow>(
      `
        update lingbase_control.billing_orders
        set
          payment_url = coalesce($2, payment_url),
          code_url = coalesce($3, code_url),
          updated_at = now()
        where id = $1
        returning
          id,
          account_id,
          package_id,
          provider,
          out_trade_no,
          amount_cents,
          currency,
          status,
          payment_url,
          code_url,
          provider_trade_no,
          paid_at,
          created_at,
          updated_at
      `,
      [input.orderId, input.paymentUrl ?? null, input.codeUrl ?? null]
    );
    const row = result.rows[0];
    return row ? mapBillingOrder(row) : undefined;
  }

  async markBillingOrderPaid(input: {
    outTradeNo: string;
    providerTradeNo?: string;
  }): Promise<BillingOrder | undefined> {
    const result = await this.pool.query<BillingOrderRow>(
      `
        update lingbase_control.billing_orders
        set
          status = 'paid',
          provider_trade_no = coalesce($2, provider_trade_no),
          paid_at = coalesce(paid_at, now()),
          updated_at = now()
        where out_trade_no = $1
        returning
          id,
          account_id,
          package_id,
          provider,
          out_trade_no,
          amount_cents,
          currency,
          status,
          payment_url,
          code_url,
          provider_trade_no,
          paid_at,
          created_at,
          updated_at
      `,
      [input.outTradeNo, input.providerTradeNo ?? null]
    );
    const row = result.rows[0];
    return row ? mapBillingOrder(row) : undefined;
  }

  async listBillingOrders(accountId: string, limit = 50): Promise<BillingOrder[]> {
    const parsedLimit = Number.isFinite(limit) ? limit : 50;
    const safeLimit = Math.min(Math.max(Math.floor(parsedLimit), 1), 200);
    const result = await this.pool.query<BillingOrderRow>(
      `
        select
          id,
          account_id,
          package_id,
          provider,
          out_trade_no,
          amount_cents,
          currency,
          status,
          payment_url,
          code_url,
          provider_trade_no,
          paid_at,
          created_at,
          updated_at
        from lingbase_control.billing_orders
        where account_id = $1
        order by created_at desc
        limit $2
      `,
      [accountId, safeLimit]
    );

    return result.rows.map(mapBillingOrder);
  }

  async createPilotLead(input: CreatePilotLeadInput): Promise<PilotLead> {
    const result = await this.pool.query<PilotLeadRow>(
      `
        insert into lingbase_control.pilot_leads (
          id,
          name,
          company,
          contact,
          project_type,
          current_stage,
          main_pain,
          source_path
        )
        values ($1, $2, $3, $4, $5, $6, $7, $8)
        returning
          id,
          name,
          company,
          contact,
          project_type,
          current_stage,
          main_pain,
          source_path,
          status,
          score,
          notes,
          created_at,
          updated_at
      `,
      [
        createId("lead"),
        input.name?.trim() || null,
        input.company?.trim() || null,
        input.contact.trim(),
        input.projectType.trim(),
        input.currentStage.trim(),
        input.mainPain.trim(),
        input.sourcePath?.trim() || null
      ]
    );

    return mapPilotLead(result.rows[0]!);
  }

  async listPilotLeads(limit = 50): Promise<PilotLead[]> {
    const parsedLimit = Number.isFinite(limit) ? limit : 50;
    const safeLimit = Math.min(Math.max(Math.floor(parsedLimit), 1), 200);
    const result = await this.pool.query<PilotLeadRow>(
      `
        select
          id,
          name,
          company,
          contact,
          project_type,
          current_stage,
          main_pain,
          source_path,
          status,
          score,
          notes,
          created_at,
          updated_at
        from lingbase_control.pilot_leads
        order by created_at desc
        limit $1
      `,
      [safeLimit]
    );

    return result.rows.map(mapPilotLead);
  }

  async updatePilotLead(leadId: string, input: UpdatePilotLeadInput): Promise<PilotLead | undefined> {
    const result = await this.pool.query<PilotLeadRow>(
      `
        update lingbase_control.pilot_leads
        set
          status = coalesce($2, status),
          score = coalesce($3, score),
          notes = coalesce($4, notes),
          updated_at = now()
        where id = $1
        returning
          id,
          name,
          company,
          contact,
          project_type,
          current_stage,
          main_pain,
          source_path,
          status,
          score,
          notes,
          created_at,
          updated_at
      `,
      [leadId, input.status ?? null, input.score ?? null, input.notes ?? null]
    );

    const row = result.rows[0];
    return row ? mapPilotLead(row) : undefined;
  }

  async verifyApiKey(projectId: string, rawKey: string): Promise<VerifiedProjectApiKey | undefined> {
    const keyHash = hashApiKey(rawKey, this.apiKeyPepper);
    const result = await this.pool.query<ApiKeyRow>(
      `
        update lingbase_control.project_api_keys
        set last_used_at = now()
        where project_id = $1 and key_hash = $2 and revoked_at is null
        returning id, project_id, name, key_prefix, created_at, last_used_at, revoked_at
      `,
      [projectId, keyHash]
    );
    const row = result.rows[0];

    if (!row) {
      return undefined;
    }

    return {
      id: row.id,
      projectId: row.project_id,
      name: row.name,
      prefix: row.key_prefix,
      scopes: (row.scopes ?? ["read", "write"]) as import("@lingbase/shared").ApiKeyScope[]
    };
  }

  async createAiRelayRequest(input: {
    projectId: string;
    accountId?: string;
    provider: AiRelayUsageRecord["provider"];
    model?: string;
    status: AiRelayUsageRecord["status"];
    upstreamStatus?: number;
    promptTokensEstimate: number;
    completionTokensEstimate: number;
    totalTokensEstimate: number;
    latencyMs: number;
    errorCode?: string;
  }): Promise<AiRelayUsageRecord> {
    const result = await this.pool.query<AiRelayRequestRow>(
      `
        insert into lingbase_control.ai_relay_requests (
          id,
          project_id,
          account_id,
          provider,
          model,
          status,
          upstream_status,
          prompt_tokens_estimate,
          completion_tokens_estimate,
          total_tokens_estimate,
          latency_ms,
          error_code
        )
        values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
        returning
          id,
          project_id,
          account_id,
          provider,
          model,
          status,
          upstream_status,
          prompt_tokens_estimate,
          completion_tokens_estimate,
          total_tokens_estimate,
          latency_ms,
          error_code,
          created_at
      `,
      [
        createId("aireq"),
        input.projectId,
        input.accountId ?? null,
        input.provider,
        input.model ?? null,
        input.status,
        input.upstreamStatus ?? null,
        input.promptTokensEstimate,
        input.completionTokensEstimate,
        input.totalTokensEstimate,
        input.latencyMs,
        input.errorCode ?? null
      ]
    );

    return mapAiRelayRequest(result.rows[0]!);
  }

  async listAiRelayRequests(projectId: string, limit = 50): Promise<AiRelayUsageRecord[]> {
    const parsedLimit = Number.isFinite(limit) ? limit : 50;
    const safeLimit = Math.min(Math.max(Math.floor(parsedLimit), 1), 200);
    const result = await this.pool.query<AiRelayRequestRow>(
      `
        select
          id,
          project_id,
          account_id,
          provider,
          model,
          status,
          upstream_status,
          prompt_tokens_estimate,
          completion_tokens_estimate,
          total_tokens_estimate,
          latency_ms,
          error_code,
          created_at
        from lingbase_control.ai_relay_requests
        where project_id = $1
        order by created_at desc
        limit $2
      `,
      [projectId, safeLimit]
    );

    return result.rows.map(mapAiRelayRequest);
  }

  async getAiRelayUsageSummary(projectId: string): Promise<AiRelayUsageSummary> {
    const result = await this.pool.query<{
      request_count: string;
      success_count: string;
      upstream_error_count: string;
      prompt_tokens_estimate: string;
      completion_tokens_estimate: string;
      total_tokens_estimate: string;
    }>(
      `
        select
          count(*)::text as request_count,
          count(*) filter (where status = 'success')::text as success_count,
          count(*) filter (where status = 'upstream_error')::text as upstream_error_count,
          coalesce(sum(prompt_tokens_estimate), 0)::text as prompt_tokens_estimate,
          coalesce(sum(completion_tokens_estimate), 0)::text as completion_tokens_estimate,
          coalesce(sum(total_tokens_estimate), 0)::text as total_tokens_estimate
        from lingbase_control.ai_relay_requests
        where project_id = $1
      `,
      [projectId]
    );
    const row = result.rows[0];

    return {
      projectId,
      requestCount: Number(row?.request_count ?? 0),
      successCount: Number(row?.success_count ?? 0),
      upstreamErrorCount: Number(row?.upstream_error_count ?? 0),
      promptTokensEstimate: Number(row?.prompt_tokens_estimate ?? 0),
      completionTokensEstimate: Number(row?.completion_tokens_estimate ?? 0),
      totalTokensEstimate: Number(row?.total_tokens_estimate ?? 0)
    };
  }

  async getAiRelayAccountTokenUsage(accountId: string, since: Date): Promise<number> {
    const result = await this.pool.query<{ total_tokens_estimate: string }>(
      `
        select coalesce(sum(total_tokens_estimate), 0)::text as total_tokens_estimate
        from lingbase_control.ai_relay_requests
        where account_id = $1 and created_at >= $2
      `,
      [accountId, since]
    );

    return Number(result.rows[0]?.total_tokens_estimate ?? 0);
  }

  async createCodexRun(run: CodexRun): Promise<CodexRun> {
    const repairStatus = run.phases.find((phase) => phase.id === "repair")?.status ?? "manual";
    const result = await this.pool.query<Pick<CodexRunRow, "run_payload" | "created_at">>(
      `
        insert into lingbase_control.codex_runs (
          id,
          project_id,
          objective,
          repository_kind,
          table_name,
          capabilities,
          patch_count,
          verification_count,
          repair_status,
          run_payload,
          created_at
        )
        values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
        on conflict (id) do update
        set
          project_id = excluded.project_id,
          objective = excluded.objective,
          repository_kind = excluded.repository_kind,
          table_name = excluded.table_name,
          capabilities = excluded.capabilities,
          patch_count = excluded.patch_count,
          verification_count = excluded.verification_count,
          repair_status = excluded.repair_status,
          run_payload = excluded.run_payload
        returning run_payload, created_at
      `,
      [
        run.id,
        run.projectId ?? null,
        run.objective,
        run.repositoryKind,
        run.tableName,
        run.capabilities,
        run.patches.length,
        run.verification.length,
        repairStatus,
        run,
        run.createdAt
      ]
    );

    return mapCodexRun(result.rows[0]!);
  }

  async createForgeRun(run: CodexRun): Promise<CodexRun> {
    return this.createCodexRun(run);
  }

  async listCodexRunHistory(limit = 20): Promise<CodexRunHistoryItem[]> {
    const parsedLimit = Number.isFinite(limit) ? limit : 20;
    const safeLimit = Math.min(Math.max(Math.floor(parsedLimit), 1), 50);
    const result = await this.pool.query<CodexRunRow>(
      `
        select
          id,
          project_id,
          objective,
          repository_kind,
          table_name,
          capabilities,
          patch_count,
          verification_count,
          repair_status,
          created_at
        from lingbase_control.codex_runs
        order by created_at desc
        limit $1
      `,
      [safeLimit]
    );

    return result.rows.map(mapCodexRunHistory);
  }

  async listForgeRunHistory(limit = 20): Promise<CodexRunHistoryItem[]> {
    return this.listCodexRunHistory(limit);
  }

  async getCodexRun(runId: string): Promise<CodexRun | undefined> {
    const result = await this.pool.query<Pick<CodexRunRow, "run_payload" | "created_at">>(
      `
        select run_payload, created_at
        from lingbase_control.codex_runs
        where id = $1
      `,
      [runId]
    );
    const row = result.rows[0];
    return row ? mapCodexRun(row) : undefined;
  }

  async getForgeRun(runId: string): Promise<CodexRun | undefined> {
    return this.getCodexRun(runId);
  }

  async createCodexSandboxRun(sandboxRun: CodexSandboxRun): Promise<CodexSandboxRun> {
    const result = await this.pool.query<Pick<CodexSandboxRunRow, "run_payload" | "created_at">>(
      `
        insert into lingbase_control.codex_sandbox_runs (
          id,
          codex_run_id,
          status,
          patch_status,
          command_status,
          run_payload,
          created_at
        )
        values ($1, $2, $3, $4, $5, $6, $7)
        returning run_payload, created_at
      `,
      [
        sandboxRun.id,
        sandboxRun.forgeRunId ?? sandboxRun.codexRunId,
        sandboxRun.status,
        sandboxRun.patchStatus,
        sandboxRun.commandStatus,
        sandboxRun,
        sandboxRun.createdAt
      ]
    );

    return mapCodexSandboxRun(result.rows[0]!);
  }

  async createForgeSandboxRun(sandboxRun: CodexSandboxRun): Promise<CodexSandboxRun> {
    return this.createCodexSandboxRun(sandboxRun);
  }

  async listCodexSandboxRuns(codexRunId: string, limit = 10): Promise<CodexSandboxRun[]> {
    const parsedLimit = Number.isFinite(limit) ? limit : 10;
    const safeLimit = Math.min(Math.max(Math.floor(parsedLimit), 1), 20);
    const result = await this.pool.query<Pick<CodexSandboxRunRow, "run_payload" | "created_at">>(
      `
        select run_payload, created_at
        from lingbase_control.codex_sandbox_runs
        where codex_run_id = $1
        order by created_at desc
        limit $2
      `,
      [codexRunId, safeLimit]
    );

    return result.rows.map(mapCodexSandboxRun);
  }

  async listForgeSandboxRuns(forgeRunId: string, limit = 10): Promise<CodexSandboxRun[]> {
    return this.listCodexSandboxRuns(forgeRunId, limit);
  }

  async createCodexSandboxApplyRun(applyResult: CodexSandboxApplyResult): Promise<CodexSandboxApplyResult> {
    const result = await this.pool.query<Pick<CodexSandboxApplyRunRow, "run_payload" | "created_at">>(
      `
        insert into lingbase_control.codex_sandbox_apply_runs (
          id,
          codex_run_id,
          sandbox_run_id,
          status,
          actor_type,
          actor_id,
          actor_email,
          run_payload,
          created_at
        )
        values ($1, $2, $3, $4, $5, $6, $7, $8, $9)
        returning run_payload, created_at
      `,
      [
        applyResult.id,
        applyResult.forgeRunId ?? applyResult.codexRunId,
        applyResult.sandboxRunId,
        applyResult.status,
        applyResult.actor?.type ?? null,
        applyResult.actor?.id ?? null,
        applyResult.actor?.email ?? null,
        applyResult,
        applyResult.createdAt
      ]
    );

    return mapCodexSandboxApplyRun(result.rows[0]!);
  }

  async createForgeSandboxApplyRun(applyResult: CodexSandboxApplyResult): Promise<CodexSandboxApplyResult> {
    return this.createCodexSandboxApplyRun(applyResult);
  }

  async listCodexSandboxApplyRuns(
    codexRunId: string,
    sandboxRunId: string,
    limit = 10
  ): Promise<CodexSandboxApplyResult[]> {
    const parsedLimit = Number.isFinite(limit) ? limit : 10;
    const safeLimit = Math.min(Math.max(Math.floor(parsedLimit), 1), 20);
    const result = await this.pool.query<Pick<CodexSandboxApplyRunRow, "run_payload" | "created_at">>(
      `
        select run_payload, created_at
        from lingbase_control.codex_sandbox_apply_runs
        where codex_run_id = $1 and sandbox_run_id = $2
        order by created_at desc
        limit $3
      `,
      [codexRunId, sandboxRunId, safeLimit]
    );

    return result.rows.map(mapCodexSandboxApplyRun);
  }

  async listForgeSandboxApplyRuns(
    forgeRunId: string,
    sandboxRunId: string,
    limit = 10
  ): Promise<CodexSandboxApplyResult[]> {
    return this.listCodexSandboxApplyRuns(forgeRunId, sandboxRunId, limit);
  }

  async getAuthConfig(projectId: string): Promise<ProjectAuthConfig> {
    const result = await this.pool.query<ProjectAuthConfigRow>(
      `
        insert into lingbase_control.project_auth_configs (
          project_id,
          email_password_enabled,
          sign_up_enabled,
          session_ttl_seconds,
          max_active_sessions_per_user
        )
        values ($1, $2, $3, $4, $5)
        on conflict (project_id) do update
        set project_id = excluded.project_id
        returning
          project_id,
          email_password_enabled,
          sign_up_enabled,
          session_ttl_seconds,
          max_active_sessions_per_user,
          updated_at
      `,
      [
        projectId,
        defaultAuthConfig.emailPasswordEnabled,
        defaultAuthConfig.signUpEnabled,
        defaultAuthConfig.sessionTtlSeconds,
        defaultAuthConfig.maxActiveSessionsPerUser
      ]
    );

    return mapProjectAuthConfig(result.rows[0]!);
  }

  async updateAuthConfig(
    projectId: string,
    input: UpdateProjectAuthConfigInput
  ): Promise<ProjectAuthConfig> {
    const current = await this.getAuthConfig(projectId);
    const next = normalizeAuthConfigUpdate({
      emailPasswordEnabled: input.emailPasswordEnabled ?? current.emailPasswordEnabled,
      signUpEnabled: input.signUpEnabled ?? current.signUpEnabled,
      sessionTtlSeconds: input.sessionTtlSeconds ?? current.sessionTtlSeconds,
      maxActiveSessionsPerUser: input.maxActiveSessionsPerUser ?? current.maxActiveSessionsPerUser
    });
    const result = await this.pool.query<ProjectAuthConfigRow>(
      `
        update lingbase_control.project_auth_configs
        set
          email_password_enabled = $2,
          sign_up_enabled = $3,
          session_ttl_seconds = $4,
          max_active_sessions_per_user = $5,
          updated_at = now()
        where project_id = $1
        returning
          project_id,
          email_password_enabled,
          sign_up_enabled,
          session_ttl_seconds,
          max_active_sessions_per_user,
          updated_at
      `,
      [
        projectId,
        next.emailPasswordEnabled,
        next.signUpEnabled,
        next.sessionTtlSeconds,
        next.maxActiveSessionsPerUser
      ]
    );

    const config = mapProjectAuthConfig(result.rows[0]!);
    await this.createAuthAuditLog({
      projectId,
      actorType: "api_key",
      action: "auth.config.updated",
      metadata: {
        emailPasswordEnabled: config.emailPasswordEnabled,
        signUpEnabled: config.signUpEnabled,
        sessionTtlSeconds: config.sessionTtlSeconds,
        maxActiveSessionsPerUser: config.maxActiveSessionsPerUser
      }
    });

    return config;
  }

  async listAuthAuditLogs(projectId: string, limit = 50): Promise<AuthAuditLog[]> {
    const parsedLimit = Number.isFinite(limit) ? limit : 50;
    const safeLimit = Math.min(Math.max(Math.floor(parsedLimit), 1), 200);
    const result = await this.pool.query<AuthAuditLogRow>(
      `
        select id, project_id, actor_type, actor_id, user_id, action, metadata, created_at
        from lingbase_control.auth_audit_logs
        where project_id = $1
        order by created_at desc
        limit $2
      `,
      [projectId, safeLimit]
    );

    return result.rows.map(mapAuthAuditLog);
  }

  async createAuthAuditLog(input: {
    projectId: string;
    actorType: AuthAuditLog["actorType"];
    actorId?: string;
    userId?: string;
    action: AuthAuditAction;
    metadata?: Record<string, unknown>;
  }): Promise<AuthAuditLog> {
    const result = await this.pool.query<AuthAuditLogRow>(
      `
        insert into lingbase_control.auth_audit_logs (
          id,
          project_id,
          actor_type,
          actor_id,
          user_id,
          action,
          metadata
        )
        values ($1, $2, $3, $4, $5, $6, $7)
        returning id, project_id, actor_type, actor_id, user_id, action, metadata, created_at
      `,
      [
        createId("audit"),
        input.projectId,
        input.actorType,
        input.actorId ?? null,
        input.userId ?? null,
        input.action,
        input.metadata ?? {}
      ]
    );

    return mapAuthAuditLog(result.rows[0]!);
  }

  async listAuthUsers(projectId: string): Promise<AuthUser[]> {
    const result = await this.pool.query<AuthUserRow>(
      `
        select id, project_id, email, phone_number, status, created_at, last_sign_in_at, email_verified_at, phone_verified_at
        from lingbase_control.auth_users
        where project_id = $1
        order by created_at desc
      `,
      [projectId]
    );

    return result.rows.map(mapAuthUser);
  }

  async getAuthUser(projectId: string, userId: string): Promise<AuthUser | undefined> {
    const result = await this.pool.query<AuthUserRow>(
      `
        select id, project_id, email, phone_number, status, created_at, last_sign_in_at, email_verified_at, phone_verified_at
        from lingbase_control.auth_users
        where project_id = $1 and id = $2
      `,
      [projectId, userId]
    );

    const row = result.rows[0];
    return row ? mapAuthUser(row) : undefined;
  }

  async updateAuthUser(
    projectId: string,
    userId: string,
    input: UpdateAuthUserInput
  ): Promise<AuthUser | undefined> {
    const result = await this.pool.query<AuthUserRow>(
      `
        update lingbase_control.auth_users
        set status = $3
        where project_id = $1 and id = $2
        returning id, project_id, email, phone_number, status, created_at, last_sign_in_at, email_verified_at, phone_verified_at
      `,
      [projectId, userId, input.status]
    );

    const row = result.rows[0];
    if (!row) {
      return undefined;
    }

    const user = mapAuthUser(row);
    const revokedSessionCount = user.status === "disabled"
      ? await this.revokeAuthUserSessions(projectId, user.id)
      : 0;
    await this.createAuthAuditLog({
      projectId,
      actorType: "api_key",
      userId,
      action: "auth.user.status_updated",
      metadata: {
        status: user.status,
        revokedSessionCount
      }
    });
    if (revokedSessionCount > 0) {
      await this.createAuthAuditLog({
        projectId,
        actorType: "api_key",
        userId,
        action: "auth.user.sessions_revoked",
        metadata: {
          revokedSessionCount
        }
      });
    }

    return user;
  }

  async signUp(projectId: string, input: SignUpInput): Promise<AuthSession> {
    const authConfig = await this.getAuthConfig(projectId);
    if (!authConfig.emailPasswordEnabled || !authConfig.signUpEnabled) {
      throw new Error("Email/password sign up is disabled for this project.");
    }

    const email = input.email.trim().toLowerCase();
    const passwordHash = hashPassword(input.password);

    const result = await this.pool.query<AuthUserRow>(
      `
        insert into lingbase_control.auth_users (id, project_id, email, password_hash, status)
        values ($1, $2, $3, $4, 'active')
        returning id, project_id, email, phone_number, status, created_at, last_sign_in_at, email_verified_at, phone_verified_at
      `,
      [createId("user"), projectId, email, passwordHash]
    );

    const user = mapAuthUser(result.rows[0]!);
    await this.createAuthAuditLog({
      projectId,
      actorType: "auth_user",
      actorId: user.id,
      userId: user.id,
      action: "auth.user.signed_up",
      metadata: {
        email: user.email
      }
    });

    return this.createSession(user, authConfig);
  }

  async signIn(projectId: string, input: SignInInput): Promise<AuthSession | undefined> {
    const authConfig = await this.getAuthConfig(projectId);
    if (!authConfig.emailPasswordEnabled) {
      return undefined;
    }

    const email = input.email.trim().toLowerCase();
    const result = await this.pool.query<AuthUserRow>(
      `
        select id, project_id, email, phone_number, status, password_hash, created_at, last_sign_in_at, email_verified_at, phone_verified_at
        from lingbase_control.auth_users
        where project_id = $1 and lower(email) = $2
      `,
      [projectId, email]
    );
    const row = result.rows[0];

    if (!row?.password_hash || row.status !== "active") {
      await this.createAuthAuditLog({
        projectId,
        actorType: "system",
        action: "auth.user.signin_failed",
        metadata: {
          email
        }
      });
      return undefined;
    }

    if (!verifyPassword(input.password, row.password_hash)) {
      await this.createAuthAuditLog({
        projectId,
        actorType: "system",
        userId: row.id,
        action: "auth.user.signin_failed",
        metadata: {
          email
        }
      });
      return undefined;
    }

    const updated = await this.pool.query<AuthUserRow>(
      `
        update lingbase_control.auth_users
        set last_sign_in_at = now()
        where id = $1
        returning id, project_id, email, phone_number, status, created_at, last_sign_in_at, email_verified_at, phone_verified_at
      `,
      [row.id]
    );

    const user = mapAuthUser(updated.rows[0]!);
    await this.createAuthAuditLog({
      projectId,
      actorType: "auth_user",
      actorId: user.id,
      userId: user.id,
      action: "auth.user.signed_in",
      metadata: {
        email: user.email
      }
    });

    return this.createSession(user, authConfig);
  }

  async refreshSession(projectId: string, input: RefreshSessionInput): Promise<AuthSession | undefined> {
    const authConfig = await this.getAuthConfig(projectId);
    const refreshTokenHash = hashApiKey(input.refreshToken, this.apiKeyPepper);
    const result = await this.pool.query<AuthSessionUserRow>(
      `
        select
          s.id as session_id,
          u.id,
          u.project_id,
          u.email,
          u.phone_number,
          u.status,
          u.created_at,
          u.last_sign_in_at,
          u.email_verified_at,
          u.phone_verified_at
        from lingbase_control.auth_sessions s
        join lingbase_control.auth_users u on u.id = s.user_id
        where s.project_id = $1
          and s.refresh_token_hash = $2
          and s.revoked_at is null
          and s.expires_at > now()
          and u.status = 'active'
      `,
      [projectId, refreshTokenHash]
    );
    const row = result.rows[0];

    if (!row) {
      await this.createAuthAuditLog({
        projectId,
        actorType: "system",
        action: "auth.session.refresh_failed"
      });
      return undefined;
    }

    await this.pool.query(
      `
        update lingbase_control.auth_sessions
        set revoked_at = now()
        where id = $1
      `,
      [row.session_id]
    );

    const user = mapAuthUser(row);
    await this.createAuthAuditLog({
      projectId,
      actorType: "auth_user",
      actorId: user.id,
      userId: user.id,
      action: "auth.session.refreshed"
    });

    return this.createSession(user, authConfig);
  }

  async signOut(projectId: string, input: SignOutInput): Promise<boolean> {
    const refreshTokenHash = hashApiKey(input.refreshToken, this.apiKeyPepper);
    const result = await this.pool.query(
      `
        update lingbase_control.auth_sessions
        set revoked_at = now()
        where project_id = $1 and refresh_token_hash = $2 and revoked_at is null
      `,
      [projectId, refreshTokenHash]
    );

    const signedOut = (result.rowCount ?? 0) > 0;
    if (signedOut) {
      await this.createAuthAuditLog({
        projectId,
        actorType: "auth_user",
        action: "auth.session.signed_out"
      });
    }

    return signedOut;
  }

  async requestPasswordReset(
    projectId: string,
    input: RequestPasswordResetInput
  ): Promise<RequestedPasswordReset> {
    const email = input.email.trim().toLowerCase();
    const userResult = await this.pool.query<AuthUserRow>(
      `
        select id, project_id, email, phone_number, status, created_at, last_sign_in_at, email_verified_at, phone_verified_at
        from lingbase_control.auth_users
        where project_id = $1 and lower(email) = $2
      `,
      [projectId, email]
    );
    const userRow = userResult.rows[0];

    if (!userRow || userRow.status !== "active") {
      await this.createAuthAuditLog({
        projectId,
        actorType: "system",
        action: "auth.password_reset.failed",
        metadata: { email, reason: "user_not_found_or_disabled" }
      });
      return { ok: true };
    }

    const user = mapAuthUser(userRow);
    const resetToken = createOpaqueSecret("lb_reset");
    const expiresAt = new Date(Date.now() + 30 * 60 * 1000);
    await this.pool.query(
      `
        insert into lingbase_control.auth_password_reset_tokens (
          id,
          project_id,
          user_id,
          token_hash,
          expires_at
        )
        values ($1, $2, $3, $4, $5)
      `,
      [
        createId("reset"),
        projectId,
        user.id,
        hashApiKey(resetToken, this.apiKeyPepper),
        expiresAt
      ]
    );
    await this.createAuthAuditLog({
      projectId,
      actorType: "auth_user",
      actorId: user.id,
      userId: user.id,
      action: "auth.password_reset.requested",
      metadata: { email: user.email }
    });

    return {
      ok: true,
      resetToken,
      expiresAt: expiresAt.toISOString()
    };
  }

  async confirmPasswordReset(
    projectId: string,
    input: ConfirmPasswordResetInput
  ): Promise<boolean> {
    const tokenHash = hashApiKey(input.resetToken, this.apiKeyPepper);
    const result = await this.pool.query<PasswordResetTokenUserRow>(
      `
        select
          t.id as reset_id,
          u.id,
          u.project_id,
          u.email,
          u.phone_number,
          u.status,
          u.created_at,
          u.last_sign_in_at,
          u.email_verified_at,
          u.phone_verified_at
        from lingbase_control.auth_password_reset_tokens t
        join lingbase_control.auth_users u on u.id = t.user_id
        where t.project_id = $1
          and t.token_hash = $2
          and t.used_at is null
          and t.expires_at > now()
          and u.status = 'active'
      `,
      [projectId, tokenHash]
    );
    const row = result.rows[0];

    if (!row) {
      await this.createAuthAuditLog({
        projectId,
        actorType: "system",
        action: "auth.password_reset.failed",
        metadata: { reason: "invalid_or_expired_token" }
      });
      return false;
    }

    const user = mapAuthUser(row);
    await this.pool.query(
      `
        update lingbase_control.auth_users
        set password_hash = $3
        where project_id = $1 and id = $2
      `,
      [projectId, user.id, hashPassword(input.password)]
    );
    await this.pool.query(
      `
        update lingbase_control.auth_password_reset_tokens
        set used_at = now()
        where id = $1
      `,
      [row.reset_id]
    );
    const revokedSessionCount = await this.revokeAuthUserSessions(projectId, user.id);
    await this.createAuthAuditLog({
      projectId,
      actorType: "auth_user",
      actorId: user.id,
      userId: user.id,
      action: "auth.password_reset.confirmed",
      metadata: { revokedSessionCount }
    });

    return true;
  }

  async requestEmailVerification(
    projectId: string,
    input: RequestEmailVerificationInput
  ): Promise<RequestedEmailVerification> {
    const email = input.email.trim().toLowerCase();
    const userResult = await this.pool.query<AuthUserRow>(
      `
        select id, project_id, email, phone_number, status, created_at, last_sign_in_at, email_verified_at, phone_verified_at
        from lingbase_control.auth_users
        where project_id = $1 and lower(email) = $2
      `,
      [projectId, email]
    );
    const userRow = userResult.rows[0];

    if (!userRow || userRow.status !== "active") {
      await this.createAuthAuditLog({
        projectId,
        actorType: "system",
        action: "auth.email_verification.failed",
        metadata: { email, reason: "user_not_found_or_disabled" }
      });
      return { ok: true };
    }

    const user = mapAuthUser(userRow);
    if (user.emailVerifiedAt) {
      return { ok: true };
    }

    const verificationToken = createOpaqueSecret("lb_verify");
    const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000);
    await this.pool.query(
      `
        insert into lingbase_control.auth_email_verification_tokens (
          id,
          project_id,
          user_id,
          token_hash,
          expires_at
        )
        values ($1, $2, $3, $4, $5)
      `,
      [
        createId("verify"),
        projectId,
        user.id,
        hashApiKey(verificationToken, this.apiKeyPepper),
        expiresAt
      ]
    );
    await this.createAuthAuditLog({
      projectId,
      actorType: "auth_user",
      actorId: user.id,
      userId: user.id,
      action: "auth.email_verification.requested",
      metadata: { email: user.email }
    });

    return {
      ok: true,
      verificationToken,
      expiresAt: expiresAt.toISOString()
    };
  }

  async confirmEmailVerification(
    projectId: string,
    input: ConfirmEmailVerificationInput
  ): Promise<boolean> {
    const tokenHash = hashApiKey(input.verificationToken, this.apiKeyPepper);
    const result = await this.pool.query<EmailVerificationTokenUserRow>(
      `
        select
          t.id as verification_id,
          u.id,
          u.project_id,
          u.email,
          u.phone_number,
          u.status,
          u.created_at,
          u.last_sign_in_at,
          u.email_verified_at,
          u.phone_verified_at
        from lingbase_control.auth_email_verification_tokens t
        join lingbase_control.auth_users u on u.id = t.user_id
        where t.project_id = $1
          and t.token_hash = $2
          and t.used_at is null
          and t.expires_at > now()
          and u.status = 'active'
      `,
      [projectId, tokenHash]
    );
    const row = result.rows[0];

    if (!row) {
      await this.createAuthAuditLog({
        projectId,
        actorType: "system",
        action: "auth.email_verification.failed",
        metadata: { reason: "invalid_or_expired_token" }
      });
      return false;
    }

    const user = mapAuthUser(row);
    await this.pool.query(
      `
        update lingbase_control.auth_users
        set email_verified_at = coalesce(email_verified_at, now())
        where project_id = $1 and id = $2
      `,
      [projectId, user.id]
    );
    await this.pool.query(
      `
        update lingbase_control.auth_email_verification_tokens
        set used_at = now()
        where id = $1
      `,
      [row.verification_id]
    );
    await this.createAuthAuditLog({
      projectId,
      actorType: "auth_user",
      actorId: user.id,
      userId: user.id,
      action: "auth.email_verification.confirmed",
      metadata: { email: user.email }
    });

    return true;
  }

  async requestPhoneVerification(
    projectId: string,
    input: RequestPhoneVerificationInput
  ): Promise<RequestedPhoneVerification> {
    const authConfig = await this.getAuthConfig(projectId);
    const phoneNumber = normalizeSmsPhoneNumber(input.phoneNumber);
    const userResult = await this.pool.query<AuthUserRow>(
      `
        select id, project_id, email, phone_number, status, created_at, last_sign_in_at, email_verified_at, phone_verified_at
        from lingbase_control.auth_users
        where project_id = $1 and phone_number = $2
      `,
      [projectId, phoneNumber]
    );
    const user = userResult.rows[0] ? mapAuthUser(userResult.rows[0]!) : undefined;

    if (user?.status === "disabled" || (!user && !authConfig.signUpEnabled)) {
      await this.createAuthAuditLog({
        projectId,
        actorType: "system",
        ...(user ? { userId: user.id } : {}),
        action: "auth.phone_verification.failed",
        metadata: {
          phoneNumber,
          reason: user?.status === "disabled" ? "user_disabled" : "signup_disabled"
        }
      });
      return { ok: true };
    }

    const verificationCode = createVerificationCode();
    const expiresAt = new Date(Date.now() + 10 * 60 * 1000);
    await this.pool.query(
      `
        insert into lingbase_control.auth_phone_verification_codes (
          id,
          project_id,
          phone_number,
          code_hash,
          expires_at
        )
        values ($1, $2, $3, $4, $5)
      `,
      [
        createId("phone_verify"),
        projectId,
        phoneNumber,
        hashApiKey(verificationCode, this.apiKeyPepper),
        expiresAt
      ]
    );
    await this.createAuthAuditLog({
      projectId,
      actorType: user ? "auth_user" : "system",
      ...(user ? { actorId: user.id, userId: user.id } : {}),
      action: "auth.phone_verification.requested",
      metadata: { phoneNumber }
    });

    return {
      ok: true,
      verificationCode,
      expiresAt: expiresAt.toISOString()
    };
  }

  async confirmPhoneVerification(
    projectId: string,
    input: ConfirmPhoneVerificationInput
  ): Promise<AuthSession | undefined> {
    const authConfig = await this.getAuthConfig(projectId);
    const phoneNumber = normalizeSmsPhoneNumber(input.phoneNumber);
    const codeHash = hashApiKey(input.code.trim(), this.apiKeyPepper);
    const verificationResult = await this.pool.query<PhoneVerificationCodeRow>(
      `
        select id as verification_id, phone_number
        from lingbase_control.auth_phone_verification_codes
        where project_id = $1
          and phone_number = $2
          and code_hash = $3
          and used_at is null
          and expires_at > now()
        order by created_at desc
        limit 1
      `,
      [projectId, phoneNumber, codeHash]
    );
    const verification = verificationResult.rows[0];

    if (!verification) {
      await this.createAuthAuditLog({
        projectId,
        actorType: "system",
        action: "auth.phone_verification.failed",
        metadata: { phoneNumber, reason: "invalid_or_expired_code" }
      });
      return undefined;
    }

    const userResult = await this.pool.query<AuthUserRow>(
      `
        select id, project_id, email, phone_number, status, created_at, last_sign_in_at, email_verified_at, phone_verified_at
        from lingbase_control.auth_users
        where project_id = $1 and phone_number = $2
      `,
      [projectId, phoneNumber]
    );
    const existingUser = userResult.rows[0] ? mapAuthUser(userResult.rows[0]!) : undefined;

    if (existingUser?.status === "disabled" || (!existingUser && !authConfig.signUpEnabled)) {
      await this.createAuthAuditLog({
        projectId,
        actorType: "system",
        ...(existingUser ? { userId: existingUser.id } : {}),
        action: "auth.phone_verification.failed",
        metadata: {
          phoneNumber,
          reason: existingUser?.status === "disabled" ? "user_disabled" : "signup_disabled"
        }
      });
      return undefined;
    }

    const user = existingUser
      ? await this.markPhoneUserSignedIn(projectId, existingUser.id)
      : await this.createPhoneAuthUser(projectId, phoneNumber);

    await this.pool.query(
      `
        update lingbase_control.auth_phone_verification_codes
        set used_at = now()
        where id = $1
      `,
      [verification.verification_id]
    );
    await this.createAuthAuditLog({
      projectId,
      actorType: "auth_user",
      actorId: user.id,
      userId: user.id,
      action: "auth.phone_verification.confirmed",
      metadata: { phoneNumber }
    });

    return this.createSession(user, authConfig);
  }

  async listStorageBuckets(projectId: string): Promise<StorageBucket[]> {
    const result = await this.pool.query<StorageBucketRow>(
      `
        select id, project_id, name, visibility, provider, created_at
        from lingbase_control.storage_buckets
        where project_id = $1
        order by created_at desc
      `,
      [projectId]
    );

    return result.rows.map(mapStorageBucket);
  }

  async getStorageBucket(
    projectId: string,
    bucketName: string
  ): Promise<StorageBucket | undefined> {
    const result = await this.pool.query<StorageBucketRow>(
      `
        select id, project_id, name, visibility, provider, created_at
        from lingbase_control.storage_buckets
        where project_id = $1 and name = $2
      `,
      [projectId, bucketName]
    );

    const row = result.rows[0];
    return row ? mapStorageBucket(row) : undefined;
  }

  async createStorageBucket(
    projectId: string,
    input: CreateStorageBucketInput
  ): Promise<StorageBucket> {
    const result = await this.pool.query<StorageBucketRow>(
      `
        insert into lingbase_control.storage_buckets
          (id, project_id, name, visibility, provider)
        values ($1, $2, $3, $4, 'minio')
        returning id, project_id, name, visibility, provider, created_at
      `,
      [createId("bucket"), projectId, input.name.trim(), input.visibility ?? "private"]
    );

    return mapStorageBucket(result.rows[0]!);
  }

  async deleteStorageBucket(projectId: string, bucketName: string): Promise<boolean> {
    const result = await this.pool.query(
      `
        delete from lingbase_control.storage_buckets
        where project_id = $1 and name = $2
      `,
      [projectId, bucketName]
    );

    return (result.rowCount ?? 0) > 0;
  }

  async listStorageObjects(projectId: string, bucketName: string): Promise<StorageObject[]> {
    const result = await this.pool.query<StorageObjectRow>(
      `
        select
          o.id,
          o.project_id,
          o.bucket_id,
          b.name as bucket_name,
          o.path,
          o.size_bytes,
          o.content_type,
          o.public_url,
          o.created_at
        from lingbase_control.storage_objects o
        join lingbase_control.storage_buckets b on b.id = o.bucket_id
        where o.project_id = $1 and b.name = $2
        order by o.created_at desc
      `,
      [projectId, bucketName]
    );

    return result.rows.map(mapStorageObject);
  }

  async createStorageObject(
    projectId: string,
    bucketName: string,
    input: CreateStorageObjectInput
  ): Promise<StorageObject | undefined> {
    const publicUrl = `/storage/${projectId}/${bucketName}/${input.path}`;
    const result = await this.pool.query<StorageObjectRow>(
      `
        insert into lingbase_control.storage_objects
          (id, project_id, bucket_id, path, size_bytes, content_type, public_url)
        select $1, b.project_id, b.id, $2, $3, $4, $5
        from lingbase_control.storage_buckets b
        where b.project_id = $6 and b.name = $7
        on conflict (bucket_id, path)
        do update set
          size_bytes = excluded.size_bytes,
          content_type = excluded.content_type,
          public_url = excluded.public_url
        returning
          id,
          project_id,
          bucket_id,
          $7::text as bucket_name,
          path,
          size_bytes,
          content_type,
          public_url,
          created_at
      `,
      [
        createId("obj"),
        input.path.trim(),
        input.size ?? 0,
        input.contentType ?? null,
        publicUrl,
        projectId,
        bucketName
      ]
    );

    const row = result.rows[0];
    return row ? mapStorageObject(row) : undefined;
  }

  async getStorageObject(
    projectId: string,
    bucketName: string,
    objectPath: string
  ): Promise<StorageObject | undefined> {
    const result = await this.pool.query<StorageObjectRow>(
      `
        select
          o.id,
          o.project_id,
          o.bucket_id,
          b.name as bucket_name,
          o.path,
          o.size_bytes,
          o.content_type,
          o.public_url,
          o.created_at
        from lingbase_control.storage_objects o
        join lingbase_control.storage_buckets b on b.id = o.bucket_id
        where o.project_id = $1 and b.name = $2 and o.path = $3
      `,
      [projectId, bucketName, objectPath]
    );

    const row = result.rows[0];
    return row ? mapStorageObject(row) : undefined;
  }

  async deleteStorageObject(
    projectId: string,
    bucketName: string,
    objectPath: string
  ): Promise<boolean> {
    const result = await this.pool.query(
      `
        delete from lingbase_control.storage_objects o
        using lingbase_control.storage_buckets b
        where o.bucket_id = b.id
          and o.project_id = $1
          and b.name = $2
          and o.path = $3
      `,
      [projectId, bucketName, objectPath]
    );

    return (result.rowCount ?? 0) > 0;
  }

  async listRows(input: {
    tableName: string;
    where?: Record<string, string | number | boolean>;
    limit?: number;
    offset?: number;
    orderBy?: string;
  }): Promise<unknown[]> {
    const tableName = quoteIdentifier(assertAppTableName(input.tableName));
    const values: Array<string | number | boolean> = [];
    const whereClauses = Object.entries(input.where ?? {}).map(([column, value]) => {
      values.push(value);
      return `${quoteIdentifier(assertColumnName(column))} = $${values.length}`;
    });
    const whereSql = whereClauses.length > 0 ? `where ${whereClauses.join(" and ")}` : "";
    const limit = Math.min(Math.max(input.limit ?? 50, 1), 200);
    const offset = Math.max(input.offset ?? 0, 0);
    const orderSql = input.orderBy ? `order by ${this.buildOrderBy(input.orderBy)}` : "";

    values.push(limit, offset);
    const result = await this.pool.query(
      `
        select *
        from ${tableName}
        ${whereSql}
        ${orderSql}
        limit $${values.length - 1}
        offset $${values.length}
      `,
      values
    );

    return result.rows;
  }

  async listAppTables(): Promise<AppTable[]> {
    const result = await this.pool.query<{
      table_name: string;
      column_name: string;
      data_type: string;
      is_nullable: "YES" | "NO";
    }>(
      `
        select table_name, column_name, data_type, is_nullable
        from information_schema.columns
        where table_schema = 'public'
          and table_name like 'app\\_%' escape '\\'
        order by table_name, ordinal_position
      `
    );
    const tables = new Map<string, AppTable>();

    for (const row of result.rows) {
      const table = tables.get(row.table_name) ?? {
        tableName: row.table_name,
        columns: []
      };
      table.columns.push({
        name: row.column_name,
        type: row.data_type,
        nullable: row.is_nullable === "YES"
      });
      tables.set(row.table_name, table);
    }

    return [...tables.values()];
  }

  async createAppTable(input: CreateAppTableInput): Promise<AppTable> {
    const tableName = assertAppTableName(input.tableName);
    const columns = input.columns.map((column) => ({
      name: assertColumnName(column.name),
      type: assertColumnType(column.type),
      nullable: column.nullable ?? true
    }));

    if (columns.length === 0) {
      throw new Error("At least one table column is required.");
    }

    const columnSql = columns
      .map(
        (column) =>
          `${quoteIdentifier(column.name)} ${column.type} ${column.nullable ? "" : "not null"}`.trim()
      )
      .join(", ");

    await this.pool.query(`
      create table if not exists ${quoteIdentifier(tableName)} (
        id uuid primary key default gen_random_uuid(),
        ${columnSql},
        created_at timestamptz not null default now()
      )
    `);

    return {
      tableName,
      columns: [
        { name: "id", type: "uuid", nullable: false },
        ...columns.map((column) => ({
          name: column.name,
          type: column.type,
          nullable: column.nullable
        })),
        { name: "created_at", type: "timestamptz", nullable: false }
      ]
    };
  }

  async insertRow(tableNameInput: string, valuesInput: Record<string, unknown>): Promise<unknown> {
    const tableName = quoteIdentifier(assertAppTableName(tableNameInput));
    const entries = Object.entries(valuesInput);

    if (entries.length === 0) {
      throw new Error("Row values are required.");
    }

    const columns = entries.map(([column]) => quoteIdentifier(assertColumnName(column)));
    const values = entries.map(([, value]) => value);
    const placeholders = values.map((_, index) => `$${index + 1}`);
    const result = await this.pool.query(
      `
        insert into ${tableName} (${columns.join(", ")})
        values (${placeholders.join(", ")})
        returning *
      `,
      values
    );

    return result.rows[0];
  }

  async updateRow(
    tableNameInput: string,
    rowIdInput: string,
    valuesInput: Record<string, unknown>
  ): Promise<unknown | undefined> {
    const tableName = quoteIdentifier(assertAppTableName(tableNameInput));
    const rowId = assertRowId(rowIdInput);
    const entries = Object.entries(valuesInput);

    if (entries.length === 0) {
      throw new Error("Row values are required.");
    }

    const values = entries.map(([, value]) => value);
    const setSql = entries
      .map(([column], index) => `${quoteIdentifier(assertColumnName(column))} = $${index + 1}`)
      .join(", ");
    values.push(rowId);
    const result = await this.pool.query(
      `
        update ${tableName}
        set ${setSql}
        where id = $${values.length}
        returning *
      `,
      values
    );

    return result.rows[0];
  }

  async deleteRow(tableNameInput: string, rowIdInput: string): Promise<boolean> {
    const tableName = quoteIdentifier(assertAppTableName(tableNameInput));
    const rowId = assertRowId(rowIdInput);
    const result = await this.pool.query(
      `
        delete from ${tableName}
        where id = $1
      `,
      [rowId]
    );

    return (result.rowCount ?? 0) > 0;
  }

  private buildOrderBy(orderBy: string): string {
    const [column, direction] = orderBy.split(".");
    const safeColumn = quoteIdentifier(assertColumnName(column ?? ""));
    const safeDirection = direction === "desc" ? "desc" : "asc";
    return `${safeColumn} ${safeDirection}`;
  }

  async listAuthUserSessions(projectId: string, userId: string): Promise<AuthSessionInfo[]> {
    const result = await this.pool.query(
      `
        select id, project_id, user_id, created_at, expires_at, revoked_at
        from lingbase_control.auth_sessions
        where project_id = $1 and user_id = $2 and revoked_at is null
        order by created_at desc
      `,
      [projectId, userId]
    );

    return result.rows.map((row) => ({
      id: row.id,
      projectId: row.project_id,
      userId: row.user_id,
      createdAt: row.created_at.toISOString(),
      expiresAt: row.expires_at.toISOString(),
      revokedAt: row.revoked_at?.toISOString() ?? null
    }));
  }

  async revokeAuthUserSessions(projectId: string, userId: string): Promise<number> {
    const result = await this.pool.query(
      `
        update lingbase_control.auth_sessions
        set revoked_at = now()
        where project_id = $1
          and user_id = $2
          and revoked_at is null
      `,
      [projectId, userId]
    );

    return result.rowCount ?? 0;
  }


  async listActiveSessions(projectId: string, userId: string, currentSessionId?: string): Promise<ActiveSessionSummary[]> {
    const result = await this.pool.query<{
      id: string;
      user_id: string;
      created_at: Date;
      expires_at: Date;
      revoked_at: Date | null;
    }>(
      `select id, user_id, created_at, expires_at, revoked_at
        from lingbase_control.auth_sessions
        where project_id = $1 and user_id = $2 and revoked_at is null and expires_at > now()
        order by created_at desc`,
      [projectId, userId]
    );
    return result.rows.map((row) => ({
      id: row.id,
      userId: row.user_id,
      createdAt: row.created_at.toISOString(),
      expiresAt: row.expires_at.toISOString(),
      isCurrent: row.id === currentSessionId
    }));
  }

  async revokeSessionById(projectId: string, sessionId: string, userId?: string): Promise<boolean> {
    const params: unknown[] = [projectId, sessionId];
    let sql = `update lingbase_control.auth_sessions set revoked_at = now()
      where project_id = $1 and id = $2 and revoked_at is null`;
    if (userId) {
      params.push(userId);
      sql += ` and user_id = $3`;
    }
    const result = await this.pool.query(sql, params);
    const revoked = (result.rowCount ?? 0) > 0;
    if (revoked) {
      await this.createAuthAuditLog({
        projectId,
        actorType: "auth_user",
        ...(userId ? { userId } : {}),
        action: "auth.session.revoked",
        metadata: { sessionId }
      });
    }
    return revoked;
  }

  private async enforceMaxActiveSessions(user: AuthUser, maxActiveSessionsPerUser: number): Promise<number> {
    const result = await this.pool.query(
      `
        update lingbase_control.auth_sessions
        set revoked_at = now()
        where id in (
          select id
          from lingbase_control.auth_sessions
          where project_id = $1
            and user_id = $2
            and revoked_at is null
          order by created_at desc
          offset $3
        )
      `,
      [user.projectId, user.id, maxActiveSessionsPerUser]
    );

    return result.rowCount ?? 0;
  }

  private async createPhoneAuthUser(projectId: string, phoneNumber: string): Promise<AuthUser> {
    const result = await this.pool.query<AuthUserRow>(
      `
        insert into lingbase_control.auth_users (
          id,
          project_id,
          email,
          phone_number,
          password_hash,
          status,
          phone_verified_at,
          last_sign_in_at
        )
        values ($1, $2, $3, $4, $5, 'active', now(), now())
        returning id, project_id, email, phone_number, status, created_at, last_sign_in_at, email_verified_at, phone_verified_at
      `,
      [
        createId("user"),
        projectId,
        createPhoneAuthEmail(phoneNumber),
        phoneNumber,
        hashPassword(createOpaqueSecret("lb_phone_password"))
      ]
    );

    const user = mapAuthUser(result.rows[0]!);
    await this.createAuthAuditLog({
      projectId,
      actorType: "auth_user",
      actorId: user.id,
      userId: user.id,
      action: "auth.user.signed_up",
      metadata: { phoneNumber }
    });

    return user;
  }

  private async markPhoneUserSignedIn(projectId: string, userId: string): Promise<AuthUser> {
    const result = await this.pool.query<AuthUserRow>(
      `
        update lingbase_control.auth_users
        set
          phone_verified_at = coalesce(phone_verified_at, now()),
          last_sign_in_at = now()
        where project_id = $1 and id = $2 and status = 'active'
        returning id, project_id, email, phone_number, status, created_at, last_sign_in_at, email_verified_at, phone_verified_at
      `,
      [projectId, userId]
    );
    const user = mapAuthUser(result.rows[0]!);
    await this.createAuthAuditLog({
      projectId,
      actorType: "auth_user",
      actorId: user.id,
      userId: user.id,
      action: "auth.user.signed_in",
      metadata: { phoneNumber: user.phoneNumber }
    });

    return user;
  }

  private async createSession(
    user: AuthUser,
    authConfig: Pick<ProjectAuthConfig, "sessionTtlSeconds" | "maxActiveSessionsPerUser"> = {
      sessionTtlSeconds: this.sessionTtlSeconds,
      maxActiveSessionsPerUser: defaultAuthConfig.maxActiveSessionsPerUser
    }
  ): Promise<AuthSession> {
    const expiresAt = new Date(Date.now() + authConfig.sessionTtlSeconds * 1000);
    const refreshToken = createOpaqueSecret("lb_refresh");
    const refreshTokenHash = hashApiKey(refreshToken, this.apiKeyPepper);
    const accessToken = createAccessToken(
      {
        sub: user.id,
        projectId: user.projectId,
        email: user.email,
        exp: Math.floor(expiresAt.getTime() / 1000)
      },
      this.jwtSecret
    );

    await this.pool.query(
      `
        insert into lingbase_control.auth_sessions
          (id, project_id, user_id, refresh_token_hash, expires_at)
        values ($1, $2, $3, $4, $5)
      `,
      [createId("sess"), user.projectId, user.id, refreshTokenHash, expiresAt]
    );
    const revokedSessionCount = await this.enforceMaxActiveSessions(
      user,
      authConfig.maxActiveSessionsPerUser
    );
    if (revokedSessionCount > 0) {
      await this.createAuthAuditLog({
        projectId: user.projectId,
        actorType: "system",
        userId: user.id,
        action: "auth.user.sessions_revoked",
        metadata: {
          reason: "max_active_sessions_per_user",
          revokedSessionCount
        }
      });
    }

    return {
      user,
      accessToken,
      refreshToken,
      expiresAt: expiresAt.toISOString()
    };
  }

  // ==================== Team Management ====================

  async getProjectTeamMembers(projectId: string): Promise<TeamMember[]> {
    const result = await this.pool.query<TeamMemberRow>(
      `
        select 
          tm.id,
          tm.project_id,
          tm.account_id,
          tm.email,
          tm.role,
          tm.status,
          tm.invited_by,
          tm.joined_at,
          tm.invited_at,
          tm.last_active_at
        from lingbase_control.team_members tm
        where tm.project_id = $1
        order by tm.joined_at desc nulls last, tm.invited_at desc
      `,
      [projectId]
    );
    return result.rows.map(mapTeamMember);
  }

  async getProjectTeamMember(projectId: string, accountId: string): Promise<TeamMember | null> {
    const result = await this.pool.query<TeamMemberRow>(
      `
        select 
          tm.id,
          tm.project_id,
          tm.account_id,
          tm.email,
          tm.role,
          tm.status,
          tm.invited_by,
          tm.joined_at,
          tm.invited_at,
          tm.last_active_at
        from lingbase_control.team_members tm
        where tm.project_id = $1 and tm.account_id = $2
      `,
      [projectId, accountId]
    );
    return result.rows[0] ? mapTeamMember(result.rows[0]) : null;
  }

  async getAccountProjectTeamMember(accountId: string, projectId: string): Promise<TeamMember | null> {
    return this.getProjectTeamMember(projectId, accountId);
  }

  async getTeamMember(memberId: string): Promise<TeamMember | null> {
    const result = await this.pool.query<TeamMemberRow>(
      `
        select 
          tm.id,
          tm.project_id,
          tm.account_id,
          tm.email,
          tm.role,
          tm.status,
          tm.invited_by,
          tm.joined_at,
          tm.invited_at,
          tm.last_active_at
        from lingbase_control.team_members tm
        where tm.id = $1
      `,
      [memberId]
    );
    return result.rows[0] ? mapTeamMember(result.rows[0]) : null;
  }

  async createTeamMember(member: Omit<TeamMember, 'id'>): Promise<TeamMember> {
    const id = randomUUID();
    await this.pool.query(
      `
        insert into lingbase_control.team_members (
          id, project_id, account_id, email, role, status, invited_by, joined_at, invited_at
        ) values ($1, $2, $3, $4, $5, $6, $7, $8, $9)
      `,
      [
        id,
        member.projectId,
        member.accountId,
        member.email,
        member.role,
        member.status,
        member.invitedBy || null,
        member.joinedAt || null,
        member.invitedAt
      ]
    );
    return { ...member, id };
  }

  async updateTeamMember(memberId: string, updates: { role?: TeamRole; status?: TeamMemberStatus }): Promise<void> {
    const setClauses: string[] = [];
    const values: any[] = [];
    let paramIndex = 1;

    if (updates.role) {
      setClauses.push(`role = $${paramIndex++}`);
      values.push(updates.role);
    }
    if (updates.status) {
      setClauses.push(`status = $${paramIndex++}`);
      values.push(updates.status);
    }

    if (setClauses.length > 0) {
      values.push(memberId);
      await this.pool.query(
        `update lingbase_control.team_members set ${setClauses.join(', ')} where id = $${paramIndex}`,
        values
      );
    }
  }

  async removeTeamMember(memberId: string): Promise<void> {
    await this.pool.query(
      'delete from lingbase_control.team_members where id = $1',
      [memberId]
    );
  }

  async createTeamInvitation(invitation: TeamInvitation): Promise<void> {
    await this.pool.query(
      `
        insert into lingbase_control.team_invitations (
          id, project_id, email, role, status, invited_by, invited_at, expires_at, token
        ) values ($1, $2, $3, $4, $5, $6, $7, $8, $9)
      `,
      [
        invitation.id,
        invitation.projectId,
        invitation.email,
        invitation.role,
        invitation.status,
        invitation.invitedBy,
        invitation.invitedAt,
        invitation.expiresAt,
        invitation.token
      ]
    );
  }

  async getProjectTeamInvitations(projectId: string): Promise<TeamInvitation[]> {
    const result = await this.pool.query<TeamInvitationRow>(
      `
        select * from lingbase_control.team_invitations
        where project_id = $1
        order by invited_at desc
      `,
      [projectId]
    );
    return result.rows.map(mapTeamInvitation);
  }

  async getTeamInvitationByToken(token: string): Promise<TeamInvitation | null> {
    const result = await this.pool.query<TeamInvitationRow>(
      'select * from lingbase_control.team_invitations where token = $1',
      [token]
    );
    return result.rows[0] ? mapTeamInvitation(result.rows[0]) : null;
  }

  async acceptTeamInvitation(invitationId: string): Promise<void> {
    await this.pool.query(
      `
        update lingbase_control.team_invitations
        set status = 'accepted', accepted_at = now()
        where id = $1
      `,
      [invitationId]
    );
  }

  async cancelTeamInvitation(invitationId: string): Promise<void> {
    await this.pool.query(
      "update lingbase_control.team_invitations set status = 'cancelled' where id = $1",
      [invitationId]
    );
  }

  async expireTeamInvitation(invitationId: string): Promise<void> {
    await this.pool.query(
      "update lingbase_control.team_invitations set status = 'expired' where id = $1",
      [invitationId]
    );
  }
}
