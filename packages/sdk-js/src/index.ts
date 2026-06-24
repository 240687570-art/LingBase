import type {
  AuthSession,
  AuthSessionInfo,
  AiChatCompletionInput,
  AiRelayUsageRecord,
  AiRelayUsageSummary,
  BillingCheckout,
  BillingOrder,
  BillingPackage,
  ForgeRun,
  ForgeRunHistoryItem,
  ForgeSandboxApplyResult,
  ForgeSandboxRun,
  CreateForgeRunInput,
  CreateBillingCheckoutInput,
  AuthAuditLog,
  AutomationStatusResponse,
  AuthUser,
  AppTable,
  CreateAppTableInput,
  CreatedProjectApiKey,
  CreateApiKeyInput,
  CreateProjectInput,
  CreateStorageBucketInput,
  CreateStorageObjectInput,
  CreatePlatformAccountInput,
  PublicPlatformSignupInput,
  CreatePilotLeadInput,
  CreateDownloadUrlInput,
  CreateUploadUrlInput,
  HealthResponse,
  LingBaseProject,
  PilotLead,
  PlatformAccount,
  PlatformSession,
  PlatformSignInInput,
  ProjectApiKey,
  ProjectAuthConfig,
  RequestedEmailVerification,
  RequestedPhoneVerification,
  RequestedPasswordReset,
  RuntimeStatusResponse,
  StorageBucket,
  StorageObject,
  SignedDownloadUrl,
  SignedUploadUrl,
  UpdateAuthUserInput,
  UpdateProjectAuthConfigInput,
  UpdatePilotLeadInput
} from "@lingbase/shared";

export interface LingBaseClientOptions {
  baseUrl: string;
  apiKey?: string;
  controlPlaneToken?: string;
  platformToken?: string;
}

export interface TableSelectOptions {
  where?: Record<string, string | number | boolean>;
  orderBy?: string;
  limit?: number;
  offset?: number;
}

export class TableQueryBuilder {
  constructor(
    private readonly client: LingBaseClient,
    private readonly projectId: string,
    private readonly tableName: string
  ) {}

  async select(options: TableSelectOptions = {}): Promise<unknown[]> {
    const query = new URLSearchParams();

    if (options.limit !== undefined) query.set("limit", String(options.limit));
    if (options.offset !== undefined) query.set("offset", String(options.offset));
    if (options.orderBy) query.set("orderBy", options.orderBy);

    for (const [key, value] of Object.entries(options.where ?? {})) {
      query.set(`where.${key}`, String(value));
    }

    const suffix = query.size > 0 ? `?${query.toString()}` : "";
    const response = await this.client.request<{ data: unknown[] }>(
      `/v0/projects/${this.projectId}/db/tables/${this.tableName}/rows${suffix}`
    );
    return response.data;
  }

  async insert<T extends Record<string, unknown>>(values: T): Promise<unknown> {
    const response = await this.client.request<{ data: unknown }>(
      `/v0/projects/${this.projectId}/db/tables/${this.tableName}/rows`,
      {
        method: "POST",
        body: JSON.stringify(values)
      }
    );
    return response.data;
  }

  async update<T extends Record<string, unknown>>(rowId: string, values: T): Promise<unknown> {
    const response = await this.client.request<{ data: unknown }>(
      `/v0/projects/${this.projectId}/db/tables/${this.tableName}/rows/${rowId}`,
      {
        method: "PATCH",
        body: JSON.stringify(values)
      }
    );
    return response.data;
  }

  async delete(rowId: string): Promise<void> {
    await this.client.request<void>(
      `/v0/projects/${this.projectId}/db/tables/${this.tableName}/rows/${rowId}`,
      {
        method: "DELETE"
      }
    );
  }
}

export class LingBaseClient {
  private readonly baseUrl: string;
  private readonly apiKey?: string;
  private readonly controlPlaneToken?: string;
  private readonly platformToken?: string;

  constructor(options: LingBaseClientOptions) {
    this.baseUrl = options.baseUrl.replace(/\/$/, "");
    this.apiKey = options.apiKey;
    this.controlPlaneToken = options.controlPlaneToken;
    this.platformToken = options.platformToken;
  }

  async health(): Promise<HealthResponse> {
    return this.request<HealthResponse>("/health");
  }

  async runtimeStatus(): Promise<RuntimeStatusResponse> {
    const response = await this.request<{ data: RuntimeStatusResponse }>("/v0/runtime/status");
    return response.data;
  }

