import type { RuntimeStatusResponse } from "@lingbase/shared";
import {
  defaultForgeWritebackAllowedPathPrefixes,
  defaultForgeWritebackRequiredCommands,
  type ApiConfig
} from "./config.js";
import {
  getWechatPayConfigurationWarning,
  isAlipayConfigured,
  isWechatPayCallbackConfigured,
  isWechatPayConfigured
} from "./payment-provider.js";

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

  if (config.smsProvider === "webhook" && !config.smsWebhookUrl) {
    warnings.push("SMS provider is webhook, but SMS_WEBHOOK_URL is not configured.");
  }

  if (!config.redisUrl) {
    warnings.push("Auth rate limiting is in-memory and should use REDIS_URL before multi-node deployment.");
  }

  if (!config.controlPlaneToken) {
    warnings.push("Control plane token is not configured; project and API key management routes are open in local mode.");
  }

  if (!config.forgeRunnerEnabled) {
    warnings.push("Forge isolated runner is disabled; patch execution is limited to preflight sandbox reports.");
  }

  const wechatPayWarning = getWechatPayConfigurationWarning(config);
  if (wechatPayWarning) {
    warnings.push(wechatPayWarning);
  }

  const allowedPathPrefixes = config.forgeWritebackAllowedPathPrefixes ?? defaultForgeWritebackAllowedPathPrefixes;
  const requiredCommands = config.forgeWritebackRequiredCommands ?? defaultForgeWritebackRequiredCommands;
  if (config.environment !== "local" && config.forgeRunnerEnabled && allowedPathPrefixes.length === 0) {
    warnings.push("Forge repository writeback has no allowed path prefix policy.");
  }
  if (config.environment !== "local" && config.forgeRunnerEnabled && requiredCommands.length === 0) {
    warnings.push("Forge repository writeback has no required command policy.");
  }
  const capabilityBenchmark = buildForgeCapabilityBenchmark(config, allowedPathPrefixes, requiredCommands);

  return {
    ok: true,
    service: "lingbase-api",
    version: "0.1.0",
    platform: {
      publicSignupEnabled: config.publicSignupEnabled
    },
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
      configured: isSmsConfigured(config),
      sdkAppIdConfigured: Boolean(config.tencentSmsSdkAppId),
      signNameConfigured: Boolean(config.tencentSmsSignName),
      templateIdConfigured: Boolean(config.tencentSmsTemplateId),
      webhookConfigured: Boolean(config.smsWebhookUrl),
      webhookMaxAttempts: config.smsWebhookMaxAttempts,
      webhookRetryDelayMs: config.smsWebhookRetryDelayMs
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
      wechatPayApiBaseUrlOverridden: Boolean(config.wechatPayApiBaseUrl),
      wechatPayCallbackConfigured: isWechatPayCallbackConfigured(config),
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
    forgeRunner: {
      repositoryRoot: config.forgeRunnerRepositoryRoot ?? null,
      workspaceRoot: config.forgeRunnerWorkspaceRoot ?? null,
      maxCommandTimeoutSeconds: config.forgeRunnerMaxCommandTimeoutSeconds,
      enabled: config.forgeRunnerEnabled,
      workspaceRootConfigured: Boolean(config.forgeRunnerWorkspaceRoot),
      writebackPolicy: {
        allowedPathPrefixes,
        requiredCommands,
        ...(config.forgeWritebackRequiredBranch ? { requiredBranch: config.forgeWritebackRequiredBranch } : {})
      },
      capabilityBenchmark
    },
    warnings
  };
}

