import test from "node:test";
import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import type { ApiConfig } from "./config.js";
import { TencentCloudSmsProvider, WebhookSmsProvider, normalizeSmsPhoneNumber } from "./sms-provider.js";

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

test("normalizes China mobile numbers to E.164", () => {
  assert.equal(normalizeSmsPhoneNumber("13812345678"), "+8613812345678");
  assert.equal(normalizeSmsPhoneNumber("8613812345678"), "+8613812345678");
  assert.equal(normalizeSmsPhoneNumber("008613812345678"), "+8613812345678");
  assert.equal(normalizeSmsPhoneNumber("+8613812345678"), "+8613812345678");
});

test("rejects invalid SMS phone numbers", () => {
  assert.throws(() => normalizeSmsPhoneNumber("not-a-phone"), /E\.164/);
  assert.throws(() => normalizeSmsPhoneNumber("12345"), /E\.164/);
});

test("Tencent Cloud SMS provider builds SendSms request", async () => {
  let sentRequest: unknown;
  const provider = new TencentCloudSmsProvider(
    makeConfig({
      smsProvider: "tencent-cloud",
      tencentCloudSecretId: "secret-id",
      tencentCloudSecretKey: "secret-key",
      tencentSmsSdkAppId: "1400006666",
      tencentSmsSignName: "Basevora",
      tencentSmsTemplateId: "123456"
    }),
    {},
    () => ({
      SendSms: async (request) => {
        sentRequest = request;
        return {
          RequestId: "request-test",
          SendStatusSet: [
            {
              PhoneNumber: "+8613812345678",
              Code: "Ok",
              Message: "send success",
              SerialNo: "serial-test",
              Fee: 1
            }
          ]
        };
      }
    })
  );

  const result = await provider.sendTemplate({
    phoneNumber: "13812345678",
    templateParams: ["123456", "5"],
    sessionContext: "smoke-test"
  });

  assert.equal(provider.isConfigured(), true);
  assert.deepEqual(sentRequest, {
    PhoneNumberSet: ["+8613812345678"],
    SmsSdkAppId: "1400006666",
    SignName: "Basevora",
    TemplateId: "123456",
    TemplateParamSet: ["123456", "5"],
    SessionContext: "smoke-test"
  });
  assert.equal(result.ok, true);
  assert.equal(result.requestId, "request-test");
  assert.equal(result.statuses[0]?.code, "Ok");
});

test("Tencent Cloud SMS provider returns non-success delivery statuses", async () => {
  const warnings: Array<Record<string, unknown>> = [];
  const provider = new TencentCloudSmsProvider(
    makeConfig({
      smsProvider: "tencent-cloud",
      tencentCloudSecretId: "secret-id",
      tencentCloudSecretKey: "secret-key",
      tencentSmsSdkAppId: "1400006666",
      tencentSmsSignName: "Basevora",
      tencentSmsTemplateId: "123456"
    }),
    {
      warn: (bindings) => warnings.push(bindings)
    },
    () => ({
      SendSms: async () => ({
        RequestId: "request-test",
        SendStatusSet: [
          {
            PhoneNumber: "+8613812345678",
            Code: "FailedOperation.TemplateIncorrect",
            Message: "template mismatch"
          }
        ]
      })
    })
  );

  const result = await provider.sendTemplate({ phoneNumber: "+8613812345678" });

  assert.equal(result.ok, false);
  assert.equal(result.statuses[0]?.code, "FailedOperation.TemplateIncorrect");
  assert.equal(warnings.length, 1);
});

test("Webhook SMS provider posts signed template payload", async () => {
  const originalFetch = globalThis.fetch;
  let receivedUrl: string | undefined;
  let receivedBody = "";
  let receivedSignature: string | undefined;
  globalThis.fetch = (async (input, init) => {
    receivedUrl = String(input);
    receivedBody = String(init?.body);
    receivedSignature = (init?.headers as Record<string, string>)["x-lingbase-signature"];
    return new Response(undefined, { status: 204 });
  }) as typeof fetch;

  try {
    const provider = new WebhookSmsProvider(
      makeConfig({
        smsProvider: "webhook",
        smsWebhookUrl: "https://sms.example.com/events",
        smsWebhookSecret: "sms-secret",
        smsWebhookRetryDelayMs: 0
      }),
      {}
    );

    const result = await provider.sendTemplate({
      phoneNumber: "13812345678",
      templateParams: ["123456"],
      sessionContext: "auth-phone:project-test"
    });

    assert.equal(provider.isConfigured(), true);
    assert.equal(result.ok, true);
    assert.equal(result.statuses[0]?.code, "Ok");
    assert.equal(receivedUrl, "https://sms.example.com/events");
    assert.equal(
      receivedSignature,
      `sha256=${createHmac("sha256", "sms-secret").update(receivedBody).digest("hex")}`
    );

    const event = JSON.parse(receivedBody);
    assert.equal(event.type, "sms_template");
    assert.equal(event.phoneNumber, "+8613812345678");
    assert.deepEqual(event.templateParams, ["123456"]);
    assert.equal(event.sessionContext, "auth-phone:project-test");
    assert.equal(Boolean(event.eventId), true);
  } finally {
    globalThis.fetch = originalFetch;
  }
});
