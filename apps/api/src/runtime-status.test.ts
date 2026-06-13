import test from "node:test";
import assert from "node:assert/strict";
import type { ApiConfig } from "./config.js";
import { buildRuntimeStatus } from "./runtime-status.js";

function makeConfig(input: Partial<ApiConfig> = {}): ApiConfig {
  return {
    port: 4300,
    environment: "local",
    host: "127.0.0.1",
    databaseUrl: "postgres://example",
    redisUrl: undefined,
    controlPlaneToken: undefined,
    publicSignupEnabled: false,
    apiKeyPepper: "pepper",
    jwtSecret: "secret",
    sessionTtlSeconds: 3600,
    authReturnTestTokens: true,
    authDeliveryProvider: "dev-log",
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
    forgeRunnerEnabled: true,
    forgeRunnerRepositoryRoot: process.cwd(),
    forgeRunnerWorkspaceRoot: undefined,
    forgeRunnerMaxCommandTimeoutSeconds: 180,
    ...input
  };
}

test("runtime status reports local auth safety warnings", () => {
  const status = buildRuntimeStatus(makeConfig());

  assert.equal(status.auth.returnTestTokens, true);
  assert.equal(status.platform.publicSignupEnabled, false);
  assert.equal(status.auth.deliveryProvider, "dev-log");
  assert.equal(status.auth.deliveryWebhookConfigured, false);
  assert.equal(status.auth.deliveryWebhookMaxAttempts, 3);
  assert.equal(status.auth.deliveryWebhookRetryDelayMs, 250);
  assert.equal(status.auth.smtpConfigured, false);
  assert.equal(status.sms.provider, "none");
  assert.equal(status.sms.configured, false);
  assert.equal(status.aiRelay.provider, "none");
  assert.equal(status.aiRelay.configured, false);
  assert.equal(status.aiRelay.requiredForHosted, false);
  assert.equal(status.aiRelay.rateLimitMax, 20);
  assert.equal(status.aiRelay.rateLimitWindowMs, 60_000);
  assert.equal(status.aiRelay.freeProjectLimit, 2);
  assert.equal(status.rateLimit.provider, "memory");
  assert.equal(status.controlPlane.tokenConfigured, false);
  assert.equal(status.forgeRunner.enabled, true);
  assert.equal(status.forgeRunner.maxCommandTimeoutSeconds, 180);
  assert.deepEqual(status.forgeRunner.writebackPolicy.allowedPathPrefixes, [
    "apps/",
    "packages/",
    "src/",
    "docs/",
    "scripts/"
  ]);
  assert.deepEqual(status.forgeRunner.writebackPolicy.requiredCommands, ["npm run typecheck", "npm run build"]);
  assert.equal(status.forgeRunner.capabilityBenchmark.target, "codex-class-ai-coding-loop");
  assert.equal(status.forgeRunner.capabilityBenchmark.publicLabel, "Forge AI 编码闭环");
  assert.equal(status.forgeRunner.capabilityBenchmark.level, "sandboxed");
  assert.equal(status.forgeRunner.capabilityBenchmark.score, 79);
  assert.equal(
    status.forgeRunner.capabilityBenchmark.items.find((item) => item.id === "model-patch-generation")?.status,
    "blocked"
  );
  assert.equal(
    status.forgeRunner.capabilityBenchmark.items.find((item) => item.id === "verified-writeback")?.status,
    "partial"
  );
  assert.equal(status.rateLimit.authEmailMax, 8);
  assert.equal(status.rateLimit.authRefreshMax, 30);
  assert.equal(status.warnings.length, 4);
});

test("runtime status removes token warnings when auth delivery is locked down", () => {
  const status = buildRuntimeStatus(
    makeConfig({
      authReturnTestTokens: false,
      authDeliveryProvider: "none"
    })
  );

  assert.deepEqual(status.warnings, [
    "Auth rate limiting is in-memory and should use REDIS_URL before multi-node deployment.",
    "Control plane token is not configured; project and API key management routes are open in local mode."
  ]);
});

test("runtime status warns when webhook delivery has no URL", () => {
  const status = buildRuntimeStatus(
    makeConfig({
      authReturnTestTokens: false,
      authDeliveryProvider: "webhook"
    })
  );

  assert.equal(status.auth.deliveryProvider, "webhook");
  assert.equal(status.auth.deliveryWebhookConfigured, false);
  assert.deepEqual(status.warnings, [
    "Auth delivery provider is webhook, but AUTH_DELIVERY_WEBHOOK_URL is not configured.",
    "Auth rate limiting is in-memory and should use REDIS_URL before multi-node deployment.",
    "Control plane token is not configured; project and API key management routes are open in local mode."
  ]);
});

