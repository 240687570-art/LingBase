import test from "node:test";
import assert from "node:assert/strict";
import type { ApiConfig } from "./config.js";
import { isAiRelayConfigured, relayChatCompletion } from "./ai-relay.js";

function makeConfig(input: Partial<ApiConfig> = {}): ApiConfig {
  return {
    environment: "local",
    port: 4300,
    host: "127.0.0.1",
    databaseUrl: "postgres://example",
    redisUrl: undefined,
    controlPlaneToken: undefined,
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
    forgeRunnerEnabled: true,
    forgeRunnerRepositoryRoot: process.cwd(),
    forgeRunnerWorkspaceRoot: undefined,
    forgeRunnerMaxCommandTimeoutSeconds: 180,
    ...input
  };
}

test("AI relay reports configured only with provider, base URL, and API key", () => {
  assert.equal(isAiRelayConfigured(makeConfig()), false);
  assert.equal(
    isAiRelayConfigured(
      makeConfig({
        aiRelayProvider: "tokenai",
        aiRelayBaseUrl: "https://api.example.com/v1",
        aiRelayApiKey: "secret"
      })
    ),
    true
  );
});

test("AI relay posts chat completions to OpenAI-compatible upstream", async () => {
  const requests: Array<{ url: string; headers: Headers; body?: BodyInit | null }> = [];
  const fetchImpl: typeof fetch = async (input, init) => {
    requests.push({
      url: String(input),
      headers: new Headers(init?.headers),
      body: init?.body
    });

    return new Response(JSON.stringify({ id: "chatcmpl_test" }), {
      status: 200,
      headers: { "content-type": "application/json" }
    });
  };

  const response = await relayChatCompletion(
    makeConfig({
      aiRelayProvider: "tokenai",
      aiRelayBaseUrl: "https://api.example.com/v1/",
      aiRelayApiKey: "relay-secret"
    }),
    { messages: [{ role: "user", content: "hello" }] },
    fetchImpl
  );

  assert.equal(requests[0]?.url, "https://api.example.com/v1/chat/completions");
  assert.equal(requests[0]?.headers.get("x-api-key"), "relay-secret");
  assert.equal(response.ok, true);
  assert.equal(response.status, 200);
  assert.deepEqual(JSON.parse(response.body), { id: "chatcmpl_test" });
});

test("AI relay uses TokenAI api-proxy endpoint directly", async () => {
  const requests: string[] = [];
  const fetchImpl: typeof fetch = async (input) => {
    requests.push(String(input));

    return new Response(JSON.stringify({ id: "chatcmpl_test" }), {
      status: 200,
      headers: { "content-type": "application/json" }
    });
  };

  await relayChatCompletion(
    makeConfig({
      aiRelayProvider: "tokenai",
      aiRelayBaseUrl: "https://tokenaicloud.com/functions/v1/api-proxy",
      aiRelayApiKey: "relay-secret"
    }),
    { messages: [{ role: "user", content: "hello" }] },
    fetchImpl
  );

  assert.equal(requests[0], "https://tokenaicloud.com/functions/v1/api-proxy");
});