  async automationStatus(): Promise<AutomationStatusResponse> {
    const response = await this.request<{ data: AutomationStatusResponse }>("/v0/automation/status");
    return response.data;
  }

  /** @deprecated Use createForgeRun. Kept for older integrations. */
  async createCodexRun(input: CreateForgeRunInput): Promise<ForgeRun> {
    const response = await this.request<{ data: ForgeRun }>("/v0/codex/runs", {
      method: "POST",
      body: JSON.stringify(input)
    });
    return response.data;
  }

  async createForgeRun(input: CreateForgeRunInput): Promise<ForgeRun> {
    const response = await this.request<{ data: ForgeRun }>("/v0/forge/runs", {
      method: "POST",
      body: JSON.stringify(input)
    });
    return response.data;
  }

  /** @deprecated Use listForgeRuns. Kept for older integrations. */
  async listCodexRuns(limit = 20): Promise<ForgeRunHistoryItem[]> {
    const response = await this.request<{ data: ForgeRunHistoryItem[] }>(
      `/v0/codex/runs?limit=${encodeURIComponent(String(limit))}`
    );
    return response.data;
  }

  async listForgeRuns(limit = 20): Promise<ForgeRunHistoryItem[]> {
    const response = await this.request<{ data: ForgeRunHistoryItem[] }>(
      `/v0/forge/runs?limit=${encodeURIComponent(String(limit))}`
    );
    return response.data;
  }

  /** @deprecated Use getForgeRun. Kept for older integrations. */
  async getCodexRun(runId: string): Promise<ForgeRun> {
    const response = await this.request<{ data: ForgeRun }>(
      `/v0/codex/runs/${encodeURIComponent(runId)}`
    );
    return response.data;
  }

  async getForgeRun(runId: string): Promise<ForgeRun> {
    const response = await this.request<{ data: ForgeRun }>(
      `/v0/forge/runs/${encodeURIComponent(runId)}`
    );
    return response.data;
  }

  /** @deprecated Use createForgeSandboxRun. Kept for older integrations. */
  async createCodexSandboxRun(runId: string): Promise<ForgeSandboxRun> {
    const response = await this.request<{ data: ForgeSandboxRun }>(
      `/v0/codex/runs/${encodeURIComponent(runId)}/sandbox-runs`,
      {
        method: "POST"
      }
    );
    return response.data;
  }

  async createForgeSandboxRun(runId: string): Promise<ForgeSandboxRun> {
    const response = await this.request<{ data: ForgeSandboxRun }>(
      `/v0/forge/runs/${encodeURIComponent(runId)}/sandbox-runs`,
      {
        method: "POST"
      }
    );
    return response.data;
  }

  /** @deprecated Use createForgeSandboxRunnerRun. Kept for older integrations. */
  async createCodexSandboxRunnerRun(runId: string): Promise<ForgeSandboxRun> {
    const response = await this.request<{ data: ForgeSandboxRun }>(
      `/v0/codex/runs/${encodeURIComponent(runId)}/sandbox-runs/runner`,
      {
        method: "POST"
      }
    );
    return response.data;
  }

  async createForgeSandboxRunnerRun(runId: string): Promise<ForgeSandboxRun> {
    const response = await this.request<{ data: ForgeSandboxRun }>(
      `/v0/forge/runs/${encodeURIComponent(runId)}/sandbox-runs/runner`,
      {
        method: "POST"
      }
    );
    return response.data;
  }

  /** @deprecated Use applyForgeSandboxRun. Kept for older integrations. */
  async applyCodexSandboxRun(runId: string, sandboxRunId: string): Promise<ForgeSandboxApplyResult> {
    const response = await this.request<{ data: ForgeSandboxApplyResult }>(
      `/v0/codex/runs/${encodeURIComponent(runId)}/sandbox-runs/${encodeURIComponent(sandboxRunId)}/apply`,
      {
        method: "POST"
      }
    );
    return response.data;
  }

  async applyForgeSandboxRun(runId: string, sandboxRunId: string): Promise<ForgeSandboxApplyResult> {
    const response = await this.request<{ data: ForgeSandboxApplyResult }>(
      `/v0/forge/runs/${encodeURIComponent(runId)}/sandbox-runs/${encodeURIComponent(sandboxRunId)}/apply`,
      {
        method: "POST"
      }
    );
    return response.data;
  }