function buildForgeCapabilityBenchmark(
  config: ApiConfig,
  allowedPathPrefixes: string[],
  requiredCommands: string[]
): RuntimeStatusResponse["forgeRunner"]["capabilityBenchmark"] {
  const aiRelayConfigured = config.aiRelayProvider !== "none" && Boolean(config.aiRelayBaseUrl && config.aiRelayApiKey);
  const writebackPolicyReady = allowedPathPrefixes.length > 0 && requiredCommands.length > 0;
  const writebackReady = config.forgeRunnerEnabled && writebackPolicyReady && Boolean(config.forgeWritebackRequiredBranch);
  const runnerStatus = config.forgeRunnerEnabled ? "ready" : "blocked";
  const writebackStatus = !config.forgeRunnerEnabled
    ? "blocked"
    : writebackReady
      ? "ready"
      : writebackPolicyReady
        ? "partial"
        : "blocked";

  const items: RuntimeStatusResponse["forgeRunner"]["capabilityBenchmark"]["items"] = [
    {
      id: "repo-task-intake",
      label: "Repository task intake",
      status: "ready",
      current: "Generated task packages from project directory, repo type, file scope and capability tags.",
      target: "Understand goals, context and acceptance criteria like a professional coding agent.",
      nextAction: "Convert customer requirements into clear acceptance criteria."
    },
    {
      id: "agent-plan",
      label: "Execution plan breakdown",
      status: "ready",
      current: "Output stages, files, verification commands and risk hints.",
      target: "Provide reviewable implementation plan before patch execution.",
      nextAction: "Distill more real project templates into reusable starters.",
    },
    {
      id: "model-patch-generation",
      label: "AI patch generation",
      status: aiRelayConfigured ? "partial" : "blocked",
      current: aiRelayConfigured ? "AI Relay connected to Forge task enhancement, can generate controlled patch drafts with template fallback." : "AI relay not configured, cannot commit to real model code generation.",
      target: "Generate applicable patches based on codebase context, with manual review interface.",
      nextAction: aiRelayConfigured ? "Continue integrating repository search context, make patch drafts based on real file content." : "Configure AI Relay first, then integrate Forge patch generation.",
    },
    {
      id: "preflight-sandbox",
      label: "Preflight sandbox",
      status: "ready",
      current: "Supports virtual patch preflight, change summary and command list.",
      target: "Discover path, risk and verification gaps before writing to real repository.",
      nextAction: "Keep preflight as prerequisite for all writebacks.",
    },
    {
      id: "isolated-runner",
      label: "Isolated runner",
      status: runnerStatus,
      current: config.forgeRunnerEnabled ? "Isolated runner enabled, can clone repository, apply patches and run commands." : "Production currently has isolated runner disabled, can only do preflight reports.",
      target: "Run patches and tests in isolated workspace to avoid polluting production repository.",
      nextAction: config.forgeRunnerEnabled ? "Continue tightening command whitelist and timeout policies." : "Configure FORGE_RUNNER_ENABLED, workspace and execution permissions before opening up.",
    },
    {
      id: "verified-writeback",
      label: "Verified writeback",
      status: writebackStatus,
      current: writebackReady
        ? "Path, required commands and target branch policies are ready."
        : writebackPolicyReady
          ? "Have path and required command policies, target branch not yet enforced."
          : "Writeback policy insufficient, cannot automatically write to real repository.",
      target: "Only allow writeback after passing isolated tests, path policy and branch policy.",
      nextAction: writebackReady
        ? "Integrate PR creation and owner review."
        : writebackPolicyReady
          ? "Configure FORGE_WRITEBACK_REQUIRED_BRANCH."
          : "Configure allowed paths and required command policies.",
    },
    {
      id: "audit-release",
      label: "Audit and delivery package",
      status: "ready",
      current: "Recorded apply checks, executor, commands, rollback and delivery instructions.",
      target: "Every AI code write can be traced, reviewed, rolled back and handed over.",
      nextAction: "Sync delivery package to team handoff and customer acceptance records.",
    }
  ];
  const points = items.reduce((total, item) => {
    if (item.status === "ready") {
      return total + 1;
    }
    if (item.status === "partial") {
      return total + 0.5;
    }
    return total;
  }, 0);
  const score = Math.round((points / items.length) * 100);
  const level: RuntimeStatusResponse["forgeRunner"]["capabilityBenchmark"]["level"] = !config.forgeRunnerEnabled
    ? "preflight"
    : writebackReady
      ? "writeback-ready"
      : "sandboxed";
  const nextMilestone = !aiRelayConfigured
    ? "Integrate AI Relay into Forge real patch generation."
    : !config.forgeRunnerEnabled
      ? "启用隔离执行器，进入可运行 patch 阶段。"
      : !writebackReady
        ? "Complete writeback branch policy and approval boundaries."
        : "Integrate PR creation, code review and multi-task queue.";

  return {
    target: "codex-class-ai-coding-loop",
    publicLabel: "Forge AI 编码闭环",
    level,
    score,
    summary:
      level === "preflight"
        ? "Currently has task breakdown, preflight and audit foundation, but production code writing still requires manual execution."
        : level === "sandboxed"
          ? "Currently in isolated runtime stage, writeback still needs policy and approval completion."
          : "Currently has isolated execution and verified writeback foundation, can continue pushing PR review closed loop.",
    nextMilestone,
    items
  };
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

function isSmsConfigured(config: ApiConfig): boolean {
  if (config.smsProvider === "tencent-cloud") {
    return isTencentSmsConfigured(config);
  }

  if (config.smsProvider === "webhook") {
    return Boolean(config.smsWebhookUrl);
  }

  return false;
}
