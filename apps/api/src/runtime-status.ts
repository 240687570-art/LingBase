import type { RuntimeStatusResponse } from "@lingbase/shared";
import type { ApiConfig } from "./config.js";

export function buildRuntimeStatus(config: ApiConfig): RuntimeStatusResponse {
  const warnings: string[] = [];

  if (config.authReturnTestTokens) {
    warnings.push("Auth request endpoints can return password reset and email verification test tokens.");
  }

  if (config.authDeliveryProvider === "dev-log") {
    warnings.push("Auth delivery provider is dev-log, so recovery and verification tokens are written to API logs.");
  }

  if (config.authDeliveryProvider === "webhook" && !config.authDeliveryWebhookUrl) {
    warnings.push("Auth delivery provider is webhook, but AUTH_DELIVERY_WEBHOOK_URL is not configured.");
  }

  if (!config.redisUrl) {
    warnings.push("Auth rate limiting is in-memory and should use REDIS_URL before multi-node deployment.");
  }

  return {
    ok: true,
    service: "lingbase-api",
    version: "0.1.0",
    auth: {
      returnTestTokens: config.authReturnTestTokens,
      deliveryProvider: config.authDeliveryProvider,
      deliveryWebhookConfigured: Boolean(config.authDeliveryWebhookUrl),
      deliveryWebhookMaxAttempts: config.authDeliveryWebhookMaxAttempts,
      deliveryWebhookRetryDelayMs: config.authDeliveryWebhookRetryDelayMs
    },
    rateLimit: {
      provider: config.redisUrl ? "redis" : "memory",
      authEmailMax: config.authEmailRateLimitMax,
      authEmailWindowMs: config.authEmailRateLimitWindowMs,
      authRefreshMax: config.authRefreshRateLimitMax,
      authRefreshWindowMs: config.authRefreshRateLimitWindowMs
    },
    warnings
  };
}
