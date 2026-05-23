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

  if (config.authDeliveryProvider === "smtp" && !config.authSmtpHost) {
    warnings.push("Auth delivery provider is smtp, but AUTH_SMTP_HOST is not configured.");
  }

  if (config.smsProvider === "tencent-cloud" && !isTencentSmsConfigured(config)) {
    warnings.push("SMS provider is tencent-cloud, but Tencent Cloud SMS credentials or template settings are incomplete.");
  }

  if (!config.redisUrl) {
    warnings.push("Auth rate limiting is in-memory and should use REDIS_URL before multi-node deployment.");
  }

  if (!config.controlPlaneToken) {
    warnings.push("Control plane token is not configured; project and API key management routes are open in local mode.");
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
      deliveryWebhookRetryDelayMs: config.authDeliveryWebhookRetryDelayMs,
      smtpConfigured: Boolean(
        config.authSmtpHost &&
          config.authSmtpUser &&
          config.authSmtpPassword &&
          config.authEmailFrom
      )
    },
    sms: {
      provider: config.smsProvider,
      configured: config.smsProvider === "tencent-cloud" && isTencentSmsConfigured(config),
      sdkAppIdConfigured: Boolean(config.tencentSmsSdkAppId),
      signNameConfigured: Boolean(config.tencentSmsSignName),
      templateIdConfigured: Boolean(config.tencentSmsTemplateId)
    },
    aiRelay: {
      provider: config.aiRelayProvider,
      configured: config.aiRelayProvider !== "none" && Boolean(config.aiRelayBaseUrl && config.aiRelayApiKey),
      requiredForHosted: config.aiRelayRequiredForHosted,
      rateLimitMax: config.aiRelayRateLimitMax,
      rateLimitWindowMs: config.aiRelayRateLimitWindowMs,
      freeMonthlyTokenLimit: config.aiRelayFreeMonthlyTokenLimit,
      freeProjectLimit: config.freeProjectLimit
    },
    billing: {
      wechatPayConfigured: isWechatPayConfigured(config),
      alipayConfigured: isAlipayConfigured(config)
    },
    rateLimit: {
      provider: config.redisUrl ? "redis" : "memory",
      authEmailMax: config.authEmailRateLimitMax,
      authEmailWindowMs: config.authEmailRateLimitWindowMs,
      authRefreshMax: config.authRefreshRateLimitMax,
      authRefreshWindowMs: config.authRefreshRateLimitWindowMs
    },
    controlPlane: {
      tokenConfigured: Boolean(config.controlPlaneToken)
    },
    warnings
  };
}

function isWechatPayConfigured(config: ApiConfig): boolean {
  return Boolean(
    config.wechatPayMchId &&
      config.wechatPayAppId &&
      config.wechatPayMerchantSerialNo &&
      config.wechatPayNotifyUrl &&
      (config.wechatPayPrivateKey || config.wechatPayPrivateKeyPath)
  );
}

function isAlipayConfigured(config: ApiConfig): boolean {
  return Boolean(
    config.alipayAppId &&
      config.alipayPrivateKey &&
      config.alipayPublicKey &&
      config.alipayNotifyUrl &&
      config.alipayReturnUrl
  );
}

function isTencentSmsConfigured(config: ApiConfig): boolean {
  return Boolean(
    config.tencentCloudSecretId &&
      config.tencentCloudSecretKey &&
      config.tencentSmsSdkAppId &&
      config.tencentSmsSignName &&
      config.tencentSmsTemplateId
  );
}
