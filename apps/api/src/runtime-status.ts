import type { RuntimeStatusResponse } from "@lingbase/shared";
import {
  defaultForgeWritebackAllowedPathPrefixes,
  defaultForgeWritebackRequiredCommands,
  type ApiConfig
} from "./config.js";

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
      enabled: config.forgeRunnerEnabled,
      workspaceRootConfigured: Boolean(config.forgeRunnerWorkspaceRoot),
      maxCommandTimeoutSeconds: config.forgeRunnerMaxCommandTimeoutSeconds,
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
      label: "代码库任务理解",
      status: "ready",
      current: "已按项目、仓库类型、文件范围和能力标签生成任务包。",
      target: "像专业编码代理一样先理解目标、上下文和验收边界。",
      nextAction: "继续把客户需求转成明确验收条件。"
    },
    {
      id: "agent-plan",
      label: "执行计划拆解",
      status: "ready",
      current: "已输出阶段、文件计划、验证命令和风险提示。",
      target: "先给出可审查的实施计划，再进入补丁执行。",
      nextAction: "把更多真实项目模板沉淀成可复用 starter。"
    },
    {
      id: "model-patch-generation",
      label: "AI 补丁生成",
      status: aiRelayConfigured ? "partial" : "blocked",
      current: aiRelayConfigured ? "AI Relay 已接入 Forge 任务包补强，可生成受控 patch 草案并保留模板兜底。" : "AI 中转未配置，暂不能承诺真实模型写代码。",
      target: "根据代码库上下文生成可应用 patch，并保留人工审查口径。",
      nextAction: aiRelayConfigured ? "继续接入仓库检索上下文，让 patch 草案基于真实文件内容。" : "先配置 AI Relay，再接入 Forge patch 生成。"
    },
    {
      id: "preflight-sandbox",
      label: "预检沙箱",
      status: "ready",
      current: "已支持虚拟 patch 预检、变更摘要和命令清单。",
      target: "在写真实仓库前先发现路径、风险和验证缺口。",
      nextAction: "保留预检作为所有写回前置步骤。"
    },
    {
      id: "isolated-runner",
      label: "隔离执行器",
      status: runnerStatus,
      current: config.forgeRunnerEnabled ? "隔离执行器已启用，可复制仓库、应用 patch 并跑命令。" : "生产当前关闭隔离执行器，只能做预检报告。",
      target: "在隔离工作区运行补丁和测试，避免直接污染生产仓库。",
      nextAction: config.forgeRunnerEnabled ? "持续收紧命令白名单和超时策略。" : "配置 FORGE_RUNNER_ENABLED、工作区和执行权限后再开放。"
    },
    {
      id: "verified-writeback",
      label: "验证后写回",
      status: writebackStatus,
      current: writebackReady
        ? "路径、必过命令和目标分支策略已齐备。"
        : writebackPolicyReady
          ? "已有路径和必过命令策略，目标分支仍未强制。"
          : "写回策略不足，不能自动写入真实仓库。",
      target: "只有通过隔离测试、路径策略和分支策略后才允许写回。",
      nextAction: writebackReady
        ? "接入 PR 创建和负责人 review。"
        : writebackPolicyReady
          ? "配置 FORGE_WRITEBACK_REQUIRED_BRANCH。"
          : "配置允许路径和必过命令策略。"
    },
    {
      id: "audit-release",
      label: "审计与交付包",
      status: "ready",
      current: "已记录 apply 检查、执行者、命令、回滚和交付说明。",
      target: "每次 AI 写代码都能追溯、复核、回滚和交接。",
      nextAction: "把交付包同步到团队 handoff 和客户验收记录。"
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
    ? "接入 AI Relay 到 Forge 真实补丁生成。"
    : !config.forgeRunnerEnabled
      ? "启用隔离执行器，进入可运行 patch 阶段。"
      : !writebackReady
        ? "补齐写回分支策略和审批边界。"
        : "接入 PR 创建、代码评审和多任务队列。";

  return {
    target: "codex-class-ai-coding-loop",
    publicLabel: "Forge AI 编码闭环",
    level,
    score,
    summary:
      level === "preflight"
        ? "当前具备任务拆解、预检和审计底座，但生产写代码仍需人工执行。"
        : level === "sandboxed"
          ? "当前已进入隔离运行阶段，写回仍需补齐策略和审批。"
          : "当前具备隔离执行和验证后写回底座，可以继续推进 PR 评审闭环。",
    nextMilestone,
    items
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

function isSmsConfigured(config: ApiConfig): boolean {
  if (config.smsProvider === "tencent-cloud") {
    return isTencentSmsConfigured(config);
  }

  if (config.smsProvider === "webhook") {
    return Boolean(config.smsWebhookUrl);
  }

  return false;
}
