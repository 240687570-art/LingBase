import test from "node:test";
import assert from "node:assert/strict";
import type { ApiConfig } from "./config.js";
import { createAuthNotificationProvider } from "./notification-provider.js";

function makeConfig(
  authDeliveryProvider: ApiConfig["authDeliveryProvider"],
  input: Partial<ApiConfig> = {}
): ApiConfig {
  return {
    port: 4300,
    host: "127.0.0.1",
    databaseUrl: "postgres://example",
    apiKeyPepper: "pepper",
    jwtSecret: "secret",
    sessionTtlSeconds: 3600,
    authReturnTestTokens: true,
    authDeliveryProvider,
    authDeliveryWebhookUrl: undefined,
    authDeliveryWebhookSecret: undefined,
    authDeliveryWebhookMaxAttempts: 3,
    authDeliveryWebhookRetryDelayMs: 0,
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

test("dev-log auth notification provider logs password reset delivery", async () => {
  const logs: Array<{ bindings: Record<string, unknown>; message: string }> = [];
  const provider = createAuthNotificationProvider(makeConfig("dev-log"), {
    info(bindings, message) {
      logs.push({ bindings, message });
    }
  });

  await provider.sendPasswordReset({
    projectId: "proj_1",
    email: "user@example.com",
    token: "lb_reset_test",
    expiresAt: "2026-05-14T00:00:00.000Z"
  });

  assert.equal(logs.length, 1);
  assert.equal(logs[0]?.bindings.resetToken, "lb_reset_test");
  assert.match(logs[0]?.message ?? "", /password reset token/i);
});

test("none auth notification provider suppresses token logging", async () => {
  const logs: Array<{ bindings: Record<string, unknown>; message: string }> = [];
  const provider = createAuthNotificationProvider(makeConfig("none"), {
    info(bindings, message) {
      logs.push({ bindings, message });
    }
  });

  await provider.sendEmailVerification({
    projectId: "proj_1",
    email: "user@example.com",
    token: "lb_verify_test",
    expiresAt: "2026-05-14T00:00:00.000Z"
  });

  assert.deepEqual(logs, []);
});

test("webhook auth notification provider posts signed delivery events", async () => {
  const originalFetch = globalThis.fetch;
  const requests: Array<{ url: string; body: string; signature?: string }> = [];
  const provider = createAuthNotificationProvider(
    makeConfig("webhook", {
      authDeliveryWebhookUrl: "https://notify.example.com/auth",
      authDeliveryWebhookSecret: "webhook-secret"
    }),
    {
      info() {}
    }
  );

  globalThis.fetch = async (input, init) => {
    requests.push({
      url: String(input),
      body: String(init?.body),
      signature: new Headers(init?.headers).get("x-lingbase-signature") ?? undefined
    });
    return new Response(null, { status: 204 });
  };

  try {
    await provider.sendEmailVerification({
      projectId: "proj_1",
      email: "user@example.com",
      token: "lb_verify_test",
      expiresAt: "2026-05-14T00:00:00.000Z"
    });
  } finally {
    globalThis.fetch = originalFetch;
  }

  assert.equal(requests.length, 1);
  assert.equal(requests[0]?.url, "https://notify.example.com/auth");
  assert.match(requests[0]?.signature ?? "", /^sha256=[a-f0-9]{64}$/);
  const event = JSON.parse(requests[0]!.body) as Record<string, unknown>;
  assert.match(String(event.eventId), /^[0-9a-f-]{36}$/);
  assert.equal(typeof event.createdAt, "string");
  assert.deepEqual(
    {
      type: event.type,
      projectId: event.projectId,
      email: event.email,
      token: event.token,
      expiresAt: event.expiresAt
    },
    {
    type: "email_verification",
    projectId: "proj_1",
    email: "user@example.com",
    token: "lb_verify_test",
    expiresAt: "2026-05-14T00:00:00.000Z"
    }
  );
});

test("webhook auth notification provider warns when URL is missing", async () => {
  const warnings: Array<{ bindings: Record<string, unknown>; message: string }> = [];
  const provider = createAuthNotificationProvider(makeConfig("webhook"), {
    info() {},
    warn(bindings, message) {
      warnings.push({ bindings, message });
    }
  });

  await provider.sendPasswordReset({
    projectId: "proj_1",
    email: "user@example.com",
    token: "lb_reset_test",
    expiresAt: "2026-05-14T00:00:00.000Z"
  });

  assert.equal(warnings.length, 1);
  assert.equal(warnings[0]?.bindings.type, "password_reset");
  assert.match(warnings[0]?.message ?? "", /webhook URL is not configured/i);
});

test("smtp auth notification provider warns when config is missing", async () => {
  const warnings: Array<{ bindings: Record<string, unknown>; message: string }> = [];
  const provider = createAuthNotificationProvider(makeConfig("smtp"), {
    info() {},
    warn(bindings, message) {
      warnings.push({ bindings, message });
    }
  });

  await provider.sendEmailVerification({
    projectId: "proj_1",
    email: "user@example.com",
    token: "lb_verify_test",
    expiresAt: "2026-05-14T00:00:00.000Z"
  });

  assert.equal(warnings.length, 1);
  assert.match(warnings[0]?.message ?? "", /SMTP delivery is not configured/i);
});

test("webhook auth notification provider warns without throwing on request failure", async () => {
  const originalFetch = globalThis.fetch;
  const warnings: Array<{ bindings: Record<string, unknown>; message: string }> = [];
  const provider = createAuthNotificationProvider(
    makeConfig("webhook", {
      authDeliveryWebhookUrl: "https://notify.example.com/auth"
    }),
    {
      info() {},
      warn(bindings, message) {
        warnings.push({ bindings, message });
      }
    }
  );

  globalThis.fetch = async () => {
    throw new Error("network unavailable");
  };

  try {
    await provider.sendPasswordReset({
      projectId: "proj_1",
      email: "user@example.com",
      token: "lb_reset_test",
      expiresAt: "2026-05-14T00:00:00.000Z"
    });
  } finally {
    globalThis.fetch = originalFetch;
  }

  assert.equal(warnings.length, 1);
  assert.equal(warnings[0]?.bindings.type, "password_reset");
  assert.equal(warnings[0]?.bindings.attempts, 3);
  assert.match(warnings[0]?.message ?? "", /webhook request failed after retries/i);
});

test("webhook auth notification provider retries transient failures", async () => {
  const originalFetch = globalThis.fetch;
  const warnings: Array<{ bindings: Record<string, unknown>; message: string }> = [];
  let attempts = 0;
  const provider = createAuthNotificationProvider(
    makeConfig("webhook", {
      authDeliveryWebhookUrl: "https://notify.example.com/auth",
      authDeliveryWebhookMaxAttempts: 3,
      authDeliveryWebhookRetryDelayMs: 0
    }),
    {
      info() {},
      warn(bindings, message) {
        warnings.push({ bindings, message });
      }
    }
  );

  globalThis.fetch = async () => {
    attempts += 1;
    if (attempts < 3) {
      return new Response(null, { status: 503 });
    }
    return new Response(null, { status: 204 });
  };

  try {
    await provider.sendEmailVerification({
      projectId: "proj_1",
      email: "user@example.com",
      token: "lb_verify_test",
      expiresAt: "2026-05-14T00:00:00.000Z"
    });
  } finally {
    globalThis.fetch = originalFetch;
  }

  assert.equal(attempts, 3);
  assert.deepEqual(warnings, []);
});

test("webhook auth notification provider warns after non-success retries", async () => {
  const originalFetch = globalThis.fetch;
  const warnings: Array<{ bindings: Record<string, unknown>; message: string }> = [];
  let attempts = 0;
  const provider = createAuthNotificationProvider(
    makeConfig("webhook", {
      authDeliveryWebhookUrl: "https://notify.example.com/auth",
      authDeliveryWebhookMaxAttempts: 2,
      authDeliveryWebhookRetryDelayMs: 0
    }),
    {
      info() {},
      warn(bindings, message) {
        warnings.push({ bindings, message });
      }
    }
  );

  globalThis.fetch = async () => {
    attempts += 1;
    return new Response(null, { status: 500 });
  };

  try {
    await provider.sendEmailVerification({
      projectId: "proj_1",
      email: "user@example.com",
      token: "lb_verify_test",
      expiresAt: "2026-05-14T00:00:00.000Z"
    });
  } finally {
    globalThis.fetch = originalFetch;
  }

  assert.equal(attempts, 2);
  assert.equal(warnings.length, 1);
  assert.equal(warnings[0]?.bindings.attempts, 2);
  assert.equal(warnings[0]?.bindings.status, 500);
  assert.match(warnings[0]?.message ?? "", /non-success responses after retries/i);
});
