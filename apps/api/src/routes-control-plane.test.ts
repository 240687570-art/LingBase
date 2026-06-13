import test from "node:test";
import assert from "node:assert/strict";
import { createCipheriv, createSign, generateKeyPairSync } from "node:crypto";
import { mkdtemp, mkdir, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import Fastify from "fastify";
import type { ForgeRun, ForgeRunHistoryItem, ForgeSandboxApplyResult, ForgeSandboxRun } from "@lingbase/shared";
import type { ApiConfig } from "./config.js";
import type { AuthNotificationProvider } from "./notification-provider.js";
import { registerRoutes } from "./routes.js";
import type { SmsProvider } from "./sms-provider.js";
import type { StorageProvider } from "./storage-provider.js";
import type { LingBaseStore } from "./store.js";

const testKeyPair = generateKeyPairSync("rsa", { modulusLength: 2048 });
const testPrivateKey = testKeyPair.privateKey.export({ type: "pkcs8", format: "pem" }).toString();
const testPublicKey = testKeyPair.publicKey.export({ type: "spki", format: "pem" }).toString();
const testWechatApiV3Key = "12345678901234567890123456789012";

function encryptWechatResource(resource: Record<string, unknown>) {
  const nonce = "wechatnonce123";
  const associatedData = "transaction";
  const cipher = createCipheriv("aes-256-gcm", Buffer.from(testWechatApiV3Key, "utf8"), Buffer.from(nonce, "utf8"));
  cipher.setAAD(Buffer.from(associatedData, "utf8"));
  const encrypted = Buffer.concat([cipher.update(JSON.stringify(resource), "utf8"), cipher.final()]);
  return {
    associatedData,
    ciphertext: Buffer.concat([encrypted, cipher.getAuthTag()]).toString("base64"),
    nonce
  };
}

function buildWechatNotification(input: { outTradeNo: string; tradeState?: string; transactionId?: string }) {
  const resource = encryptWechatResource({
    out_trade_no: input.outTradeNo,
    transaction_id: input.transactionId ?? "wx_trade_123",
    trade_state: input.tradeState ?? "SUCCESS"
  });
  const bodyText = JSON.stringify({
    id: "notify_123",
    event_type: "TRANSACTION.SUCCESS",
    resource_type: "encrypt-resource",
    resource: {
      algorithm: "AEAD_AES_256_GCM",
      ciphertext: resource.ciphertext,
      associated_data: resource.associatedData,
      nonce: resource.nonce
    }
  });
  const timestamp = Math.floor(Date.now() / 1000).toString();
  const nonce = "notify_nonce_123";
  const signer = createSign("RSA-SHA256");
  signer.update(`${timestamp}\n${nonce}\n${bodyText}\n`);
  signer.end();

  return {
    bodyText,
    headers: {
      "content-type": "application/json",
      "wechatpay-timestamp": timestamp,
      "wechatpay-nonce": nonce,
      "wechatpay-signature": signer.sign(testPrivateKey, "base64"),
      "wechatpay-serial": "PUB_KEY_ID_TEST"
    }
  };
}

function makeConfig(input: Partial<ApiConfig> = {}): ApiConfig {
  return {
    environment: "local",
    port: 4300,
    host: "127.0.0.1",
    databaseUrl: "postgres://example",
    redisUrl: undefined,
    controlPlaneToken: "control-secret",
    publicSignupEnabled: false,
    apiKeyPepper: "pepper",
    jwtSecret: "secret",
    sessionTtlSeconds: 3600,
    authReturnTestTokens: false,
    authDeliveryProvider: "none",
    authDeliveryWebhookUrl: undefined,
    authDeliveryWebhookSecret: undefined,
    authDeliveryWebhookMaxAttempts: 3,
    authDeliveryWebhookRetryDelayMs: 250,
    authSmtpHost: undefined,
    authSmtpPort: 465,
    authSmtpSecure: true,
    authSmtpUser: undefined,
    authSmtpPassword: undefined,
    authEmailFrom: undefined,
    authEmailReplyTo: undefined,
    pilotLeadNotifyEmail: undefined,
    authEmailRateLimitMax: 8,
    authEmailRateLimitWindowMs: 60_000,
    authRefreshRateLimitMax: 30,
    authRefreshRateLimitWindowMs: 60_000,
    smsProvider: "none",
    tencentCloudSecretId: undefined,
    tencentCloudSecretKey: undefined,
    tencentSmsRegion: "ap-guangzhou",
    tencentSmsEndpoint: "sms.tencentcloudapi.com",
    tencentSmsSdkAppId: undefined,
    tencentSmsSignName: undefined,
    tencentSmsTemplateId: undefined,
    tencentSmsTimeoutSeconds: 30,
    smsWebhookUrl: undefined,
    smsWebhookSecret: undefined,
    smsWebhookMaxAttempts: 3,
    smsWebhookRetryDelayMs: 250,
    aiRelayProvider: "none",
    aiRelayBaseUrl: undefined,
    aiRelayApiKey: undefined,
    aiRelayModel: undefined,
    aiRelayRequiredForHosted: false,
    aiRelayRateLimitMax: 20,
    aiRelayRateLimitWindowMs: 60_000,
    aiRelayFreeMonthlyTokenLimit: 100_000,
    wechatPayMchId: undefined,
    wechatPayAppId: undefined,
    wechatPayApiV3Key: undefined,
    wechatPayMerchantSerialNo: undefined,
    wechatPayNotifyUrl: undefined,
    wechatPayPrivateKey: undefined,
    wechatPayPrivateKeyPath: undefined,
    wechatPayApiBaseUrl: undefined,
    wechatPayPlatformPublicKeyId: undefined,
    wechatPayPlatformPublicKey: undefined,
    wechatPayPlatformPublicKeyPath: undefined,
    alipayAppId: undefined,
    alipayPrivateKey: undefined,
    alipayPublicKey: undefined,
    alipayNotifyUrl: undefined,
    alipayReturnUrl: undefined,
    alipayGatewayUrl: "https://openapi.alipay.com/gateway.do",
    alipayReconcileSecret: undefined,
    freeProjectLimit: 2,
    storageProvider: "minio",
    s3Endpoint: "http://localhost:9000",
    s3SignedUrlEndpoint: undefined,
    s3Region: "local",
    s3AccessKey: "access",
    s3SecretKey: "secret",
    s3Bucket: "lingbase",
    s3ForcePathStyle: true,
    s3EnsureBucket: true,
    s3SignedUrlForcePathStyle: true,
    s3RequestChecksumCalculation: "WHEN_REQUIRED",
    s3ResponseChecksumValidation: "WHEN_REQUIRED",
    forgeRunnerEnabled: false,
    forgeRunnerRepositoryRoot: process.cwd(),
    forgeRunnerWorkspaceRoot: undefined,
    forgeRunnerMaxCommandTimeoutSeconds: 180,
    ...input
  };
}

function summarizeTestForgeRun(run: ForgeRun): ForgeRunHistoryItem {
  return {
    id: run.id,
    objective: run.objective,
    repositoryKind: run.repositoryKind,
    ...(run.projectId ? { projectId: run.projectId } : {}),
    tableName: run.tableName,
    capabilities: run.capabilities,
    patchCount: run.patches.length,
    verificationCount: run.verification.length,
    repairStatus: run.phases.find((phase) => phase.id === "repair")?.status ?? "manual",
    createdAt: run.createdAt
  };
}

function makeStore(input: Partial<LingBaseStore> = {}): LingBaseStore {
  const project = {
    id: "proj_test",
    name: "Test Project",
    region: "local" as const,
    status: "active" as const,
    createdAt: "2026-05-20T00:00:00.000Z"
  };
  const forgeRuns: ForgeRun[] = [];
  const forgeSandboxRuns: ForgeSandboxRun[] = [];
  const forgeSandboxApplyRuns: ForgeSandboxApplyResult[] = [];

  return {
    listProjects: async () => [project],
    createProject: async () => project,
    getProject: async () => project,
    listApiKeys: async () => [],
    createApiKey: async () => ({
      id: "key_test",
      projectId: project.id,
      name: "Default",
      prefix: "lb_secret_test",
      rawKey: "lb_secret_test_raw",
      createdAt: "2026-05-20T00:00:00.000Z"
    }),
    verifyApiKey: async () => ({
      id: "key_test",
      projectId: project.id,
      name: "Default",
      prefix: "lb_secret_test"
    }),
    createAiRelayRequest: async () => ({
      id: "aireq_test",
      projectId: project.id,
      provider: "tokenai",
      status: "success",
      promptTokensEstimate: 1,
      completionTokensEstimate: 1,
      totalTokensEstimate: 2,
      latencyMs: 1,
      createdAt: "2026-05-21T00:00:00.000Z"
    }),
    listAiRelayRequests: async () => [],
    createForgeRun: async (run: ForgeRun) => {
      forgeRuns.unshift(run);
      forgeRuns.splice(50);
      return run;
    },
    listForgeRunHistory: async (limit = 20) => forgeRuns.slice(0, limit).map(summarizeTestForgeRun),
    getForgeRun: async (runId: string) => forgeRuns.find((run) => run.id === runId),
    createForgeSandboxRun: async (sandboxRun: ForgeSandboxRun) => {
      forgeSandboxRuns.unshift(sandboxRun);
      forgeSandboxRuns.splice(50);
      return sandboxRun;
    },
    listForgeSandboxRuns: async (runId: string, limit = 10) =>
      forgeSandboxRuns.filter((sandboxRun) => sandboxRun.forgeRunId === runId).slice(0, limit),
    createForgeSandboxApplyRun: async (applyRun: ForgeSandboxApplyResult) => {
      forgeSandboxApplyRuns.unshift(applyRun);
      forgeSandboxApplyRuns.splice(50);
      return applyRun;
    },
    listForgeSandboxApplyRuns: async (runId: string, sandboxRunId: string, limit = 10) =>
      forgeSandboxApplyRuns
        .filter((applyRun) => applyRun.forgeRunId === runId && applyRun.sandboxRunId === sandboxRunId)
        .slice(0, limit),
    getAiRelayUsageSummary: async () => ({
      projectId: project.id,
      requestCount: 0,
      successCount: 0,
      upstreamErrorCount: 0,
      promptTokensEstimate: 0,
      completionTokensEstimate: 0,
      totalTokensEstimate: 0
    }),
    createPlatformAccount: async () => ({
      id: "acct_test",
      email: "founder@example.com",
      role: "user",
      status: "active",
      plan: "free",
      createdAt: "2026-05-21T00:00:00.000Z"
    }),
    signInPlatformAccount: async () => ({
      account: {
        id: "acct_test",
        email: "founder@example.com",
        role: "user",
        status: "active",
        plan: "free",
        createdAt: "2026-05-21T00:00:00.000Z"
      },
      accessToken: "platform-token",
      expiresAt: "2026-05-22T00:00:00.000Z"
    }),
    verifyPlatformSession: async () => ({
      id: "acct_test",
      email: "founder@example.com",
      role: "user",
      status: "active",
      plan: "free",
      createdAt: "2026-05-21T00:00:00.000Z"
    }),
    getPlatformAccount: async () => ({
      id: "acct_test",
      email: "founder@example.com",
      role: "user",
      status: "active",
      plan: "free",
      createdAt: "2026-05-21T00:00:00.000Z"
    }),
    countOwnedProjects: async () => 0,
    getAiRelayAccountTokenUsage: async () => 0,
    createBillingOrder: async () => ({
      id: "bill_test",
      accountId: "acct_test",
      packageId: "team_trial_30d",
      provider: "alipay",
      outTradeNo: "bv_test",
      amountCents: 29_900,
      currency: "CNY",
      status: "pending",
      createdAt: "2026-05-22T00:00:00.000Z",
      updatedAt: "2026-05-22T00:00:00.000Z"
    }),
    updateBillingOrderPayment: async (input) => ({
      id: input.orderId,
      accountId: "acct_test",
      packageId: "team_trial_30d",
      provider: "alipay",
      outTradeNo: "bv_test",
      amountCents: 29_900,
      currency: "CNY",
      status: "pending",
      ...(input.paymentUrl ? { paymentUrl: input.paymentUrl } : {}),
      ...(input.codeUrl ? { codeUrl: input.codeUrl } : {}),
      createdAt: "2026-05-22T00:00:00.000Z",
      updatedAt: "2026-05-22T00:00:00.000Z"
    }),
    markBillingOrderPaid: async () => undefined,
    listBillingOrders: async () => [],
    createPilotLead: async () => ({
      id: "lead_test",
      contact: "founder@example.com",
      projectType: "AI app",
      currentStage: "Demo ready",
      mainPain: "Need China-ready backend",
      status: "new",
      createdAt: "2026-05-22T00:00:00.000Z",
      updatedAt: "2026-05-22T00:00:00.000Z"
    }),
    listPilotLeads: async () => [],
    updatePilotLead: async (leadId, input) => ({
      id: leadId,
      contact: "founder@example.com",
      projectType: "AI app",
      currentStage: "Demo ready",
      mainPain: "Need China-ready backend",
      status: input.status ?? "new",
      score: input.score,
      notes: input.notes,
      createdAt: "2026-05-22T00:00:00.000Z",
      updatedAt: "2026-05-22T00:00:00.000Z"
    }),
    revokeApiKey: async () => true,
    listAuthUsers: async () => [],
    ...input
  } as unknown as LingBaseStore;
}

async function makeApp(store: LingBaseStore = makeStore(), smsProvider?: SmsProvider) {
  const app = Fastify({ logger: false });
  const storageProvider = {
    ensureBucket: async () => undefined,
    createUploadUrl: async () => ({ url: "https://upload.example.com", expiresInSeconds: 900 }),
    createDownloadUrl: async () => ({ url: "https://download.example.com", expiresInSeconds: 900 }),
    headObject: async () => undefined,
    deleteObject: async () => undefined
  } satisfies StorageProvider;
  const notifications = {
    sendPasswordReset: async () => undefined,
    sendEmailVerification: async () => undefined
  } satisfies AuthNotificationProvider;

  await registerRoutes(app, store, storageProvider, makeConfig(), notifications, undefined, smsProvider);
  return app;
}

async function makeConfiguredApp(
  config: Partial<ApiConfig>,
  store: LingBaseStore = makeStore(),
  smsProvider?: SmsProvider
) {
  const app = Fastify({ logger: false });
  const storageProvider = {
    ensureBucket: async () => undefined,
    createUploadUrl: async () => ({ url: "https://upload.example.com", expiresInSeconds: 900 }),
    createDownloadUrl: async () => ({ url: "https://download.example.com", expiresInSeconds: 900 }),
    headObject: async () => undefined,
    deleteObject: async () => undefined
  } satisfies StorageProvider;
  const notifications = {
    sendPasswordReset: async () => undefined,
    sendEmailVerification: async () => undefined
  } satisfies AuthNotificationProvider;

  await registerRoutes(app, store, storageProvider, makeConfig(config), notifications, undefined, smsProvider);
  return app;
}

test("public Forge run route creates an agent task pack", async () => {
  const app = await makeApp();

  try {
    const response = await app.inject({
      method: "POST",
      url: "/v0/forge/runs",
      payload: {
        objective: "做一个普通用户能看懂的上传页面",
        repositoryKind: "react-vite",
        projectId: "proj_test",
        tableName: "app_uploads",
        capabilities: ["storage"],
        files: ["src/pages/UploadCenter.tsx"]
      }
    });

    assert.equal(response.statusCode, 200);
    const body = response.json() as {
      data: {
        id: string;
        taskPack: string;
        tableName: string;
        capabilities: string[];
        patches: Array<{ unifiedDiff: string }>;
        sandbox: { mode: string; commands: Array<{ command: string }> };
      };
    };
    assert.equal(body.data.tableName, "app_uploads");
    assert.deepEqual(body.data.capabilities, ["storage"]);
    assert.match(body.data.patches[0]?.unifiedDiff ?? "", /diff --git/);
    assert.equal(body.data.sandbox.mode, "local-sandbox");
    assert.equal(body.data.sandbox.commands.length > 0, true);
    assert.match(body.data.taskPack, /Basevora Forge Run/);
    assert.match(body.data.taskPack, /上传页面/);

    const history = await app.inject({
      method: "GET",
      url: "/v0/forge/runs?limit=5"
    });
    assert.equal(history.statusCode, 200);
    const historyBody = history.json() as { data: Array<{ id: string; objective: string; patchCount: number }> };
    assert.equal(historyBody.data[0]?.id, body.data.id);
    assert.equal(historyBody.data[0]?.objective, "做一个普通用户能看懂的上传页面");
    assert.equal(historyBody.data[0]?.patchCount, 1);

    const persistedRun = await app.inject({
      method: "GET",
      url: `/v0/forge/runs/${body.data.id}`
    });
    assert.equal(persistedRun.statusCode, 200);
    assert.equal(persistedRun.json().data.id, body.data.id);
    assert.match(persistedRun.json().data.taskPack, /Basevora Forge Run/);

    const legacyRun = await app.inject({
      method: "GET",
      url: `/v0/codex/runs/${body.data.id}`
    });
    assert.equal(legacyRun.statusCode, 200);
    assert.equal(legacyRun.json().data.id, body.data.id);

    const sandboxRun = await app.inject({
      method: "POST",
      url: `/v0/forge/runs/${body.data.id}/sandbox-runs`
    });
    assert.equal(sandboxRun.statusCode, 200);
    assert.equal(sandboxRun.json().data.forgeRunId, body.data.id);
    assert.equal(sandboxRun.json().data.codexRunId, body.data.id);
    assert.equal(sandboxRun.json().data.patchStatus, "passed");
    assert.equal(sandboxRun.json().data.commandStatus, "queued");
    assert.equal(sandboxRun.json().data.changeSet[0]?.status, "ready");
    assert.match(sandboxRun.json().data.report, /Forge Sandbox Run/);

    const sandboxRuns = await app.inject({
      method: "GET",
      url: `/v0/forge/runs/${body.data.id}/sandbox-runs?limit=5`
    });
    assert.equal(sandboxRuns.statusCode, 200);
    assert.equal(sandboxRuns.json().data[0]?.id, sandboxRun.json().data.id);

    const runner = await app.inject({
      method: "POST",
      url: `/v0/forge/runs/${body.data.id}/sandbox-runs/runner`,
      headers: { "x-lingbase-control-plane-token": "control-secret" }
    });
    assert.equal(runner.statusCode, 503);
    assert.match(runner.json().error, /disabled/);

    const apply = await app.inject({
      method: "POST",
      url: `/v0/forge/runs/${body.data.id}/sandbox-runs/${sandboxRun.json().data.id}/apply`,
      headers: { "x-lingbase-control-plane-token": "control-secret" }
    });
    assert.equal(apply.statusCode, 503);
    assert.match(apply.json().error, /writeback is disabled/);

    const applyHistory = await app.inject({
      method: "GET",
      url: `/v0/forge/runs/${body.data.id}/sandbox-runs/${sandboxRun.json().data.id}/apply-runs?limit=5`,
      headers: { "x-lingbase-control-plane-token": "control-secret" }
    });
    assert.equal(applyHistory.statusCode, 200);
    assert.deepEqual(applyHistory.json().data, []);
  } finally {
    await app.close();
  }
});

test("Forge run route uses AI Relay suggestions when configured", async () => {
  const originalFetch = globalThis.fetch;
  const requests: Array<{ url: string; headers: Headers; body?: BodyInit | null }> = [];
  globalThis.fetch = async (input, init) => {
    requests.push({
      url: String(input),
      headers: new Headers(init?.headers),
      body: init?.body
    });
    return new Response(
      JSON.stringify({
        choices: [
          {
            message: {
              content: JSON.stringify({
                files: [
                  {
                    path: "src/pages/UploadCenter.tsx",
                    purpose: "AI 建议：展示上传入口、空状态和错误重试。",
                    patchDraft: "AI 建议：生成上传中心页面，并保留服务端签名上传边界。"
                  }
                ],
                patches: [
                  {
                    path: "src/pages/UploadCenter.tsx",
                    summary: "AI 建议上传中心页面。",
                    risk: "medium",
                    unifiedDiff: [
                      "diff --git a/src/pages/UploadCenter.tsx b/src/pages/UploadCenter.tsx",
                      "new file mode 100644",
                      "index 0000000..1111111",
                      "--- /dev/null",
                      "+++ b/src/pages/UploadCenter.tsx",
                      "@@",
                      "+export function UploadCenter() {",
                      "+  return <main>上传中心</main>;",
                      "+}"
                    ].join("\n")
                  }
                ],
                verification: [
                  {
                    command: "npm run typecheck",
                    purpose: "AI 建议：确认上传中心类型正确。",
                    expected: "TypeScript 编译通过。"
                  }
                ]
              })
            }
          }
        ]
      }),
      { status: 200, headers: { "content-type": "application/json" } }
    );
  };
  const app = await makeConfiguredApp({
    aiRelayProvider: "tokenai",
    aiRelayBaseUrl: "https://api.example.com/v1",
    aiRelayApiKey: "relay-secret",
    aiRelayModel: "gpt-4.1-mini"
  });

  try {
    const response = await app.inject({
      method: "POST",
      url: "/v0/forge/runs",
      payload: {
        objective: "做一个上传中心",
        repositoryKind: "react-vite",
        files: ["src/pages/UploadCenter.tsx"],
        verificationCommands: ["npm run typecheck"]
      }
    });

    assert.equal(response.statusCode, 200);
    const body = response.json() as {
      data: {
        taskPack: string;
        files: Array<{ purpose: string }>;
        patches: Array<{ summary: string; risk: string; unifiedDiff: string }>;
        verification: Array<{ purpose: string }>;
      };
    };
    assert.equal(requests[0]?.url, "https://api.example.com/v1/chat/completions");
    assert.equal(requests[0]?.headers.get("x-api-key"), "relay-secret");
    assert.match(String(requests[0]?.body), /strict JSON/);
    assert.doesNotMatch(String(requests[0]?.body), /relay-secret/);
    assert.match(body.data.taskPack, /AI Relay 增强/);
    assert.equal(body.data.files[0]?.purpose, "AI 建议：展示上传入口、空状态和错误重试。");
    assert.equal(body.data.patches[0]?.summary, "AI 建议上传中心页面。");
    assert.equal(body.data.patches[0]?.risk, "medium");
    assert.match(body.data.patches[0]?.unifiedDiff ?? "", /上传中心/);
    assert.equal(body.data.verification[0]?.purpose, "AI 建议：确认上传中心类型正确。");
  } finally {
    globalThis.fetch = originalFetch;
    await app.close();
  }
});

test("Forge repository browser reads only signed-in safe text files", async () => {
  const root = await mkdtemp(path.join(os.tmpdir(), "forge-repo-browser-"));
  await mkdir(path.join(root, "apps", "dashboard", "src"), { recursive: true });
  await mkdir(path.join(root, "apps", "dashboard", "node_modules"), { recursive: true });
  await writeFile(path.join(root, "apps", "dashboard", "src", "App.tsx"), "export function App() { return <main />; }\n");
  await writeFile(path.join(root, "apps", "dashboard", ".env"), "SECRET=do-not-read\n");
  await writeFile(path.join(root, "apps", "dashboard", "node_modules", "hidden.js"), "export const hidden = true;\n");

  const app = await makeConfiguredApp({
    forgeRunnerRepositoryRoot: root,
    forgeWritebackAllowedPathPrefixes: ["apps/dashboard/"]
  });

  try {
    const unauthorized = await app.inject({
      method: "GET",
      url: "/v0/forge/repository/tree"
    });
    assert.equal(unauthorized.statusCode, 401);

    const rootTree = await app.inject({
      method: "GET",
      url: "/v0/forge/repository/tree",
      headers: { "x-basevora-platform-token": "platform-token" }
    });
    assert.equal(rootTree.statusCode, 200);
    assert.ok(rootTree.json().data.entries.some((entry: { path: string }) => entry.path === "apps"));

    const sourceTree = await app.inject({
      method: "GET",
      url: "/v0/forge/repository/tree?path=apps/dashboard/src",
      headers: { "x-basevora-platform-token": "platform-token" }
    });
    assert.equal(sourceTree.statusCode, 200);
    assert.deepEqual(
      sourceTree.json().data.entries.map((entry: { path: string }) => entry.path),
      ["apps/dashboard/src/App.tsx"]
    );

    const file = await app.inject({
      method: "GET",
      url: "/v0/forge/repository/file?path=apps/dashboard/src/App.tsx",
      headers: { "x-basevora-platform-token": "platform-token" }
    });
    assert.equal(file.statusCode, 200);
    assert.match(file.json().data.content, /export function App/);

    const secret = await app.inject({
      method: "GET",
      url: "/v0/forge/repository/file?path=apps/dashboard/.env",
      headers: { "x-basevora-platform-token": "platform-token" }
    });
    assert.equal(secret.statusCode, 400);
    assert.doesNotMatch(secret.body, /SECRET/);
  } finally {
    await app.close();
    await rm(root, { recursive: true, force: true });
  }
});

test("control plane routes reject requests without the configured token", async () => {
  const app = await makeApp();

  try {
    for (const request of [
      { method: "GET", url: "/v0/projects" },
      { method: "POST", url: "/v0/projects", payload: { name: "New Project" } },
      { method: "GET", url: "/v0/projects/proj_test/api-keys" },
      { method: "POST", url: "/v0/projects/proj_test/api-keys", payload: { name: "Key" } },
      { method: "DELETE", url: "/v0/projects/proj_test/api-keys/key_test" },
      { method: "GET", url: "/v0/projects/proj_test/auth/users" },
      { method: "GET", url: "/v0/pilot-leads" },
      { method: "PATCH", url: "/v0/pilot-leads/lead_test", payload: { status: "contacted" } },
      { method: "POST", url: "/v0/notifications/sms/test", payload: { phoneNumber: "+8613812345678" } },
      { method: "POST", url: "/v0/forge/runs/codex_run_test/sandbox-runs/runner" },
      { method: "POST", url: "/v0/codex/runs/codex_run_test/sandbox-runs/runner" },
      { method: "POST", url: "/v0/forge/runs/codex_run_test/sandbox-runs/forge_sandbox_test/apply" },
      { method: "POST", url: "/v0/codex/runs/codex_run_test/sandbox-runs/forge_sandbox_test/apply" },
      { method: "GET", url: "/v0/forge/runs/codex_run_test/sandbox-runs/forge_sandbox_test/apply-runs" },
      { method: "GET", url: "/v0/codex/runs/codex_run_test/sandbox-runs/forge_sandbox_test/apply-runs" }
    ] as const) {
      const response = await app.inject(request);
      assert.equal(response.statusCode, 401, `${request.method} ${request.url}`);
    }
  } finally {
    await app.close();
  }
});

test("control plane routes accept requests with the configured token", async () => {
  const app = await makeApp();
  const headers = { "x-lingbase-control-plane-token": "control-secret" };

  try {
    const projects = await app.inject({ method: "GET", url: "/v0/projects", headers });
    const created = await app.inject({
      method: "POST",
      url: "/v0/projects",
      headers,
      payload: { name: "New Project" }
    });
    const users = await app.inject({ method: "GET", url: "/v0/projects/proj_test/auth/users", headers });
    const leads = await app.inject({ method: "GET", url: "/v0/pilot-leads", headers });
    const updatedLead = await app.inject({
      method: "PATCH",
      url: "/v0/pilot-leads/lead_test",
      headers,
      payload: { status: "contacted", score: 80 }
    });

    assert.equal(projects.statusCode, 200);
    assert.equal(created.statusCode, 201);
    assert.equal(users.statusCode, 200);
    assert.equal(leads.statusCode, 200);
    assert.equal(updatedLead.statusCode, 200);
    assert.equal(updatedLead.json().data.status, "contacted");
  } finally {
    await app.close();
  }
});

test("public pilot lead route accepts apply form submissions without control token", async () => {
  const created: unknown[] = [];
  const app = await makeConfiguredApp(
    { publicPilotLeadsEnabled: true },
    makeStore({
      createPilotLead: async (input) => {
        created.push(input);
        return {
          id: "lead_test",
          contact: input.contact,
          projectType: input.projectType,
          currentStage: input.currentStage,
          mainPain: input.mainPain,
          sourcePath: input.sourcePath,
          status: "new",
          createdAt: "2026-05-22T00:00:00.000Z",
          updatedAt: "2026-05-22T00:00:00.000Z"
        };
      }
    } as Partial<LingBaseStore>)
  );

  try {
    const response = await app.inject({
      method: "POST",
      url: "/v0/public/pilot-leads",
      payload: {
        contact: "founder@example.com",
        projectType: "AI app",
        currentStage: "Demo ready",
        mainPain: "Need China-ready backend",
        sourcePath: "/site/apply.html"
      }
    });

    assert.equal(response.statusCode, 201);
    assert.equal(response.json().data.id, "lead_test");
    assert.deepEqual(created, [
      {
        contact: "founder@example.com",
        projectType: "AI app",
        currentStage: "Demo ready",
        mainPain: "Need China-ready backend",
        sourcePath: "/site/apply.html"
      }
    ]);
  } finally {
    await app.close();
  }
});

test("public pilot lead route stays closed unless explicitly enabled", async () => {
  const app = await makeApp();

  try {
    const response = await app.inject({
      method: "POST",
      url: "/v0/public/pilot-leads",
      payload: {
        contact: "founder@example.com",
        projectType: "AI app",
        currentStage: "Demo ready",
        mainPain: "Need China-ready backend",
        sourcePath: "/site/apply.html"
      }
    });

    assert.equal(response.statusCode, 404);
    assert.match(response.json().error, /closed/);
  } finally {
    await app.close();
  }
});

test("control plane SMS test route sends through configured provider", async () => {
  const sent: Array<{ phoneNumber: string; templateParams?: string[]; sessionContext?: string }> = [];
  const app = await makeApp(makeStore(), {
    isConfigured: () => true,
    sendTemplate: async (input) => {
      sent.push(input);
      return {
        ok: true,
        requestId: "request-test",
        statuses: [{ phoneNumber: input.phoneNumber, code: "Ok" }]
      };
    }
  });
  const headers = { "x-lingbase-control-plane-token": "control-secret" };

  try {
    const response = await app.inject({
      method: "POST",
      url: "/v0/notifications/sms/test",
      headers,
      payload: {
        phoneNumber: "+8613812345678",
        templateParams: ["123456", "5"],
        sessionContext: "route-test"
      }
    });

    assert.equal(response.statusCode, 200);
    assert.equal(response.json().data.requestId, "request-test");
    assert.deepEqual(sent, [
      {
        phoneNumber: "+8613812345678",
        templateParams: ["123456", "5"],
        sessionContext: "route-test"
      }
    ]);
  } finally {
    await app.close();
  }
});

test("control plane SMS test route reports missing provider config", async () => {
  const app = await makeApp();
  const headers = { "x-lingbase-control-plane-token": "control-secret" };

  try {
    const response = await app.inject({
      method: "POST",
      url: "/v0/notifications/sms/test",
      headers,
      payload: { phoneNumber: "+8613812345678" }
    });

    assert.equal(response.statusCode, 503);
  } finally {
    await app.close();
  }
});

test("control plane can create platform accounts and users can sign in", async () => {
  const app = await makeApp();
  const headers = { "x-lingbase-control-plane-token": "control-secret" };

  try {
    const created = await app.inject({
      method: "POST",
      url: "/v0/platform/accounts",
      headers,
      payload: { email: "founder@example.com", password: "password123" }
    });
    const signedIn = await app.inject({
      method: "POST",
      url: "/v0/platform/signin",
      payload: { email: "founder@example.com", password: "password123" }
    });
    const me = await app.inject({
      method: "GET",
      url: "/v0/platform/me",
      headers: { "x-basevora-platform-token": "platform-token" }
    });

    assert.equal(created.statusCode, 201);
    assert.equal(signedIn.statusCode, 200);
    assert.equal(signedIn.json().data.accessToken, "platform-token");
    assert.equal(me.statusCode, 200);
    assert.equal(me.json().data.email, "founder@example.com");
  } finally {
    await app.close();
  }
});

test("public platform signup is blocked until explicitly enabled", async () => {
  const app = await makeApp();

  try {
    const response = await app.inject({
      method: "POST",
      url: "/v0/platform/signup",
      payload: { email: "user@example.com", password: "password123" }
    });

    assert.equal(response.statusCode, 403);
    assert.match(response.json().error, /Public signup is not enabled/);
  } finally {
    await app.close();
  }
});

test("public platform signup creates free user accounts when enabled", async () => {
  let createdInput;
  const app = await makeConfiguredApp(
    { publicSignupEnabled: true },
    makeStore({
      createPlatformAccount: async (input) => {
        createdInput = input;
        return {
          id: "acct_public",
          email: input.email,
          role: input.role ?? "user",
          status: "active",
          plan: input.plan ?? "free",
          createdAt: "2026-05-24T00:00:00.000Z"
        };
      }
    } as Partial<LingBaseStore>)
  );

  try {
    const response = await app.inject({
      method: "POST",
      url: "/v0/platform/signup",
      payload: { email: "public@example.com", password: "password123" }
    });

    assert.equal(response.statusCode, 201);
    assert.equal(response.json().data.email, "public@example.com");
    assert.equal(response.json().data.role, "user");
    assert.equal(response.json().data.plan, "free");
    assert.deepEqual(createdInput, {
      email: "public@example.com",
      password: "password123",
      role: "user",
      plan: "free"
    });
  } finally {
    await app.close();
  }
});

test("public platform signup is rate limited by email and IP", async () => {
  let createCalls = 0;
  const app = await makeConfiguredApp(
    {
      publicSignupEnabled: true,
      authEmailRateLimitMax: 1,
      authEmailRateLimitWindowMs: 60_000
    },
    makeStore({
      createPlatformAccount: async (input) => {
        createCalls += 1;
        return {
          id: `acct_public_${createCalls}`,
          email: input.email,
          role: input.role ?? "user",
          status: "active",
          plan: input.plan ?? "free",
          createdAt: "2026-05-24T00:00:00.000Z"
        };
      }
    } as Partial<LingBaseStore>)
  );

  try {
    const first = await app.inject({
      method: "POST",
      url: "/v0/platform/signup",
      payload: { email: "rate@example.com", password: "password123" }
    });
    const second = await app.inject({
      method: "POST",
      url: "/v0/platform/signup",
      payload: { email: "rate@example.com", password: "password123" }
    });

    assert.equal(first.statusCode, 201);
    assert.equal(second.statusCode, 429);
    assert.match(second.json().error, /注册请求过于频繁/);
    assert.equal(typeof second.headers["retry-after"], "string");
    assert.equal(createCalls, 1);
  } finally {
    await app.close();
  }
});

test("public platform signup returns a clear conflict for existing email", async () => {
  const app = await makeConfiguredApp(
    { publicSignupEnabled: true },
    makeStore({
      createPlatformAccount: async () => {
        throw Object.assign(new Error("duplicate email"), { code: "23505" });
      }
    } as Partial<LingBaseStore>)
  );

  try {
    const response = await app.inject({
      method: "POST",
      url: "/v0/platform/signup",
      payload: { email: "exists@example.com", password: "password123" }
    });

    assert.equal(response.statusCode, 409);
    assert.match(response.json().error, /该邮箱已注册/);
  } finally {
    await app.close();
  }
});

test("free platform account cannot create more than configured free projects", async () => {
  const app = await makeConfiguredApp(
    { freeProjectLimit: 2 },
    makeStore({
      countOwnedProjects: async () => 2
    } as Partial<LingBaseStore>)
  );

  try {
    const response = await app.inject({
      method: "POST",
      url: "/v0/projects",
      headers: { "x-basevora-platform-token": "platform-token" },
      payload: { name: "Third Project" }
    });

    assert.equal(response.statusCode, 402);
    assert.match(response.json().error, /Free plan project limit reached/);
  } finally {
    await app.close();
  }
});

test("billing checkout creates signed Alipay payment URL for platform account", async () => {
  const app = await makeConfiguredApp({
    alipayAppId: "2018000000000000",
    alipayPrivateKey: testPrivateKey,
    alipayPublicKey: "public",
    alipayNotifyUrl: "https://basevora.example.com/api/v0/billing/webhooks/alipay",
    alipayReturnUrl: "https://basevora.example.com/billing/return"
  });

  try {
    const packages = await app.inject({
      method: "GET",
      url: "/v0/billing/packages"
    });
    const checkout = await app.inject({
      method: "POST",
      url: "/v0/billing/checkout",
      headers: { "x-basevora-platform-token": "platform-token" },
      payload: {
        provider: "alipay",
        packageId: "team_trial_30d"
      }
    });
    const orders = await app.inject({
      method: "GET",
      url: "/v0/billing/orders",
      headers: { "x-basevora-platform-token": "platform-token" }
    });

    assert.equal(packages.statusCode, 200);
    assert.equal(packages.json().data[0].id, "team_trial_30d");
    assert.equal(checkout.statusCode, 200);
    assert.equal(checkout.json().data.order.amountCents, 29_900);
    assert.equal(checkout.json().data.payment.provider, "alipay");
    assert.match(checkout.json().data.payment.paymentUrl, /alipay.trade.page.pay/);
    assert.equal(orders.statusCode, 200);
  } finally {
    await app.close();
  }
});

test("WeChat Pay webhook marks successful notifications as paid", async () => {
  const paidCalls: Array<{ outTradeNo: string; providerTradeNo?: string }> = [];
  const notification = buildWechatNotification({
    outTradeNo: "bv_wechat_callback_123",
    transactionId: "wx_trade_123"
  });
  const app = await makeConfiguredApp(
    {
      wechatPayApiV3Key: testWechatApiV3Key,
      wechatPayPlatformPublicKeyId: "PUB_KEY_ID_TEST",
      wechatPayPlatformPublicKey: testPublicKey
    },
    makeStore({
      markBillingOrderPaid: async (input) => {
        paidCalls.push(input);
        return undefined;
      }
    } as Partial<LingBaseStore>)
  );

  try {
    const response = await app.inject({
      method: "POST",
      url: "/v0/billing/webhooks/wechat",
      headers: notification.headers,
      payload: notification.bodyText
    });

    assert.equal(response.statusCode, 200);
    assert.deepEqual(response.json(), { code: "SUCCESS", message: "成功" });
    assert.deepEqual(paidCalls, [
      {
        outTradeNo: "bv_wechat_callback_123",
        providerTradeNo: "wx_trade_123"
      }
    ]);
  } finally {
    await app.close();
  }
});

test("WeChat Pay webhook rejects invalid signatures", async () => {
  const notification = buildWechatNotification({ outTradeNo: "bv_wechat_callback_123" });
  const app = await makeConfiguredApp({
    wechatPayApiV3Key: testWechatApiV3Key,
    wechatPayPlatformPublicKeyId: "PUB_KEY_ID_TEST",
    wechatPayPlatformPublicKey: testPublicKey
  });

  try {
    const response = await app.inject({
      method: "POST",
      url: "/v0/billing/webhooks/wechat",
      headers: {
        ...notification.headers,
        "wechatpay-signature": "bad-signature"
      },
      payload: notification.bodyText
    });

    assert.equal(response.statusCode, 400);
    assert.equal(response.json().code, "FAIL");
  } finally {
    await app.close();
  }
});

test("platform account can create API keys for owned projects", async () => {
  const app = await makeApp(
    makeStore({
      getProject: async () => ({
        id: "proj_test",
        name: "Owned Project",
        region: "local",
        status: "active",
        ownerAccountId: "acct_test",
        createdAt: "2026-05-21T00:00:00.000Z"
      })
    } as Partial<LingBaseStore>)
  );

  try {
    const response = await app.inject({
      method: "POST",
      url: "/v0/projects/proj_test/api-keys",
      headers: { "x-basevora-platform-token": "platform-token" },
      payload: { name: "Owned key" }
    });

    assert.equal(response.statusCode, 201);
    assert.equal(response.json().data.projectId, "proj_test");
  } finally {
    await app.close();
  }
});

test("platform account cannot create API keys for other accounts projects", async () => {
  const app = await makeApp(
    makeStore({
      getProject: async () => ({
        id: "proj_other",
        name: "Other Project",
        region: "local",
        status: "active",
        ownerAccountId: "acct_other",
        createdAt: "2026-05-21T00:00:00.000Z"
      })
    } as Partial<LingBaseStore>)
  );

  try {
    const response = await app.inject({
      method: "POST",
      url: "/v0/projects/proj_other/api-keys",
      headers: { "x-basevora-platform-token": "platform-token" },
      payload: { name: "Nope" }
    });

    assert.equal(response.statusCode, 403);
  } finally {
    await app.close();
  }
});

test("phone auth request sends SMS code and strips local code from response", async () => {
  const sent: Array<{ phoneNumber: string; templateParams?: string[]; sessionContext?: string }> = [];
  const app = await makeApp(
    makeStore({
      requestPhoneVerification: async () => ({
        ok: true,
        verificationCode: "123456",
        expiresAt: "2026-05-21T12:00:00.000Z"
      })
    } as Partial<LingBaseStore>),
    {
      isConfigured: () => true,
      sendTemplate: async (input) => {
        sent.push(input);
        return {
          ok: true,
          requestId: "request-test",
          statuses: [{ phoneNumber: input.phoneNumber, code: "Ok" }]
        };
      }
    }
  );

  try {
    const response = await app.inject({
      method: "POST",
      url: "/v0/projects/proj_test/auth/phone-code/request",
      payload: { phoneNumber: "13812345678" }
    });

    assert.equal(response.statusCode, 200);
    assert.deepEqual(response.json().data, { ok: true });
    assert.deepEqual(sent, [
      {
        phoneNumber: "13812345678",
        templateParams: ["123456"],
        sessionContext: "auth-phone:proj_test"
      }
    ]);
  } finally {
    await app.close();
  }
});

test("phone auth confirm returns an auth session", async () => {
  const app = await makeApp(
    makeStore({
      confirmPhoneVerification: async () => ({
        user: {
          id: "user_phone",
          projectId: "proj_test",
          email: "8613812345678@phone.auth.lingbase.local",
          phoneNumber: "+8613812345678",
          status: "active",
          createdAt: "2026-05-21T00:00:00.000Z",
          phoneVerifiedAt: "2026-05-21T00:00:00.000Z"
        },
        accessToken: "access-token",
        refreshToken: "refresh-token",
        expiresAt: "2026-05-22T00:00:00.000Z"
      })
    } as Partial<LingBaseStore>)
  );

  try {
    const response = await app.inject({
      method: "POST",
      url: "/v0/projects/proj_test/auth/phone-code/confirm",
      payload: { phoneNumber: "13812345678", code: "123456" }
    });

    assert.equal(response.statusCode, 200);
    assert.equal(response.json().data.user.phoneNumber, "+8613812345678");
    assert.equal(response.json().data.accessToken, "access-token");
  } finally {
    await app.close();
  }
});

test("AI relay rejects invalid chat completion requests before upstream", async () => {
  const app = await makeConfiguredApp({
    aiRelayProvider: "tokenai",
    aiRelayBaseUrl: "https://tokenaicloud.com/functions/v1/api-proxy",
    aiRelayApiKey: "relay-secret"
  });

  try {
    const response = await app.inject({
      method: "POST",
      url: "/v0/projects/proj_test/ai/chat/completions",
      headers: { authorization: "Bearer lb_secret_test_raw" },
      payload: { prompt: "hello" }
    });

    assert.equal(response.statusCode, 400);
    assert.match(response.json().error, /messages array/);
  } finally {
    await app.close();
  }
});

test("AI relay applies per project and IP rate limit", async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () =>
    new Response(JSON.stringify({ id: "chatcmpl_test", choices: [] }), {
      status: 200,
      headers: { "content-type": "application/json" }
    });
  const app = await makeConfiguredApp({
    aiRelayProvider: "tokenai",
    aiRelayBaseUrl: "https://tokenaicloud.com/functions/v1/api-proxy",
    aiRelayApiKey: "relay-secret",
    aiRelayRateLimitMax: 1,
    aiRelayRateLimitWindowMs: 60_000
  });

  try {
    const payload = { messages: [{ role: "user", content: "hello" }] };
    const first = await app.inject({
      method: "POST",
      url: "/v0/projects/proj_test/ai/chat/completions",
      headers: { authorization: "Bearer lb_secret_test_raw" },
      payload
    });
    const second = await app.inject({
      method: "POST",
      url: "/v0/projects/proj_test/ai/chat/completions",
      headers: { authorization: "Bearer lb_secret_test_raw" },
      payload
    });

    assert.notEqual(first.statusCode, 429);
    assert.equal(second.statusCode, 429);
    assert.match(second.json().error, /Too many AI relay requests/);
  } finally {
    globalThis.fetch = originalFetch;
    await app.close();
  }
});