  /** @deprecated Use listForgeSandboxApplyRuns. Kept for older integrations. */
  async listCodexSandboxApplyRuns(runId: string, sandboxRunId: string, limit = 10): Promise<ForgeSandboxApplyResult[]> {
    const response = await this.request<{ data: ForgeSandboxApplyResult[] }>(
      `/v0/codex/runs/${encodeURIComponent(runId)}/sandbox-runs/${encodeURIComponent(sandboxRunId)}/apply-runs?limit=${encodeURIComponent(String(limit))}`
    );
    return response.data;
  }

  async listForgeSandboxApplyRuns(runId: string, sandboxRunId: string, limit = 10): Promise<ForgeSandboxApplyResult[]> {
    const response = await this.request<{ data: ForgeSandboxApplyResult[] }>(
      `/v0/forge/runs/${encodeURIComponent(runId)}/sandbox-runs/${encodeURIComponent(sandboxRunId)}/apply-runs?limit=${encodeURIComponent(String(limit))}`
    );
    return response.data;
  }

  /** @deprecated Use listForgeSandboxRuns. Kept for older integrations. */
  async listCodexSandboxRuns(runId: string, limit = 10): Promise<ForgeSandboxRun[]> {
    const response = await this.request<{ data: ForgeSandboxRun[] }>(
      `/v0/codex/runs/${encodeURIComponent(runId)}/sandbox-runs?limit=${encodeURIComponent(String(limit))}`
    );
    return response.data;
  }

  async listForgeSandboxRuns(runId: string, limit = 10): Promise<ForgeSandboxRun[]> {
    const response = await this.request<{ data: ForgeSandboxRun[] }>(
      `/v0/forge/runs/${encodeURIComponent(runId)}/sandbox-runs?limit=${encodeURIComponent(String(limit))}`
    );
    return response.data;
  }

  from(projectId: string, tableName: string): TableQueryBuilder {
    return new TableQueryBuilder(this, projectId, tableName);
  }

  async listTables(projectId: string): Promise<AppTable[]> {
    const response = await this.request<{ data: AppTable[] }>(
      `/v0/projects/${projectId}/db/tables`
    );
    return response.data;
  }

  async createTable(projectId: string, input: CreateAppTableInput): Promise<AppTable> {
    const response = await this.request<{ data: AppTable }>(
      `/v0/projects/${projectId}/db/tables`,
      {
        method: "POST",
        body: JSON.stringify(input)
      }
    );
    return response.data;
  }

  async listProjects(): Promise<LingBaseProject[]> {
    const response = await this.request<{ data: LingBaseProject[] }>("/v0/projects");
    return response.data;
  }

  async createProject(input: CreateProjectInput): Promise<LingBaseProject> {
    const response = await this.request<{ data: LingBaseProject }>("/v0/projects", {
      method: "POST",
      body: JSON.stringify(input)
    });
    return response.data;
  }

  async createPlatformAccount(input: CreatePlatformAccountInput): Promise<PlatformAccount> {
    const response = await this.request<{ data: PlatformAccount }>("/v0/platform/accounts", {
      method: "POST",
      body: JSON.stringify(input)
    });
    return response.data;
  }

  async signUpPlatformAccount(input: PublicPlatformSignupInput): Promise<PlatformAccount> {
    const response = await this.request<{ data: PlatformAccount }>("/v0/platform/signup", {
      method: "POST",
      body: JSON.stringify(input)
    });
    return response.data;
  }

  async signInPlatformAccount(input: PlatformSignInInput): Promise<PlatformSession> {
    const response = await this.request<{ data: PlatformSession }>("/v0/platform/signin", {
      method: "POST",
      body: JSON.stringify(input)
    });
    return response.data;
  }

  async getPlatformAccount(): Promise<PlatformAccount> {
    const response = await this.request<{ data: PlatformAccount }>("/v0/platform/me");
    return response.data;
  }

  async listBillingPackages(): Promise<BillingPackage[]> {
    const response = await this.request<{ data: BillingPackage[] }>("/v0/billing/packages");
    return response.data;
  }

  async createBillingCheckout(input: CreateBillingCheckoutInput): Promise<BillingCheckout> {
    const response = await this.request<{ data: BillingCheckout }>("/v0/billing/checkout", {
      method: "POST",
      body: JSON.stringify(input)
    });
    return response.data;
  }

  async listBillingOrders(limit = 50): Promise<BillingOrder[]> {
    const response = await this.request<{ data: BillingOrder[] }>(
      `/v0/billing/orders?limit=${encodeURIComponent(String(limit))}`
    );
    return response.data;
  }

