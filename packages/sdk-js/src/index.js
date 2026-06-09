export class TableQueryBuilder {
    client;
    projectId;
    tableName;
    constructor(client, projectId, tableName) {
        this.client = client;
        this.projectId = projectId;
        this.tableName = tableName;
    }
    async select(options = {}) {
        const query = new URLSearchParams();
        if (options.limit !== undefined)
            query.set("limit", String(options.limit));
        if (options.offset !== undefined)
            query.set("offset", String(options.offset));
        if (options.orderBy)
            query.set("orderBy", options.orderBy);
        for (const [key, value] of Object.entries(options.where ?? {})) {
            query.set(`where.${key}`, String(value));
        }
        const suffix = query.size > 0 ? `?${query.toString()}` : "";
        const response = await this.client.request(`/v0/projects/${this.projectId}/db/tables/${this.tableName}/rows${suffix}`);
        return response.data;
    }
    async insert(values) {
        const response = await this.client.request(`/v0/projects/${this.projectId}/db/tables/${this.tableName}/rows`, {
            method: "POST",
            body: JSON.stringify(values)
        });
        return response.data;
    }
    async update(rowId, values) {
        const response = await this.client.request(`/v0/projects/${this.projectId}/db/tables/${this.tableName}/rows/${rowId}`, {
            method: "PATCH",
            body: JSON.stringify(values)
        });
        return response.data;
    }
    async delete(rowId) {
        await this.client.request(`/v0/projects/${this.projectId}/db/tables/${this.tableName}/rows/${rowId}`, {
            method: "DELETE"
        });
    }
}
export class LingBaseClient {
    baseUrl;
    apiKey;
    controlPlaneToken;
    platformToken;
    constructor(options) {
        this.baseUrl = options.baseUrl.replace(/\/$/, "");
        this.apiKey = options.apiKey;
        this.controlPlaneToken = options.controlPlaneToken;
        this.platformToken = options.platformToken;
    }
    async health() {
        return this.request("/health");
    }
    async runtimeStatus() {
        const response = await this.request("/v0/runtime/status");
        return response.data;
    }
    async automationStatus() {
        const response = await this.request("/v0/automation/status");
        return response.data;
    }
    /** @deprecated Use createForgeRun. Kept for older integrations. */
    async createCodexRun(input) {
        const response = await this.request("/v0/codex/runs", {
            method: "POST",
            body: JSON.stringify(input)
        });
        return response.data;
    }
    async createForgeRun(input) {
        const response = await this.request("/v0/forge/runs", {
            method: "POST",
            body: JSON.stringify(input)
        });
        return response.data;
    }
    /** @deprecated Use listForgeRuns. Kept for older integrations. */
    async listCodexRuns(limit = 20) {
        const response = await this.request(`/v0/codex/runs?limit=${encodeURIComponent(String(limit))}`);
        return response.data;
    }
    async listForgeRuns(limit = 20) {
        const response = await this.request(`/v0/forge/runs?limit=${encodeURIComponent(String(limit))}`);
        return response.data;
    }
    /** @deprecated Use getForgeRun. Kept for older integrations. */
    async getCodexRun(runId) {
        const response = await this.request(`/v0/codex/runs/${encodeURIComponent(runId)}`);
        return response.data;
    }
    async getForgeRun(runId) {
        const response = await this.request(`/v0/forge/runs/${encodeURIComponent(runId)}`);
        return response.data;
    }
    /** @deprecated Use createForgeSandboxRun. Kept for older integrations. */
    async createCodexSandboxRun(runId) {
        const response = await this.request(`/v0/codex/runs/${encodeURIComponent(runId)}/sandbox-runs`, {
            method: "POST"
        });
        return response.data;
    }
    async createForgeSandboxRun(runId) {
        const response = await this.request(`/v0/forge/runs/${encodeURIComponent(runId)}/sandbox-runs`, {
            method: "POST"
        });
        return response.data;
    }
    /** @deprecated Use createForgeSandboxRunnerRun. Kept for older integrations. */
    async createCodexSandboxRunnerRun(runId) {
        const response = await this.request(`/v0/codex/runs/${encodeURIComponent(runId)}/sandbox-runs/runner`, {
            method: "POST"
        });
        return response.data;
    }
    async createForgeSandboxRunnerRun(runId) {
        const response = await this.request(`/v0/forge/runs/${encodeURIComponent(runId)}/sandbox-runs/runner`, {
            method: "POST"
        });
        return response.data;
    }
    /** @deprecated Use applyForgeSandboxRun. Kept for older integrations. */
    async applyCodexSandboxRun(runId, sandboxRunId) {
        const response = await this.request(`/v0/codex/runs/${encodeURIComponent(runId)}/sandbox-runs/${encodeURIComponent(sandboxRunId)}/apply`, {
            method: "POST"
        });
        return response.data;
    }
    async applyForgeSandboxRun(runId, sandboxRunId) {
        const response = await this.request(`/v0/forge/runs/${encodeURIComponent(runId)}/sandbox-runs/${encodeURIComponent(sandboxRunId)}/apply`, {
            method: "POST"
        });
        return response.data;
    }
    /** @deprecated Use listForgeSandboxApplyRuns. Kept for older integrations. */
    async listCodexSandboxApplyRuns(runId, sandboxRunId, limit = 10) {
        const response = await this.request(`/v0/codex/runs/${encodeURIComponent(runId)}/sandbox-runs/${encodeURIComponent(sandboxRunId)}/apply-runs?limit=${encodeURIComponent(String(limit))}`);
        return response.data;
    }
    async listForgeSandboxApplyRuns(runId, sandboxRunId, limit = 10) {
        const response = await this.request(`/v0/forge/runs/${encodeURIComponent(runId)}/sandbox-runs/${encodeURIComponent(sandboxRunId)}/apply-runs?limit=${encodeURIComponent(String(limit))}`);
        return response.data;
    }
    /** @deprecated Use listForgeSandboxRuns. Kept for older integrations. */
    async listCodexSandboxRuns(runId, limit = 10) {
        const response = await this.request(`/v0/codex/runs/${encodeURIComponent(runId)}/sandbox-runs?limit=${encodeURIComponent(String(limit))}`);
        return response.data;
    }
    async listForgeSandboxRuns(runId, limit = 10) {
        const response = await this.request(`/v0/forge/runs/${encodeURIComponent(runId)}/sandbox-runs?limit=${encodeURIComponent(String(limit))}`);
        return response.data;
    }
    from(projectId, tableName) {
        return new TableQueryBuilder(this, projectId, tableName);
    }
    async listTables(projectId) {
        const response = await this.request(`/v0/projects/${projectId}/db/tables`);
        return response.data;
    }
    async createTable(projectId, input) {
        const response = await this.request(`/v0/projects/${projectId}/db/tables`, {
            method: "POST",
            body: JSON.stringify(input)
        });
        return response.data;
    }
    async listProjects() {
        const response = await this.request("/v0/projects");
        return response.data;
    }
    async createProject(input) {
        const response = await this.request("/v0/projects", {
            method: "POST",
            body: JSON.stringify(input)
        });
        return response.data;
    }
    async createPlatformAccount(input) {
        const response = await this.request("/v0/platform/accounts", {
            method: "POST",
            body: JSON.stringify(input)
        });
        return response.data;
    }
    async signUpPlatformAccount(input) {
        const response = await this.request("/v0/platform/signup", {
            method: "POST",
            body: JSON.stringify(input)
        });
        return response.data;
    }
    async signInPlatformAccount(input) {
        const response = await this.request("/v0/platform/signin", {
            method: "POST",
            body: JSON.stringify(input)
        });
        return response.data;
    }
    async getPlatformAccount() {
        const response = await this.request("/v0/platform/me");
        return response.data;
    }
    async listBillingPackages() {
        const response = await this.request("/v0/billing/packages");
        return response.data;
    }
    async createBillingCheckout(input) {
        const response = await this.request("/v0/billing/checkout", {
            method: "POST",
            body: JSON.stringify(input)
        });
        return response.data;
    }
    async listBillingOrders(limit = 50) {
        const response = await this.request(`/v0/billing/orders?limit=${encodeURIComponent(String(limit))}`);
        return response.data;
    }
    async createPilotLead(input) {
        const response = await this.request("/v0/public/pilot-leads", {
            method: "POST",
            body: JSON.stringify(input)
        });
        return response.data;
    }
    async listPilotLeads(limit = 50) {
        const response = await this.request(`/v0/pilot-leads?limit=${encodeURIComponent(String(limit))}`);
        return response.data;
    }
    async updatePilotLead(leadId, input) {
        const response = await this.request(`/v0/pilot-leads/${leadId}`, {
            method: "PATCH",
            body: JSON.stringify(input)
        });
        return response.data;
    }
    async listApiKeys(projectId) {
        const response = await this.request(`/v0/projects/${projectId}/api-keys`);
        return response.data;
    }
    async createApiKey(projectId, input) {
        const response = await this.request(`/v0/projects/${projectId}/api-keys`, {
            method: "POST",
            body: JSON.stringify(input)
        });
        return response.data;
    }
    async revokeApiKey(projectId, keyId) {
        await this.request(`/v0/projects/${projectId}/api-keys/${keyId}`, {
            method: "DELETE"
        });
    }
    async verifyProjectApiKey(projectId) {
        const response = await this.request(`/v0/projects/${projectId}/runtime/verify`);
        return response.data;
    }
    async listAuthUsers(projectId) {
        const response = await this.request(`/v0/projects/${projectId}/auth/users`);
        return response.data;
    }
    async updateAuthUser(projectId, userId, input) {
        const response = await this.request(`/v0/projects/${projectId}/auth/users/${userId}`, {
            method: "PATCH",
            body: JSON.stringify(input)
        });
        return response.data;
    }
    async listUserSessions(projectId, userId) {
        const response = await this.request(`/v0/projects/${projectId}/auth/users/${userId}/sessions`);
        return response.data;
    }
    async revokeUserSessions(projectId, userId) {
        const response = await this.request(`/v0/projects/${projectId}/auth/users/${userId}/sessions/revoke`, { method: "POST" });
        return response.data;
    }
    async listAuthAuditLogs(projectId, limit = 50) {
        const response = await this.request(`/v0/projects/${projectId}/auth/audit-logs?limit=${encodeURIComponent(String(limit))}`);
        return response.data;
    }
    async getAuthConfig(projectId) {
        const response = await this.request(`/v0/projects/${projectId}/auth/config`);
        return response.data;
    }
    async updateAuthConfig(projectId, input) {
        const response = await this.request(`/v0/projects/${projectId}/auth/config`, {
            method: "PATCH",
            body: JSON.stringify(input)
        });
        return response.data;
    }
    async signUp(projectId, input) {
        const response = await this.request(`/v0/projects/${projectId}/auth/signup`, {
            method: "POST",
            body: JSON.stringify(input)
        });
        return response.data;
    }
    async signIn(projectId, input) {
        const response = await this.request(`/v0/projects/${projectId}/auth/signin`, {
            method: "POST",
            body: JSON.stringify(input)
        });
        return response.data;
    }
    async requestPhoneVerification(projectId, input) {
        const response = await this.request(`/v0/projects/${projectId}/auth/phone-code/request`, {
            method: "POST",
            body: JSON.stringify(input)
        });
        return response.data;
    }
    async confirmPhoneVerification(projectId, input) {
        const response = await this.request(`/v0/projects/${projectId}/auth/phone-code/confirm`, {
            method: "POST",
            body: JSON.stringify(input)
        });
        return response.data;
    }
    async refreshSession(projectId, input) {
        const response = await this.request(`/v0/projects/${projectId}/auth/refresh`, {
            method: "POST",
            body: JSON.stringify(input)
        });
        return response.data;
    }
    async signOut(projectId, input) {
        await this.request(`/v0/projects/${projectId}/auth/signout`, {
            method: "POST",
            body: JSON.stringify(input)
        });
    }
    async requestPasswordReset(projectId, input) {
        const response = await this.request(`/v0/projects/${projectId}/auth/password-reset/request`, {
            method: "POST",
            body: JSON.stringify(input)
        });
        return response.data;
    }
    async confirmPasswordReset(projectId, input) {
        const response = await this.request(`/v0/projects/${projectId}/auth/password-reset/confirm`, {
            method: "POST",
            body: JSON.stringify(input)
        });
        return response.data;
    }
    async requestEmailVerification(projectId, input) {
        const response = await this.request(`/v0/projects/${projectId}/auth/email-verification/request`, {
            method: "POST",
            body: JSON.stringify(input)
        });
        return response.data;
    }
    async confirmEmailVerification(projectId, input) {
        const response = await this.request(`/v0/projects/${projectId}/auth/email-verification/confirm`, {
            method: "POST",
            body: JSON.stringify(input)
        });
        return response.data;
    }
    async getAuthUser(projectId, accessToken) {
        const response = await this.request(`/v0/projects/${projectId}/auth/me`, {
            headers: {
                authorization: `Bearer ${accessToken}`
            }
        });
        return response.data;
    }
    async listBuckets(projectId) {
        const response = await this.request(`/v0/projects/${projectId}/storage/buckets`);
        return response.data;
    }
    async createBucket(projectId, input) {
        const response = await this.request(`/v0/projects/${projectId}/storage/buckets`, {
            method: "POST",
            body: JSON.stringify(input)
        });
        return response.data;
    }
    async deleteBucket(projectId, bucketName) {
        await this.request(`/v0/projects/${projectId}/storage/buckets/${bucketName}`, {
            method: "DELETE"
        });
    }
    async listObjects(projectId, bucketName) {
        const response = await this.request(`/v0/projects/${projectId}/storage/buckets/${bucketName}/objects`);
        return response.data;
    }
    async createObject(projectId, bucketName, input) {
        const response = await this.request(`/v0/projects/${projectId}/storage/buckets/${bucketName}/objects`, {
            method: "POST",
            body: JSON.stringify(input)
        });
        return response.data;
    }
    async createUploadUrl(projectId, input) {
        const response = await this.request(`/v0/projects/${projectId}/storage/sign-upload`, {
            method: "POST",
            body: JSON.stringify(input)
        });
        return response.data;
    }
    async confirmUpload(projectId, input) {
        const response = await this.request(`/v0/projects/${projectId}/storage/confirm-upload`, {
            method: "POST",
            body: JSON.stringify(input)
        });
        return response.data;
    }
    async createDownloadUrl(projectId, input) {
        const response = await this.request(`/v0/projects/${projectId}/storage/sign-download`, {
            method: "POST",
            body: JSON.stringify(input)
        });
        return response.data;
    }
    async createSchemaPrompt(input) {
        const response = await this.request("/v0/ai/schema-prompt", {
            method: "POST",
            body: JSON.stringify(input)
        });
        return response.data.prompt;
    }
    async createChatCompletion(projectId, input) {
        return this.request(`/v0/projects/${projectId}/ai/chat/completions`, {
            method: "POST",
            body: JSON.stringify(input)
        });
    }
    async getAiRelayUsage(projectId, limit = 50) {
        const response = await this.request(`/v0/projects/${projectId}/ai/usage?limit=${encodeURIComponent(String(limit))}`);
        return response.data;
    }
    async deleteObject(projectId, bucketName, path) {
        await this.request(`/v0/projects/${projectId}/storage/buckets/${bucketName}/objects?path=${encodeURIComponent(path)}`, {
            method: "DELETE"
        });
    }
    async request(path, init = {}) {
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
            return undefined;
        }
        return response.json();
    }
}
export function createClient(options) {
    return new LingBaseClient(options);
}
//# sourceMappingURL=index.js.map