test("AI relay records usage and exposes project usage ledger", async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () =>
    new Response(
      JSON.stringify({
        id: "chatcmpl_test",
        choices: [{ message: { role: "assistant", content: "hello from relay" } }],
        usage: { prompt_tokens: 4, completion_tokens: 3, total_tokens: 7 }
      }),
      {
        status: 200,
        headers: { "content-type": "application/json" }
      }
    );
  const records: unknown[] = [];
  const app = await makeConfiguredApp(
    {
      aiRelayProvider: "tokenai",
      aiRelayBaseUrl: "https://tokenaicloud.com/functions/v1/api-proxy",
      aiRelayApiKey: "relay-secret"
    },
    makeStore({
      getProject: async () => ({
        id: "proj_test",
        name: "Owned Project",
        region: "local",
        status: "active",
        ownerAccountId: "acct_test",
        createdAt: "2026-05-21T00:00:00.000Z"
      }),
      createAiRelayRequest: async (input) => {
        records.push(input);
        return {
          id: "aireq_test",
          projectId: input.projectId,
          accountId: input.accountId,
          provider: input.provider,
          model: input.model,
          status: input.status,
          upstreamStatus: input.upstreamStatus,
          promptTokensEstimate: input.promptTokensEstimate,
          completionTokensEstimate: input.completionTokensEstimate,
          totalTokensEstimate: input.totalTokensEstimate,
          latencyMs: input.latencyMs,
          createdAt: "2026-05-21T00:00:00.000Z"
        };
      },
      getAiRelayUsageSummary: async () => ({
        projectId: "proj_test",
        requestCount: 1,
        successCount: 1,
        upstreamErrorCount: 0,
        promptTokensEstimate: 4,
        completionTokensEstimate: 3,
        totalTokensEstimate: 7
      }),
      listAiRelayRequests: async () => [
        {
          id: "aireq_test",
          projectId: "proj_test",
          accountId: "acct_test",
          provider: "tokenai",
          status: "success",
          upstreamStatus: 200,
          promptTokensEstimate: 4,
          completionTokensEstimate: 3,
          totalTokensEstimate: 7,
          latencyMs: 1,
          createdAt: "2026-05-21T00:00:00.000Z"
        }
      ]
    } as Partial<LingBaseStore>)
  );

  try {
    const completion = await app.inject({
      method: "POST",
      url: "/v0/projects/proj_test/ai/chat/completions",
      headers: { authorization: "Bearer lb_secret_test_raw" },
      payload: { messages: [{ role: "user", content: "hello" }] }
    });
    const usage = await app.inject({
      method: "GET",
      url: "/v0/projects/proj_test/ai/usage?limit=10",
      headers: { authorization: "Bearer lb_secret_test_raw" }
    });

    assert.equal(completion.statusCode, 200);
    assert.equal(records.length, 1);
    assert.deepEqual(records[0], {
      projectId: "proj_test",
      accountId: "acct_test",
      provider: "tokenai",
      status: "success",
      upstreamStatus: 200,
      promptTokensEstimate: 4,
      completionTokensEstimate: 3,
      totalTokensEstimate: 7,
      latencyMs: (records[0] as { latencyMs: number }).latencyMs
    });
    assert.equal(usage.statusCode, 200);
    assert.equal(usage.json().data.summary.totalTokensEstimate, 7);
    assert.equal(usage.json().data.requests[0].id, "aireq_test");
  } finally {
    globalThis.fetch = originalFetch;
    await app.close();
  }
});