test("runtime status reports SMTP delivery posture", () => {
  const status = buildRuntimeStatus(
    makeConfig({
      authReturnTestTokens: false,
      authDeliveryProvider: "smtp",
      authSmtpHost: "smtpdm.aliyun.com",
      authSmtpUser: "noreply@example.com",
      authSmtpPassword: "smtp-secret",
      authEmailFrom: "Basevora <noreply@example.com>"
    })
  );

  assert.equal(status.auth.deliveryProvider, "smtp");
  assert.equal(status.auth.smtpConfigured, true);
  assert.deepEqual(status.warnings, [
    "Auth rate limiting is in-memory and should use REDIS_URL before multi-node deployment.",
    "Control plane token is not configured; project and API key management routes are open in local mode."
  ]);
});

test("runtime status warns when SMTP host is missing", () => {
  const status = buildRuntimeStatus(
    makeConfig({
      authReturnTestTokens: false,
      authDeliveryProvider: "smtp"
    })
  );

  assert.equal(status.auth.smtpConfigured, false);
  assert.equal(
    status.warnings.includes("Auth delivery provider is smtp, but AUTH_SMTP_HOST is not configured."),
    true
  );
});

test("runtime status reports Tencent Cloud SMS posture", () => {
  const status = buildRuntimeStatus(
    makeConfig({
      authReturnTestTokens: false,
      authDeliveryProvider: "none",
      smsProvider: "tencent-cloud",
      tencentCloudSecretId: "secret-id",
      tencentCloudSecretKey: "secret-key",
      tencentSmsSdkAppId: "1400006666",
      tencentSmsSignName: "Basevora",
      tencentSmsTemplateId: "123456"
    })
  );

  assert.equal(status.sms.provider, "tencent-cloud");
  assert.equal(status.sms.configured, true);
  assert.equal(status.sms.sdkAppIdConfigured, true);
  assert.equal(status.sms.signNameConfigured, true);
  assert.equal(status.sms.templateIdConfigured, true);
  assert.deepEqual(status.warnings, [
    "Auth rate limiting is in-memory and should use REDIS_URL before multi-node deployment.",
    "Control plane token is not configured; project and API key management routes are open in local mode."
  ]);
});

test("runtime status reports SMS webhook posture", () => {
  const status = buildRuntimeStatus(
    makeConfig({
      authReturnTestTokens: false,
      authDeliveryProvider: "none",
      smsProvider: "webhook",
      smsWebhookUrl: "https://sms.example.com/events",
      smsWebhookSecret: "sms-secret",
      smsWebhookMaxAttempts: 4,
      smsWebhookRetryDelayMs: 100
    })
  );

  assert.equal(status.sms.provider, "webhook");
  assert.equal(status.sms.configured, true);
  assert.equal(status.sms.webhookConfigured, true);
  assert.equal(status.sms.webhookMaxAttempts, 4);
  assert.equal(status.sms.webhookRetryDelayMs, 100);
  assert.deepEqual(status.warnings, [
    "Auth rate limiting is in-memory and should use REDIS_URL before multi-node deployment.",
    "Control plane token is not configured; project and API key management routes are open in local mode."
  ]);
});

test("runtime status reports hosted TokenAI relay posture", () => {
  const status = buildRuntimeStatus(
    makeConfig({
      authReturnTestTokens: false,
      authDeliveryProvider: "none",
      aiRelayProvider: "tokenai",
      aiRelayBaseUrl: "https://api.example.com/v1",
      aiRelayApiKey: "relay-secret",
      aiRelayModel: "gpt-4.1-mini",
      aiRelayRequiredForHosted: true,
      aiRelayRateLimitMax: 12,
      aiRelayRateLimitWindowMs: 30_000,
      aiRelayFreeMonthlyTokenLimit: 50_000,
      alipayAppId: "2018000000000000",
      alipayPrivateKey: "private",
      alipayPublicKey: "public",
      alipayNotifyUrl: "https://example.com/alipay",
      alipayReturnUrl: "https://example.com/return",
      freeProjectLimit: 2
    })
  );

  assert.equal(status.aiRelay.provider, "tokenai");
  assert.equal(status.aiRelay.configured, true);
  assert.equal(status.aiRelay.requiredForHosted, true);
  assert.equal(status.aiRelay.rateLimitMax, 12);
  assert.equal(status.aiRelay.rateLimitWindowMs, 30_000);
  assert.equal(status.aiRelay.freeMonthlyTokenLimit, 50_000);
  assert.equal(status.aiRelay.freeProjectLimit, 2);
  assert.equal(status.platform.publicSignupEnabled, false);
  assert.equal(status.billing.alipayConfigured, true);
  assert.equal(status.billing.wechatPayApiBaseUrlOverridden, false);
  assert.equal(status.billing.wechatPayCallbackConfigured, false);
  assert.equal(
    status.forgeRunner.capabilityBenchmark.items.find((item) => item.id === "model-patch-generation")?.status,
    "partial"
  );
});

