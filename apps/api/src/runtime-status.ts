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
      label: "浠ｇ爜搴撲换鍔＄悊瑙?,
      status: "ready",
      current: "宸叉寜椤圭洰銆佷粨搴撶被鍨嬨€佹枃浠惰寖鍥村拰鑳藉姏鏍囩鐢熸垚浠诲姟鍖呫€?,
      target: "鍍忎笓涓氱紪鐮佷唬鐞嗕竴鏍峰厛鐞嗚В鐩爣銆佷笂涓嬫枃鍜岄獙鏀惰竟鐣屻€?,
      nextAction: "缁х画鎶婂鎴烽渶姹傝浆鎴愭槑纭獙鏀舵潯浠躲€?
    },
    {
      id: "agent-plan",
      label: "鎵ц璁″垝鎷嗚В",
      status: "ready",
      current: "宸茶緭鍑洪樁娈点€佹枃浠惰鍒掋€侀獙璇佸懡浠ゅ拰椋庨櫓鎻愮ず銆?,
      target: "鍏堢粰鍑哄彲瀹℃煡鐨勫疄鏂借鍒掞紝鍐嶈繘鍏ヨˉ涓佹墽琛屻€?,
      nextAction: "鎶婃洿澶氱湡瀹為」鐩ā鏉挎矇娣€鎴愬彲澶嶇敤 starter銆?
    },
    {
      id: "model-patch-generation",
      label: "AI 琛ヤ竵鐢熸垚",
      status: aiRelayConfigured ? "partial" : "blocked",
      current: aiRelayConfigured ? "AI Relay 宸叉帴鍏?Forge 浠诲姟鍖呰ˉ寮猴紝鍙敓鎴愬彈鎺?patch 鑽夋骞朵繚鐣欐ā鏉垮厹搴曘€? : "AI 涓浆鏈厤缃紝鏆備笉鑳芥壙璇虹湡瀹炴ā鍨嬪啓浠ｇ爜銆?,
      target: "鏍规嵁浠ｇ爜搴撲笂涓嬫枃鐢熸垚鍙簲鐢?patch锛屽苟淇濈暀浜哄伐瀹℃煡鍙ｅ緞銆?,
      nextAction: aiRelayConfigured ? "缁х画鎺ュ叆浠撳簱妫€绱笂涓嬫枃锛岃 patch 鑽夋鍩轰簬鐪熷疄鏂囦欢鍐呭銆? : "鍏堥厤缃?AI Relay锛屽啀鎺ュ叆 Forge patch 鐢熸垚銆?
    },
    {
      id: "preflight-sandbox",
      label: "棰勬娌欑",
      status: "ready",
      current: "宸叉敮鎸佽櫄鎷?patch 棰勬銆佸彉鏇存憳瑕佸拰鍛戒护娓呭崟銆?,
      target: "鍦ㄥ啓鐪熷疄浠撳簱鍓嶅厛鍙戠幇璺緞銆侀闄╁拰楠岃瘉缂哄彛銆?,
      nextAction: "淇濈暀棰勬浣滀负鎵€鏈夊啓鍥炲墠缃楠ゃ€?
    },
    {
      id: "isolated-runner",
      label: "闅旂鎵ц鍣?,
      status: runnerStatus,
      current: config.forgeRunnerEnabled ? "闅旂鎵ц鍣ㄥ凡鍚敤锛屽彲澶嶅埗浠撳簱銆佸簲鐢?patch 骞惰窇鍛戒护銆? : "鐢熶骇褰撳墠鍏抽棴闅旂鎵ц鍣紝鍙兘鍋氶妫€鎶ュ憡銆?,
      target: "鍦ㄩ殧绂诲伐浣滃尯杩愯琛ヤ竵鍜屾祴璇曪紝閬垮厤鐩存帴姹℃煋鐢熶骇浠撳簱銆?,
      nextAction: config.forgeRunnerEnabled ? "鎸佺画鏀剁揣鍛戒护鐧藉悕鍗曞拰瓒呮椂绛栫暐銆? : "閰嶇疆 FORGE_RUNNER_ENABLED銆佸伐浣滃尯鍜屾墽琛屾潈闄愬悗鍐嶅紑鏀俱€?
    },
    {
      id: "verified-writeback",
      label: "楠岃瘉鍚庡啓鍥?,
      status: writebackStatus,
      current: writebackReady
        ? "璺緞銆佸繀杩囧懡浠ゅ拰鐩爣鍒嗘敮绛栫暐宸查綈澶囥€?
        : writebackPolicyReady
          ? "宸叉湁璺緞鍜屽繀杩囧懡浠ょ瓥鐣ワ紝鐩爣鍒嗘敮浠嶆湭寮哄埗銆?
          : "鍐欏洖绛栫暐涓嶈冻锛屼笉鑳借嚜鍔ㄥ啓鍏ョ湡瀹炰粨搴撱€?,
      target: "鍙湁閫氳繃闅旂娴嬭瘯銆佽矾寰勭瓥鐣ュ拰鍒嗘敮绛栫暐鍚庢墠鍏佽鍐欏洖銆?,
      nextAction: writebackReady
        ? "鎺ュ叆 PR 鍒涘缓鍜岃礋璐ｄ汉 review銆?
        : writebackPolicyReady
          ? "閰嶇疆 FORGE_WRITEBACK_REQUIRED_BRANCH銆?
          : "閰嶇疆鍏佽璺緞鍜屽繀杩囧懡浠ょ瓥鐣ャ€?
    },
    {
      id: "audit-release",
      label: "瀹¤涓庝氦浠樺寘",
      status: "ready",
      current: "宸茶褰?apply 妫€鏌ャ€佹墽琛岃€呫€佸懡浠ゃ€佸洖婊氬拰浜や粯璇存槑銆?,
      target: "姣忔 AI 鍐欎唬鐮侀兘鑳借拷婧€佸鏍搞€佸洖婊氬拰浜ゆ帴銆?,
      nextAction: "鎶婁氦浠樺寘鍚屾鍒板洟闃?handoff 鍜屽鎴烽獙鏀惰褰曘€?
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
    ? "鎺ュ叆 AI Relay 鍒?Forge 鐪熷疄琛ヤ竵鐢熸垚銆?
    : !config.forgeRunnerEnabled
      ? "鍚敤闅旂鎵ц鍣紝杩涘叆鍙繍琛?patch 闃舵銆?
      : !writebackReady
        ? "琛ラ綈鍐欏洖鍒嗘敮绛栫暐鍜屽鎵硅竟鐣屻€?
        : "鎺ュ叆 PR 鍒涘缓銆佷唬鐮佽瘎瀹″拰澶氫换鍔￠槦鍒椼€?;

  return {
    target: "codex-class-ai-coding-loop",
    publicLabel: "Forge AI 缂栫爜闂幆",
    level,
    score,
    summary:
      level === "preflight"
        ? "褰撳墠鍏峰浠诲姟鎷嗚В銆侀妫€鍜屽璁″簳搴э紝浣嗙敓浜у啓浠ｇ爜浠嶉渶浜哄伐鎵ц銆?
        : level === "sandboxed"
          ? "褰撳墠宸茶繘鍏ラ殧绂昏繍琛岄樁娈碉紝鍐欏洖浠嶉渶琛ラ綈绛栫暐鍜屽鎵广€?
          : "褰撳墠鍏峰闅旂鎵ц鍜岄獙璇佸悗鍐欏洖搴曞骇锛屽彲浠ョ户缁帹杩?PR 璇勫闂幆銆?,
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