test("AI relay blocks free accounts after monthly token quota is reached", async () => {
  const originalFetch = globalThis.fetch;
  let upstreamCalled = false;
  globalThis.fetch = async () => {
    upstreamCalled = true;
    return new Response(JSON.stringify({ id: "chatcmpl_test", choices: [] }), {
      status: 200,
      headers: { "content-type": "application/json" }
    });
  };
  const records: unknown[] = [];
  const app = await makeConfiguredApp(
    {
      aiRelayProvider: "tokenai",
      aiRelayBaseUrl: "https://tokenaicloud.com/functions/v1/api-proxy",
      aiRelayApiKey: "relay-secret",
      aiRelayFreeMonthlyTokenLimit: 5
    },
    makeStore({
      getProject: async () => ({
        id: "proj_test",
        name: "Owned Project",
        region: "local",
        status: "active",
        ownerAccountId: "acct_test",
        createdAt: "2026-05-21T00:00:00.000Z"
      }),
      getAiRelayAccountTokenUsage: async () => 5,
      createAiRelayRequest: async (input) => {
        records.push(input);
        return {
          id: "aireq_test",
          projectId: input.projectId,
          provider: input.provider,
          status: input.status,
          promptTokensEstimate: input.promptTokensEstimate,
          completionTokensEstimate: input.completionTokensEstimate,
          totalTokensEstimate: input.totalTokensEstimate,
          latencyMs: input.latencyMs,
          createdAt: "2026-05-21T00:00:00.000Z"
        };
      }
    } as Partial<LingBaseStore>)
  );

  try {
    const response = await app.inject({
      method: "POST",
      url: "/v0/projects/proj_test/ai/chat/completions",
      headers: { authorization: "Bearer lb_secret_test_raw" },
      payload: { messages: [{ role: "user", content: "hello" }] }
    });

    assert.equal(response.statusCode, 402);
    assert.match(response.json().error, /Free AI relay monthly token quota reached/);
    assert.equal(response.json().quota.monthlyTokenLimit, 5);
    assert.equal(upstreamCalled, false);
    assert.equal(records.length, 0);
  } finally {
    globalThis.fetch = originalFetch;
    await app.close();
  }
});

test("database table creation returns bad request for invalid table definitions", async () => {
  const app = await makeApp(
    makeStore({
      createAppTable: async () => {
        throw new Error("Table name must start with app_ and contain only lowercase letters, numbers, and underscores.");
      }
    } as Partial<LingBaseStore>)
  );

  try {
    const response = await app.inject({
      method: "POST",
      url: "/v0/projects/proj_test/db/tables",
      headers: { authorization: "Bearer lb_secret_test_raw" },
      payload: { tableName: "todos", columns: [{ name: "title", type: "text" }] }
    });

    assert.equal(response.statusCode, 400);
    assert.match(response.json().error, /Table name must start with app_/);
  } finally {
    await app.close();
  }
});