test("runtime status does not mark WeChat Pay ready when the private key path is unreadable", () => {
  const status = buildRuntimeStatus(
    makeConfig({
      authReturnTestTokens: false,
      authDeliveryProvider: "none",
      wechatPayMchId: "mch",
      wechatPayAppId: "app",
      wechatPayApiV3Key: "api-v3-key",
      wechatPayMerchantSerialNo: "serial",
      wechatPayNotifyUrl: "https://example.com/wechat",
      wechatPayPrivateKeyPath: "__missing_wechat_private_key__.pem"
    })
  );

  assert.equal(status.billing.wechatPayConfigured, false);
  assert.equal(status.billing.wechatPayApiBaseUrlOverridden, false);
  assert.equal(status.billing.wechatPayCallbackConfigured, false);
  assert.equal(
    status.warnings.includes("WeChat Pay private key path is configured, but the file is not readable."),
    true
  );
});

test("runtime status reports when WeChat Pay API base URL is overridden", () => {
  const status = buildRuntimeStatus(
    makeConfig({
      authReturnTestTokens: false,
      authDeliveryProvider: "none",
      wechatPayApiBaseUrl: "http://host.docker.internal:4305"
    })
  );

  assert.equal(status.billing.wechatPayApiBaseUrlOverridden, true);
});

test("runtime status reports WeChat Pay callback readiness", () => {
  const status = buildRuntimeStatus(
    makeConfig({
      authReturnTestTokens: false,
      authDeliveryProvider: "none",
      wechatPayApiV3Key: "12345678901234567890123456789012",
      wechatPayPlatformPublicKey: "public-key"
    })
  );

  assert.equal(status.billing.wechatPayCallbackConfigured, true);
});

test("runtime status marks Forge benchmark as preflight when isolated runner is disabled", () => {
  const status = buildRuntimeStatus(
    makeConfig({
      authReturnTestTokens: false,
      authDeliveryProvider: "none",
      aiRelayProvider: "tokenai",
      aiRelayBaseUrl: "https://api.example.com/v1",
      aiRelayApiKey: "relay-secret",
      forgeRunnerEnabled: false
    })
  );

  assert.equal(status.forgeRunner.capabilityBenchmark.level, "preflight");
  assert.equal(
    status.forgeRunner.capabilityBenchmark.items.find((item) => item.id === "isolated-runner")?.status,
    "blocked"
  );
  assert.equal(status.forgeRunner.capabilityBenchmark.nextMilestone, "启用隔离执行器，进入可运行 patch 阶段。");
  assert.equal(
    status.warnings.includes("Forge isolated runner is disabled; patch execution is limited to preflight sandbox reports."),
    true
  );
});

test("runtime status warns when Tencent Cloud SMS config is incomplete", () => {
  const status = buildRuntimeStatus(
    makeConfig({
      authReturnTestTokens: false,
      authDeliveryProvider: "none",
      smsProvider: "tencent-cloud"
    })
  );

  assert.equal(status.sms.configured, false);
  assert.equal(
    status.warnings.includes(
      "SMS provider is tencent-cloud, but Tencent Cloud SMS credentials or template settings are incomplete."
    ),
    true
  );
});

test("runtime status warns when SMS webhook has no URL", () => {
  const status = buildRuntimeStatus(
    makeConfig({
      authReturnTestTokens: false,
      authDeliveryProvider: "none",
      smsProvider: "webhook"
    })
  );

  assert.equal(status.sms.configured, false);
  assert.equal(status.sms.webhookConfigured, false);
  assert.equal(
    status.warnings.includes("SMS provider is webhook, but SMS_WEBHOOK_URL is not configured."),
    true
  );
});

test("runtime status reports Redis rate limiting and control plane token when configured", () => {
  const status = buildRuntimeStatus(
    makeConfig({
      authReturnTestTokens: false,
      authDeliveryProvider: "none",
      redisUrl: "redis://localhost:6379",
      controlPlaneToken: "control-plane-secret"
    })
  );

  assert.equal(status.rateLimit.provider, "redis");
  assert.equal(status.controlPlane.tokenConfigured, true);
  assert.deepEqual(status.warnings, []);
});
