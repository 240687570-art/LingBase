import type { AuthSession, AiChatCompletionInput, AiRelayUsageRecord, AiRelayUsageSummary, BillingCheckout, BillingOrder, BillingPackage, ForgeRun, ForgeRunHistoryItem, ForgeSandboxApplyResult, ForgeSandboxRun, CreateForgeRunInput, CreateBillingCheckoutInput, AuthAuditLog, AutomationStatusResponse, AuthUser, AppTable, CreateAppTableInput, CreatedProjectApiKey, CreateApiKeyInput, CreateProjectInput, CreateStorageBucketInput, CreateStorageObjectInput, CreatePlatformAccountInput, PublicPlatformSignupInput, CreatePilotLeadInput, CreateDownloadUrlInput, CreateUploadUrlInput, HealthResponse, LingBaseProject, PilotLead, PlatformAccount, PlatformSession, PlatformSignInInput, ProjectApiKey, ProjectAuthConfig, RequestedEmailVerification, RequestedPhoneVerification, RequestedPasswordReset, RuntimeStatusResponse, StorageBucket, StorageObject, SignedDownloadUrl, SignedUploadUrl, UpdateAuthUserInput, UpdateProjectAuthConfigInput, UpdatePilotLeadInput } from "@lingbase/shared";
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
export declare class TableQueryBuilder {
    private readonly client;
    private readonly projectId;
    private readonly tableName;
    constructor(client: LingBaseClient, projectId: string, tableName: string);
    select(options?: TableSelectOptions): Promise<unknown[]>;
    insert<T extends Record<string, unknown>>(values: T): Promise<unknown>;
    update<T extends Record<string, unknown>>(rowId: string, values: T): Promise<unknown>;
    delete(rowId: string): Promise<void>;
}
export declare class LingBaseClient {
    private readonly baseUrl;
    private readonly apiKey?;
    private readonly controlPlaneToken?;
    private readonly platformToken?;
    constructor(options: LingBaseClientOptions);
    health(): Promise<HealthResponse>;
    runtimeStatus(): Promise<RuntimeStatusResponse>;
    automationStatus(): Promise<AutomationStatusResponse>;
    /** @deprecated Use createForgeRun. Kept for older integrations. */
    createCodexRun(input: CreateForgeRunInput): Promise<ForgeRun>;
    createForgeRun(input: CreateForgeRunInput): Promise<ForgeRun>;
    /** @deprecated Use listForgeRuns. Kept for older integrations. */
    listCodexRuns(limit?: number): Promise<ForgeRunHistoryItem[]>;
    listForgeRuns(limit?: number): Promise<ForgeRunHistoryItem[]>;
    /** @deprecated Use getForgeRun. Kept for older integrations. */
    getCodexRun(runId: string): Promise<ForgeRun>;
    getForgeRun(runId: string): Promise<ForgeRun>;
    /** @deprecated Use createForgeSandboxRun. Kept for older integrations. */
    createCodexSandboxRun(runId: string): Promise<ForgeSandboxRun>;
    createForgeSandboxRun(runId: string): Promise<ForgeSandboxRun>;
    /** @deprecated Use createForgeSandboxRunnerRun. Kept for older integrations. */
    createCodexSandboxRunnerRun(runId: string): Promise<ForgeSandboxRun>;
    createForgeSandboxRunnerRun(runId: string): Promise<ForgeSandboxRun>;
    /** @deprecated Use applyForgeSandboxRun. Kept for older integrations. */
    applyCodexSandboxRun(runId: string, sandboxRunId: string): Promise<ForgeSandboxApplyResult>;
    applyForgeSandboxRun(runId: string, sandboxRunId: string): Promise<ForgeSandboxApplyResult>;
    /** @deprecated Use listForgeSandboxApplyRuns. Kept for older integrations. */
    listCodexSandboxApplyRuns(runId: string, sandboxRunId: string, limit?: number): Promise<ForgeSandboxApplyResult[]>;
    listForgeSandboxApplyRuns(runId: string, sandboxRunId: string, limit?: number): Promise<ForgeSandboxApplyResult[]>;
    /** @deprecated Use listForgeSandboxRuns. Kept for older integrations. */
    listCodexSandboxRuns(runId: string, limit?: number): Promise<ForgeSandboxRun[]>;
    listForgeSandboxRuns(runId: string, limit?: number): Promise<ForgeSandboxRun[]>;
    from(projectId: string, tableName: string): TableQueryBuilder;
    listTables(projectId: string): Promise<AppTable[]>;
    createTable(projectId: string, input: CreateAppTableInput): Promise<AppTable>;
    listProjects(): Promise<LingBaseProject[]>;
    createProject(input: CreateProjectInput): Promise<LingBaseProject>;
    createPlatformAccount(input: CreatePlatformAccountInput): Promise<PlatformAccount>;
    signUpPlatformAccount(input: PublicPlatformSignupInput): Promise<PlatformAccount>;
    signInPlatformAccount(input: PlatformSignInInput): Promise<PlatformSession>;
    getPlatformAccount(): Promise<PlatformAccount>;
    listBillingPackages(): Promise<BillingPackage[]>;
    createBillingCheckout(input: CreateBillingCheckoutInput): Promise<BillingCheckout>;
    listBillingOrders(limit?: number): Promise<BillingOrder[]>;
    createPilotLead(input: CreatePilotLeadInput): Promise<PilotLead>;
    listPilotLeads(limit?: number): Promise<PilotLead[]>;
    updatePilotLead(leadId: string, input: UpdatePilotLeadInput): Promise<PilotLead>;
    listApiKeys(projectId: string): Promise<ProjectApiKey[]>;
    createApiKey(projectId: string, input: CreateApiKeyInput): Promise<CreatedProjectApiKey>;
    revokeApiKey(projectId: string, keyId: string): Promise<void>;
    verifyProjectApiKey(projectId: string): Promise<{
        ok: true;
    }>;
    listAuthUsers(projectId: string): Promise<AuthUser[]>;
    updateAuthUser(projectId: string, userId: string, input: UpdateAuthUserInput): Promise<AuthUser>;
    listUserSessions(projectId: string, userId: string): Promise<AuthSessionInfo[]>;
    revokeUserSessions(projectId: string, userId: string): Promise<{ revokedCount: number }>;
    listAuthAuditLogs(projectId: string, limit?: number): Promise<AuthAuditLog[]>;
    getAuthConfig(projectId: string): Promise<ProjectAuthConfig>;
    updateAuthConfig(projectId: string, input: UpdateProjectAuthConfigInput): Promise<ProjectAuthConfig>;
    signUp(projectId: string, input: {
        email: string;
        password: string;
    }): Promise<AuthSession>;
    signIn(projectId: string, input: {
        email: string;
        password: string;
    }): Promise<AuthSession>;
    requestPhoneVerification(projectId: string, input: {
        phoneNumber: string;
    }): Promise<RequestedPhoneVerification>;
    confirmPhoneVerification(projectId: string, input: {
        phoneNumber: string;
        code: string;
    }): Promise<AuthSession>;
    refreshSession(projectId: string, input: {
        refreshToken: string;
    }): Promise<AuthSession>;
    signOut(projectId: string, input: {
        refreshToken: string;
    }): Promise<void>;
    requestPasswordReset(projectId: string, input: {
        email: string;
    }): Promise<RequestedPasswordReset>;
    confirmPasswordReset(projectId: string, input: {
        resetToken: string;
        password: string;
    }): Promise<{
        ok: true;
    }>;
    requestEmailVerification(projectId: string, input: {
        email: string;
    }): Promise<RequestedEmailVerification>;
    confirmEmailVerification(projectId: string, input: {
        verificationToken: string;
    }): Promise<{
        ok: true;
    }>;
    getAuthUser(projectId: string, accessToken: string): Promise<AuthUser>;
    listBuckets(projectId: string): Promise<StorageBucket[]>;
    createBucket(projectId: string, input: CreateStorageBucketInput): Promise<StorageBucket>;
    deleteBucket(projectId: string, bucketName: string): Promise<void>;
    listObjects(projectId: string, bucketName: string): Promise<StorageObject[]>;
    createObject(projectId: string, bucketName: string, input: CreateStorageObjectInput): Promise<StorageObject>;
    createUploadUrl(projectId: string, input: CreateUploadUrlInput): Promise<SignedUploadUrl>;
    confirmUpload(projectId: string, input: CreateStorageObjectInput & {
        bucketName: string;
    }): Promise<StorageObject>;
    createDownloadUrl(projectId: string, input: CreateDownloadUrlInput): Promise<SignedDownloadUrl>;
    createSchemaPrompt(input: {
        appIdea: string;
        target?: "web" | "mini-program" | "saas" | "internal-tool";
    }): Promise<string>;
    createChatCompletion(projectId: string, input: AiChatCompletionInput): Promise<unknown>;
    getAiRelayUsage(projectId: string, limit?: number): Promise<{
        summary: AiRelayUsageSummary;
        requests: AiRelayUsageRecord[];
    }>;
    deleteObject(projectId: string, bucketName: string, path: string): Promise<void>;
    request<T>(path: string, init?: RequestInit): Promise<T>;
}
export declare function createClient(options: LingBaseClientOptions): LingBaseClient;
//# sourceMappingURL=index.d.ts.map