  async createPilotLead(input: CreatePilotLeadInput): Promise<PilotLead> {
    const response = await this.request<{ data: PilotLead }>("/v0/public/pilot-leads", {
      method: "POST",
      body: JSON.stringify(input)
    });
    return response.data;
  }

  async listPilotLeads(limit = 50): Promise<PilotLead[]> {
    const response = await this.request<{ data: PilotLead[] }>(
      `/v0/pilot-leads?limit=${encodeURIComponent(String(limit))}`
    );
    return response.data;
  }

  async updatePilotLead(leadId: string, input: UpdatePilotLeadInput): Promise<PilotLead> {
    const response = await this.request<{ data: PilotLead }>(`/v0/pilot-leads/${leadId}`, {
      method: "PATCH",
      body: JSON.stringify(input)
    });
    return response.data;
  }

  async listApiKeys(projectId: string): Promise<ProjectApiKey[]> {
    const response = await this.request<{ data: ProjectApiKey[] }>(
      `/v0/projects/${projectId}/api-keys`
    );
    return response.data;
  }

  async createApiKey(projectId: string, input: CreateApiKeyInput): Promise<CreatedProjectApiKey> {
    const response = await this.request<{ data: CreatedProjectApiKey }>(
      `/v0/projects/${projectId}/api-keys`,
      {
        method: "POST",
        body: JSON.stringify(input)
      }
    );
    return response.data;
  }

  async revokeApiKey(projectId: string, keyId: string): Promise<void> {
    await this.request<void>(`/v0/projects/${projectId}/api-keys/${keyId}`, {
      method: "DELETE"
    });
  }

  async verifyProjectApiKey(projectId: string): Promise<{ ok: true }> {
    const response = await this.request<{ data: { ok: true } }>(
      `/v0/projects/${projectId}/runtime/verify`
    );
    return response.data;
  }

  async listAuthUsers(projectId: string): Promise<AuthUser[]> {
    const response = await this.request<{ data: AuthUser[] }>(
      `/v0/projects/${projectId}/auth/users`
    );
    return response.data;
  }

  async updateAuthUser(
    projectId: string,
    userId: string,
    input: UpdateAuthUserInput
  ): Promise<AuthUser> {
    const response = await this.request<{ data: AuthUser }>(
      `/v0/projects/${projectId}/auth/users/${userId}`,
      {
        method: "PATCH",
        body: JSON.stringify(input)
      }
    );
    return response.data;
  }

  async listUserSessions(projectId: string, userId: string): Promise<AuthSessionInfo[]> {
    const response = await this.request<{ data: AuthSessionInfo[] }>(
      `/v0/projects/${projectId}/auth/users/${userId}/sessions`
    );
    return response.data;
  }

  async revokeUserSessions(projectId: string, userId: string): Promise<{ revokedCount: number }> {
    const response = await this.request<{ data: { revokedCount: number } }>(
      `/v0/projects/${projectId}/auth/users/${userId}/sessions/revoke`,
      { method: "POST" }
    );
    return response.data;
  }

  async listAuthAuditLogs(projectId: string, limit = 50): Promise<AuthAuditLog[]> {
    const response = await this.request<{ data: AuthAuditLog[] }>(
      `/v0/projects/${projectId}/auth/audit-logs?limit=${encodeURIComponent(String(limit))}`
    );
    return response.data;
  }

  async getAuthConfig(projectId: string): Promise<ProjectAuthConfig> {
    const response = await this.request<{ data: ProjectAuthConfig }>(
      `/v0/projects/${projectId}/auth/config`
    );
    return response.data;
  }

  async updateAuthConfig(
    projectId: string,
    input: UpdateProjectAuthConfigInput
  ): Promise<ProjectAuthConfig> {
    const response = await this.request<{ data: ProjectAuthConfig }>(
      `/v0/projects/${projectId}/auth/config`,
      {
        method: "PATCH",
        body: JSON.stringify(input)
      }
    );
    return response.data;
  }

  async signUp(
    projectId: string,
    input: { email: string; password: string }
  ): Promise<AuthSession> {
    const response = await this.request<{ data: AuthSession }>(
      `/v0/projects/${projectId}/auth/signup`,
      {
        method: "POST",
        body: JSON.stringify(input)
      }
    );
    return response.data;
  }

