import test from "node:test";
import assert from "node:assert/strict";
import { generateKeyPairSync } from "node:crypto";
import Fastify from "fastify";
import type { ApiConfig } from "./config.js";
import type { AuthNotificationProvider } from "./notification-provider.js";
import { registerRoutes } from "./routes.js";
import type { SmsProvider } from "./sms-provider.js";
import type { StorageProvider } from "./storage-provider.js";
import type { LingBaseStore } from "./store.js";

const testPrivateKey = generateKeyPairSync("rsa", { modulusLength: 2048 })
  .privateKey.export({ type: "pkcs8", format: "pem" })
  .toString();

function makeConfig(input: Partial<ApiConfig> = {}): ApiConfig {
  return {
    environment: "local",
    port: 4300,
    host: "127.0.0.1",
    databaseUrl: "postgres://example",
    redisUrl: undefined,
    controlPlaneToken: "control-secret",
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
    ...input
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
      packageId: "pilot_30d_standard",
      provider: "alipay",
      outTradeNo: "bv_test",
      amountCents: 980_000,
      currency: "CNY",
      status: "pending",
      createdAt: "2026-05-22T00:00:00.000Z",
      updatedAt: "2026-05-22T00:00:00.000Z"
    }),
    updateBillingOrderPayment: async (input) => ({
      id: input.orderId,
      accountId: "acct_test",
      packageId: "pilot_30d_standard",
      provider: "alipay",
      outTradeNo: "bv_test",
      amountCents: 980_000,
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
      { method: "POST", url: "/v0/notifications/sms/test", payload: { phoneNumber: "+8613812345678" } }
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
  const app = await makeApp(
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
        packageId: "pilot_30d_standard"
      }
    });
    const orders = await app.inject({
      method: "GET",
      url: "/v0/billing/orders",
      headers: { "x-basevora-platform-token": "platform-token" }
    });

    assert.equal(packages.statusCode, 200);
    assert.equal(packages.json().data[0].id, "pilot_30d_standard");
    assert.equal(checkout.statusCode, 200);
    assert.equal(checkout.json().data.order.amountCents, 980_000);
    assert.equal(checkout.json().data.payment.provider, "alipay");
    assert.match(checkout.json().data.payment.paymentUrl, /alipay.trade.page.pay/);
    assert.equal(orders.statusCode, 200);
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
