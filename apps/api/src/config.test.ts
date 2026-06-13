import test from "node:test";
import assert from "node:assert/strict";
import type { ApiConfig } from "./config.js";
import { validateProductionConfig } from "./config.js";

function makeConfig(input: Partial<ApiConfig> = {}): ApiConfig {
  return {
    environment: "local",
    port: 4300,
    host: "127.0.0.1",
    databaseUrl: "postgres://example",
    redisUrl: undefined,
    controlPlaneToken: undefined,
    publicSignupEnabled: false,
    apiKeyPepper: "dev_change_me",
    jwtSecret: "dev_change_me",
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

test("production config validation is open for local development defaults", () => {
  assert.deepEqual(validateProductionConfig(makeConfig()), []);
});

test("production config validation rejects unsafe defaults", () => {
  const errors = validateProductionConfig(makeConfig({ environment: "production" }));

  assert.equal(errors.some((error) => error.includes("LINGBASE_CONTROL_PLANE_TOKEN")), true);
  assert.equal(errors.some((error) => error.includes("API_KEY_PEPPER")), true);
  assert.equal(errors.some((error) => error.includes("JWT_SECRET")), true);
  assert.equal(errors.some((error) => error.includes("AUTH_RETURN_TEST_TOKENS")), true);
  assert.equal(errors.some((error) => error.includes("AUTH_DELIVERY_PROVIDER")), true);
});

test("production config validation rejects empty Forge writeback policies", () => {
  const errors = validateProductionConfig(
    makeConfig({
      environment: "production",
      controlPlaneToken: "control-secret",
      apiKeyPepper: "pepper-secret",
      jwtSecret: "jwt-secret",
      authReturnTestTokens: false,
      authDeliveryProvider: "none",
      forgeWritebackAllowedPathPrefixes: [],
      forgeWritebackRequiredCommands: []
    })
  );

  assert.equal(errors.some((error) => error.includes("FORGE_WRITEBACK_ALLOWED_PATH_PREFIXES")), true);
  assert.equal(errors.some((error) => error.includes("FORGE_WRITEBACK_REQUIRED_COMMANDS")), true);
});

test("production config validation accepts locked down webhook config", () => {
  const errors = validateProductionConfig(
    makeConfig({
      environment: "production",
      controlPlaneToken: "control-secret",
      apiKeyPepper: "pepper-secret",
      jwtSecret: "jwt-secret",
      authReturnTestTokens: false,
      authDeliveryProvider: "webhook",
      authDeliveryWebhookUrl: "https://notify.example.com/lingbase",
      authDeliveryWebhookSecret: "webhook-secret"
    })
  );

  assert.deepEqual(errors, []);
});

test("production config validation rejects incomplete SMTP delivery config", () => {
  const errors = validateProductionConfig(
    makeConfig({
      environment: "production",
      controlPlaneToken: "control-secret",
      apiKeyPepper: "pepper-secret",
      jwtSecret: "jwt-secret",
      authReturnTestTokens: false,
      authDeliveryProvider: "smtp"
    })
  );

  assert.equal(errors.some((error) => error.includes("AUTH_SMTP_HOST")), true);
  assert.equal(errors.some((error) => error.includes("AUTH_SMTP_USER")), true);
  assert.equal(errors.some((error) => error.includes("AUTH_SMTP_PASSWORD")), true);
  assert.equal(errors.some((error) => error.includes("AUTH_EMAIL_FROM")), true);
});

test("production config validation accepts SMTP delivery config", () => {
  const errors = validateProductionConfig(
    makeConfig({
      environment: "production",
      controlPlaneToken: "control-secret",
      apiKeyPepper: "pepper-secret",
      jwtSecret: "jwt-secret",
      authReturnTestTokens: false,
      authDeliveryProvider: "smtp",
      authSmtpHost: "smtpdm.aliyun.com",
      authSmtpUser: "noreply@example.com",
      authSmtpPassword: "smtp-secret",
      authEmailFrom: "Basevora <noreply@example.com>"
    })
  );

  assert.deepEqual(errors, []);
});

test("production config validation rejects incomplete Tencent Cloud SMS config", () => {
  const errors = validateProductionConfig(
    makeConfig({
      environment: "production",
      controlPlaneToken: "control-secret",
      apiKeyPepper: "pepper-secret",
      jwtSecret: "jwt-secret",
      authReturnTestTokens: false,
      authDeliveryProvider: "none",
      smsProvider: "tencent-cloud"
    })
  );

  assert.equal(errors.some((error) => error.includes("TENCENT_CLOUD_SECRET_ID")), true);
  assert.equal(errors.some((error) => error.includes("TENCENT_CLOUD_SECRET_KEY")), true);
  assert.equal(errors.some((error) => error.includes("TENCENT_SMS_SDK_APP_ID")), true);
  assert.equal(errors.some((error) => error.includes("TENCENT_SMS_SIGN_NAME")), true);
  assert.equal(errors.some((error) => error.includes("TENCENT_SMS_TEMPLATE_ID")), true);
});

test("production config validation accepts Tencent Cloud SMS config", () => {
  const errors = validateProductionConfig(
    makeConfig({
      environment: "production",
      controlPlaneToken: "control-secret",
      apiKeyPepper: "pepper-secret",
      jwtSecret: "jwt-secret",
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

  assert.deepEqual(errors, []);
});

test("production config validation rejects incomplete SMS webhook config", () => {
  const errors = validateProductionConfig(
    makeConfig({
      environment: "production",
      controlPlaneToken: "control-secret",
      apiKeyPepper: "pepper-secret",
      jwtSecret: "jwt-secret",
      authReturnTestTokens: false,
      authDeliveryProvider: "none",
      smsProvider: "webhook"
    })
  );

  assert.equal(errors.some((error) => error.includes("SMS_WEBHOOK_URL")), true);
  assert.equal(errors.some((error) => error.includes("SMS_WEBHOOK_SECRET")), true);
});

test("production config validation accepts SMS webhook config", () => {
  const errors = validateProductionConfig(
    makeConfig({
      environment: "production",
      controlPlaneToken: "control-secret",
      apiKeyPepper: "pepper-secret",
      jwtSecret: "jwt-secret",
      authReturnTestTokens: false,
      authDeliveryProvider: "none",
      smsProvider: "webhook",
      smsWebhookUrl: "https://sms.example.com/events",
      smsWebhookSecret: "sms-secret"
    })
  );

  assert.deepEqual(errors, []);
});

test("production config validation rejects required hosted AI relay without credentials", () => {
  const errors = validateProductionConfig(
    makeConfig({
      environment: "production",
      controlPlaneToken: "control-secret",
      apiKeyPepper: "pepper-secret",
      jwtSecret: "jwt-secret",
      authReturnTestTokens: false,
      authDeliveryProvider: "none",
      aiRelayRequiredForHosted: true
    })
  );

  assert.equal(errors.some((error) => error.includes("AI_RELAY_PROVIDER")), true);
  assert.equal(errors.some((error) => error.includes("AI_RELAY_BASE_URL")), true);
  assert.equal(errors.some((error) => error.includes("AI_RELAY_API_KEY")), true);
});

test("production config validation accepts required hosted TokenAI relay config", () => {
  const errors = validateProductionConfig(
    makeConfig({
      environment: "production",
      controlPlaneToken: "control-secret",
      apiKeyPepper: "pepper-secret",
      jwtSecret: "jwt-secret",
      authReturnTestTokens: false,
      authDeliveryProvider: "none",
      aiRelayProvider: "tokenai",
      aiRelayBaseUrl: "https://api.example.com/v1",
      aiRelayApiKey: "relay-secret",
      aiRelayRequiredForHosted: true
    })
  );

  assert.deepEqual(errors, []);
});

test("production config validation rejects incompatible OSS storage settings", () => {
  const errors = validateProductionConfig(
    makeConfig({
      environment: "production",
      controlPlaneToken: "control-secret",
      apiKeyPepper: "pepper-secret",
      jwtSecret: "jwt-secret",
      authReturnTestTokens: false,
      authDeliveryProvider: "none",
      storageProvider: "oss",
      s3Endpoint: "https://s3.oss-cn-beijing-internal.aliyuncs.com",
      s3Region: "local",
      s3ForcePathStyle: true
    })
  );

  assert.equal(errors.some((error) => error.includes("S3_FORCE_PATH_STYLE")), true);
  assert.equal(errors.some((error) => error.includes("S3_REGION")), true);
  assert.equal(errors.some((error) => error.includes("S3_SIGNED_URL_ENDPOINT")), true);
});

test("production config validation accepts OSS virtual-hosted settings", () => {
  const errors = validateProductionConfig(
    makeConfig({
      environment: "production",
      controlPlaneToken: "control-secret",
      apiKeyPepper: "pepper-secret",
      jwtSecret: "jwt-secret",
      authReturnTestTokens: false,
      authDeliveryProvider: "none",
      storageProvider: "oss",
      s3Endpoint: "https://s3.oss-cn-beijing-internal.aliyuncs.com",
      s3SignedUrlEndpoint: "https://s3.oss-cn-beijing.aliyuncs.com",
      s3Region: "cn-beijing",
      s3ForcePathStyle: false,
      s3EnsureBucket: false,
      s3SignedUrlForcePathStyle: false
    })
  );

  assert.deepEqual(errors, []);
});