  async signIn(
    projectId: string,
    input: { email: string; password: string }
  ): Promise<AuthSession> {
    const response = await this.request<{ data: AuthSession }>(
      `/v0/projects/${projectId}/auth/signin`,
      {
        method: "POST",
        body: JSON.stringify(input)
      }
    );
    return response.data;
  }

  async requestPhoneVerification(
    projectId: string,
    input: { phoneNumber: string }
  ): Promise<RequestedPhoneVerification> {
    const response = await this.request<{ data: RequestedPhoneVerification }>(
      `/v0/projects/${projectId}/auth/phone-code/request`,
      {
        method: "POST",
        body: JSON.stringify(input)
      }
    );
    return response.data;
  }

  async confirmPhoneVerification(
    projectId: string,
    input: { phoneNumber: string; code: string }
  ): Promise<AuthSession> {
    const response = await this.request<{ data: AuthSession }>(
      `/v0/projects/${projectId}/auth/phone-code/confirm`,
      {
        method: "POST",
        body: JSON.stringify(input)
      }
    );
    return response.data;
  }

  async refreshSession(projectId: string, input: { refreshToken: string }): Promise<AuthSession> {
    const response = await this.request<{ data: AuthSession }>(
      `/v0/projects/${projectId}/auth/refresh`,
      {
        method: "POST",
        body: JSON.stringify(input)
      }
    );
    return response.data;
  }

  async signOut(projectId: string, input: { refreshToken: string }): Promise<void> {
    await this.request<void>(`/v0/projects/${projectId}/auth/signout`, {
      method: "POST",
      body: JSON.stringify(input)
    });
  }
  async listMySessions(projectId: string): Promise<import("@lingbase/shared").ActiveSessionSummary[]> {
    const result = await this.request<{ data: import("@lingbase/shared").ActiveSessionSummary[] }>(
      `/v0/projects/${projectId}/auth/sessions`,
      { method: "GET" }
    );
    return result.data;
  }

  async revokeMySession(projectId: string, sessionId: string): Promise<void> {
    await this.request<void>(
      `/v0/projects/${projectId}/auth/sessions/${sessionId}`,
      { method: "DELETE" }
    );
  }

  async revokeAllMySessions(projectId: string): Promise<{ revokedCount: number }> {
    const result = await this.request<{ data: { revokedCount: number } }>(
      `/v0/projects/${projectId}/auth/sessions/revoke-all`,
      { method: "POST" }
    );
    return result.data;
  }


  async requestPasswordReset(
    projectId: string,
    input: { email: string }
  ): Promise<RequestedPasswordReset> {
    const response = await this.request<{ data: RequestedPasswordReset }>(
      `/v0/projects/${projectId}/auth/password-reset/request`,
      {
        method: "POST",
        body: JSON.stringify(input)
      }
    );
    return response.data;
  }

  async confirmPasswordReset(
    projectId: string,
    input: { resetToken: string; password: string }
  ): Promise<{ ok: true }> {
    const response = await this.request<{ data: { ok: true } }>(
      `/v0/projects/${projectId}/auth/password-reset/confirm`,
      {
        method: "POST",
        body: JSON.stringify(input)
      }
    );
    return response.data;
  }

  async requestEmailVerification(
    projectId: string,
    input: { email: string }
  ): Promise<RequestedEmailVerification> {
    const response = await this.request<{ data: RequestedEmailVerification }>(
      `/v0/projects/${projectId}/auth/email-verification/request`,
      {
        method: "POST",
        body: JSON.stringify(input)
      }
    );
    return response.data;
  }

  async confirmEmailVerification(
    projectId: string,
    input: { verificationToken: string }
  ): Promise<{ ok: true }> {
    const response = await this.request<{ data: { ok: true } }>(
      `/v0/projects/${projectId}/auth/email-verification/confirm`,
      {
        method: "POST",
        body: JSON.stringify(input)
      }
    );
    return response.data;
  }

  async getAuthUser(projectId: string, accessToken: string): Promise<AuthUser> {
    const response = await this.request<{ data: AuthUser }>(
      `/v0/projects/${projectId}/auth/me`,
      {
        headers: {
          authorization: `Bearer ${accessToken}`
        }
      }
    );
    return response.data;
  }

  async listBuckets(projectId: string): Promise<StorageBucket[]> {
    const response = await this.request<{ data: StorageBucket[] }>(
      `/v0/projects/${projectId}/storage/buckets`
    );
    return response.data;
  }

