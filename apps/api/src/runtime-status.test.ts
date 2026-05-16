import test from "node:test";
import assert from "node:assert/strict";
import type { ApiConfig } from "./config.js";
import { buildRuntimeStatus } from "./runtime-status.js";

function makeConfig(input: Partial<ApiConfig> = {}): ApiConfig {
  return {
    port: 4300,
    host: "127.0.0.1",
    databaseUrl: "postgres://example",
    redisUrl: undefined,
    apiKeyPepper: "pepper",
    jwtSecret: "secret",
    sessionTtlSeconds: 3600,
    authReturnTestTokens: true,
    authDeliveryProvider: "dev-log",
    authDeliveryWebhookUrl: undefined,
    authDeliveryWebhookSecret: undefined,
    authDeliveryWebhookMaxAttempts: 3,
    authDeliveryWebhookRetryDelayMs: 250,
    authEmailRateLimitMax: 8,
    authEmailRateLimitWindowMs: 60_000,
    authRefreshRateLimitMax: 30,
    authRefreshRateLimitWindowMs: 60_000,
    s3Endpoint: "http://localhost:9000",
    s3Region: "local",
    s3AccessKey: "access",
    s3SecretKey: "secret",
    s3Bucket: "lingbase",
    s3ForcePathStyle: true,
    ...input
  };
}

test("runtime status reports local auth safety warnings", () => {
  const status = buildRuntimeStatus(makeConfig());

  assert.equal(status.auth.returnTestTokens, true);
  assert.equal(status.auth.deliveryProvider, "dev-log");
  assert.equal(status.auth.deliveryWebhookConfigured, false);
  assert.equal(status.auth.deliveryWebhookMaxAttempts, 3);
  assert.equal(status.auth.deliveryWebhookRetryDelayMs, 250);
  assert.equal(status.rateLimit.provider, "memory");
  assert.equal(status.rateLimit.authEmailMax, 8);
  assert.equal(status.rateLimit.authRefreshMax, 30);
  assert.equal(status.warnings.length, 3);
});

test("runtime status removes token warnings when auth delivery is locked down", () => {
  const status = buildRuntimeStatus(
    makeConfig({
      authReturnTestTokens: false,
      authDeliveryProvider: "none"
    })
  );

  assert.deepEqual(status.warnings, [
    "Auth rate limiting is in-memory and should use REDIS_URL before multi-node deployment."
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
    "Auth rate limiting is in-memory and should use REDIS_URL before multi-node deployment."
  ]);
});

test("runtime status reports Redis rate limiting when configured", () => {
  const status = buildRuntimeStatus(
    makeConfig({
      authReturnTestTokens: false,
      authDeliveryProvider: "none",
      redisUrl: "redis://localhost:6379"
    })
  );

  assert.equal(status.rateLimit.provider, "redis");
  assert.deepEqual(status.warnings, []);
});