  async createBucket(
    projectId: string,
    input: CreateStorageBucketInput
  ): Promise<StorageBucket> {
    const response = await this.request<{ data: StorageBucket }>(
      `/v0/projects/${projectId}/storage/buckets`,
      {
        method: "POST",
        body: JSON.stringify(input)
      }
    );
    return response.data;
  }

  async deleteBucket(projectId: string, bucketName: string): Promise<void> {
    await this.request<void>(`/v0/projects/${projectId}/storage/buckets/${bucketName}`, {
      method: "DELETE"
    });
  }

  async listObjects(projectId: string, bucketName: string): Promise<StorageObject[]> {
    const response = await this.request<{ data: StorageObject[] }>(
      `/v0/projects/${projectId}/storage/buckets/${bucketName}/objects`
    );
    return response.data;
  }

  async createObject(
    projectId: string,
    bucketName: string,
    input: CreateStorageObjectInput
  ): Promise<StorageObject> {
    const response = await this.request<{ data: StorageObject }>(
      `/v0/projects/${projectId}/storage/buckets/${bucketName}/objects`,
      {
        method: "POST",
        body: JSON.stringify(input)
      }
    );
    return response.data;
  }

  async createUploadUrl(
    projectId: string,
    input: CreateUploadUrlInput
  ): Promise<SignedUploadUrl> {
    const response = await this.request<{ data: SignedUploadUrl }>(
      `/v0/projects/${projectId}/storage/sign-upload`,
      {
        method: "POST",
        body: JSON.stringify(input)
      }
    );
    return response.data;
  }

  async confirmUpload(
    projectId: string,
    input: CreateStorageObjectInput & { bucketName: string }
  ): Promise<StorageObject> {
    const response = await this.request<{ data: StorageObject }>(
      `/v0/projects/${projectId}/storage/confirm-upload`,
      {
        method: "POST",
        body: JSON.stringify(input)
      }
    );
    return response.data;
  }

  async createDownloadUrl(
    projectId: string,
    input: CreateDownloadUrlInput
  ): Promise<SignedDownloadUrl> {
    const response = await this.request<{ data: SignedDownloadUrl }>(
      `/v0/projects/${projectId}/storage/sign-download`,
      {
        method: "POST",
        body: JSON.stringify(input)
      }
    );
    return response.data;
  }

  async createSchemaPrompt(input: {
    appIdea: string;
    target?: "web" | "mini-program" | "saas" | "internal-tool";
  }): Promise<string> {
    const response = await this.request<{ data: { prompt: string } }>("/v0/ai/schema-prompt", {
      method: "POST",
      body: JSON.stringify(input)
    });
    return response.data.prompt;
  }

  async createChatCompletion(projectId: string, input: AiChatCompletionInput): Promise<unknown> {
    return this.request<unknown>(`/v0/projects/${projectId}/ai/chat/completions`, {
      method: "POST",
      body: JSON.stringify(input)
    });
  }

  async getAiRelayUsage(
    projectId: string,
    limit = 50
  ): Promise<{ summary: AiRelayUsageSummary; requests: AiRelayUsageRecord[] }> {
    const response = await this.request<{
      data: { summary: AiRelayUsageSummary; requests: AiRelayUsageRecord[] };
    }>(`/v0/projects/${projectId}/ai/usage?limit=${encodeURIComponent(String(limit))}`);
    return response.data;
  }

  async deleteObject(projectId: string, bucketName: string, path: string): Promise<void> {
    await this.request<void>(
      `/v0/projects/${projectId}/storage/buckets/${bucketName}/objects?path=${encodeURIComponent(path)}`,
      {
        method: "DELETE"
      }
    );
  }

  async request<T>(path: string, init: RequestInit = {}): Promise<T> {
    const headers = new Headers(init.headers);

    if (this.apiKey) {
      headers.set("authorization", `Bearer ${this.apiKey}`);
    }
    if (this.controlPlaneToken) {
      headers.set("x-lingbase-control-plane-token", this.controlPlaneToken);
    }
    if (this.platformToken) {
      headers.set("x-basevora-platform-token", this.platformToken);
    }
    if (init.body !== undefined && !headers.has("content-type")) {
      headers.set("content-type", "application/json");
    }

    const response = await fetch(`${this.baseUrl}${path}`, {
      ...init,
      headers
    });

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(errorText || `LingBase request failed with ${response.status}`);
    }

    if (response.status === 204) {
      return undefined as T;
    }

    return response.json() as Promise<T>;
  }
}

export function createClient(options: LingBaseClientOptions): LingBaseClient {
  return new LingBaseClient(options);
}
