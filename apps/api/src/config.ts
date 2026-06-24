export type AuthDeliveryProvider = "dev-log" | "none" | "webhook" | "smtp";
export type LingBaseEnvironment = "local" | "production" | "private";
export type SmsProviderKind = "none" | "tencent-cloud" | "webhook";
export type StorageProviderKind = "minio" | "oss" | "s3";
export type AiRelayProviderKind = "none" | "tokenai" | "qwen";
export type ChecksumMode = "WHEN_SUPPORTED" | "WHEN_REQUIRED";

export interface ApiConfig {
  environment: LingBaseEnvironment;
  port: number;
  host: string;
  databaseUrl: string;
  redisUrl?: string;
  controlPlaneToken?: string;
  publicSignupEnabled: boolean;
  publicPilotLeadsEnabled?: boolean;
  apiKeyPepper: string;
  jwtSecret: string;
  sessionTtlSeconds: number;
  authReturnTestTokens: boolean;
  authDeliveryProvider: AuthDeliveryProvider;
  authDeliveryWebhookUrl?: string;
  authDeliveryWebhookSecret?: string;
  authDeliveryWebhookMaxAttempts: number;
  authDeliveryWebhookRetryDelayMs: number;
  authSmtpHost?: string;
  authSmtpPort: number;
  authSmtpSecure: boolean;
  authSmtpUser?: string;
  authSmtpPassword?: string;
  authEmailFrom?: string;
  authEmailReplyTo?: string;
  pilotLeadNotifyEmail?: string;
  authEmailRateLimitMax: number;
  authEmailRateLimitWindowMs: number;
  authRefreshRateLimitMax: number;
  authRefreshRateLimitWindowMs: number;
  smsProvider: SmsProviderKind;
  tencentCloudSecretId?: string;
  tencentCloudSecretKey?: string;
  tencentSmsRegion: string;
  tencentSmsEndpoint: string;
  tencentSmsSdkAppId?: string;
  tencentSmsSignName?: string;
  tencentSmsTemplateId?: string;
  tencentSmsTimeoutSeconds: number;
  smsWebhookUrl?: string;
  smsWebhookSecret?: string;
  smsWebhookMaxAttempts: number;
  smsWebhookRetryDelayMs: number;
  aiRelayProvider: AiRelayProviderKind;
  aiRelayBaseUrl?: string;
  aiRelayApiKey?: string;
  aiRelayModel?: string;
  aiRelayRequiredForHosted: boolean;
  aiRelayRateLimitMax: number;
  aiRelayRateLimitWindowMs: number;
  aiRelayFreeMonthlyTokenLimit: number;
  wechatPayMchId?: string;
  wechatPayAppId?: string;
  wechatPayApiV3Key?: string;
  wechatPayMerchantSerialNo?: string;
  wechatPayNotifyUrl?: string;
  wechatPayPrivateKey?: string;
  wechatPayPrivateKeyPath?: string;
  wechatPayApiBaseUrl?: string;
  wechatPayPlatformPublicKeyId?: string;
  wechatPayPlatformPublicKey?: string;
  wechatPayPlatformPublicKeyPath?: string;
  alipayAppId?: string;
  alipayPrivateKey?: string;
  alipayPublicKey?: string;
  alipayNotifyUrl?: string;
  alipayReturnUrl?: string;
  alipayGatewayUrl: string;
  alipayReconcileSecret?: string;
  freeProjectLimit: number;
  storageProvider: StorageProviderKind;
  // S3/MinIO Configuration
  s3Endpoint: string;
  s3SignedUrlEndpoint?: string;
  s3Region: string;
  s3AccessKey: string;
  s3SecretKey: string;
  s3Bucket: string;
  s3ForcePathStyle: boolean;
  s3EnsureBucket: boolean;
  s3SignedUrlForcePathStyle: boolean;
  s3RequestChecksumCalculation: ChecksumMode;
  s3ResponseChecksumValidation: ChecksumMode;
  forgeRunnerEnabled: boolean;
  forgeRunnerRepositoryRoot: string;
  forgeRunnerWorkspaceRoot?: string;
  forgeRunnerMaxCommandTimeoutSeconds: number;
  forgeWritebackAllowedPathPrefixes?: string[];
  forgeWritebackRequiredCommands?: string[];
  forgeWritebackRequiredBranch?: string;
}

export const defaultForgeWritebackAllowedPathPrefixes = ["apps/", "packages/", "src/", "docs/", "scripts/"];
export const defaultForgeWritebackRequiredCommands = ["npm run typecheck", "npm run build"];

function parseEnvironment(value: string | undefined): LingBaseEnvironment {
  if (value === "production" || value === "private") {
    return value;
  }

  return "local";
}

function parseAuthDeliveryProvider(value: string | undefined): AuthDeliveryProvider {
  if (value === "none" || value === "webhook" || value === "smtp") {
    return value;
  }

  return "dev-log";
}

function parseSmsProvider(value: string | undefined): SmsProviderKind {
  if (value === "tencent-cloud" || value === "webhook") {
    return value;
  }

  return "none";
}

function parseStorageProvider(value: string | undefined): StorageProviderKind {
  if (value === "oss" || value === "s3") {
    return value;
  }

  return "minio";
}

function parseAiRelayProvider(value: string | undefined): AiRelayProviderKind {
  if (value === "tokenai" || value === "qwen") {
    return value;
  }

  return "none";
}

function parseChecksumMode(value: string | undefined, fallback: ChecksumMode): ChecksumMode {
  if (value === "WHEN_SUPPORTED" || value === "WHEN_REQUIRED") {
    return value;
  }

  return fallback;
}

function parsePositiveNumber(value: string | undefined, fallback: number, min: number): number {
  const parsed = Number(value ?? fallback);
  if (!Number.isFinite(parsed)) {
    return fallback;
  }

  return Math.max(min, parsed);
}

function parseCsvList(value: string | undefined, fallback: string[]): string[] {
  if (value === undefined) {
    return fallback;
  }

  return value
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);
}

function parseOptionalString(value: string | undefined): string | undefined {
  const trimmed = value?.trim();
  return trimmed ? trimmed : undefined;
}

export function loadConfig(): ApiConfig {
  const s3ForcePathStyle = (process.env.S3_FORCE_PATH_STYLE ?? "true") === "true";
  const storageProvider = parseStorageProvider(process.env.STORAGE_PROVIDER);
  const environment = parseEnvironment(process.env.LINGBASE_ENV ?? process.env.NODE_ENV);

  return {
    environment,
    port: Number(process.env.LINGBASE_API_PORT ?? 4300),
    host: process.env.LINGBASE_API_HOST ?? "0.0.0.0",
    databaseUrl:
      process.env.DATABASE_URL ??
      "postgres://lingbase:lingbase@localhost:5432/lingbase",
    redisUrl: process.env.REDIS_URL,
    controlPlaneToken: process.env.LINGBASE_CONTROL_PLANE_TOKEN,
    publicSignupEnabled: (process.env.PUBLIC_SIGNUP_ENABLED ?? "false") === "true",
    publicPilotLeadsEnabled: (process.env.PUBLIC_PILOT_LEADS_ENABLED ?? "false") === "true",
    apiKeyPepper: process.env.API_KEY_PEPPER ?? "dev_change_me",
    jwtSecret: process.env.JWT_SECRET ?? "dev_change_me",
    sessionTtlSeconds: Number(process.env.SESSION_TTL_SECONDS ?? 60 * 60 * 24 * 7),
    authReturnTestTokens: (process.env.AUTH_RETURN_TEST_TOKENS ?? "true") === "true",
    authDeliveryProvider: parseAuthDeliveryProvider(process.env.AUTH_DELIVERY_PROVIDER),
    authDeliveryWebhookUrl: process.env.AUTH_DELIVERY_WEBHOOK_URL,
    authDeliveryWebhookSecret: process.env.AUTH_DELIVERY_WEBHOOK_SECRET,
    authDeliveryWebhookMaxAttempts: parsePositiveNumber(
      process.env.AUTH_DELIVERY_WEBHOOK_MAX_ATTEMPTS,
      3,
      1
    ),
    authDeliveryWebhookRetryDelayMs: parsePositiveNumber(
      process.env.AUTH_DELIVERY_WEBHOOK_RETRY_DELAY_MS,
      250,
      0
    ),
    authSmtpHost: process.env.AUTH_SMTP_HOST,
    authSmtpPort: parsePositiveNumber(process.env.AUTH_SMTP_PORT, 465, 1),
    authSmtpSecure: (process.env.AUTH_SMTP_SECURE ?? "true") === "true",
    authSmtpUser: process.env.AUTH_SMTP_USER,
    authSmtpPassword: process.env.AUTH_SMTP_PASSWORD,
    authEmailFrom: process.env.AUTH_EMAIL_FROM,
    authEmailReplyTo: process.env.AUTH_EMAIL_REPLY_TO,
    pilotLeadNotifyEmail: process.env.PILOT_LEAD_NOTIFY_EMAIL,
    authEmailRateLimitMax: parsePositiveNumber(process.env.AUTH_EMAIL_RATE_LIMIT_MAX, 8, 1),
    authEmailRateLimitWindowMs: parsePositiveNumber(
      process.env.AUTH_EMAIL_RATE_LIMIT_WINDOW_MS,
      60_000,
      1000
    ),
    authRefreshRateLimitMax: parsePositiveNumber(process.env.AUTH_REFRESH_RATE_LIMIT_MAX, 30, 1),
    authRefreshRateLimitWindowMs: parsePositiveNumber(
      process.env.AUTH_REFRESH_RATE_LIMIT_WINDOW_MS,
      60_000,
      1000
    ),
    smsProvider: parseSmsProvider(process.env.SMS_PROVIDER),
    tencentCloudSecretId: process.env.TENCENT_CLOUD_SECRET_ID || process.env.TENCENT_SMS_SECRET_ID,
    tencentCloudSecretKey: process.env.TENCENT_CLOUD_SECRET_KEY || process.env.TENCENT_SMS_SECRET_KEY,
    tencentSmsRegion: process.env.TENCENT_SMS_REGION ?? "ap-guangzhou",
    tencentSmsEndpoint: process.env.TENCENT_SMS_ENDPOINT ?? "sms.tencentcloudapi.com",
    tencentSmsSdkAppId: process.env.TENCENT_SMS_SDK_APP_ID,
    tencentSmsSignName: process.env.TENCENT_SMS_SIGN_NAME,
    tencentSmsTemplateId: process.env.TENCENT_SMS_TEMPLATE_ID,
    tencentSmsTimeoutSeconds: parsePositiveNumber(process.env.TENCENT_SMS_TIMEOUT_SECONDS, 30, 1),
    smsWebhookUrl: process.env.SMS_WEBHOOK_URL,
    smsWebhookSecret: process.env.SMS_WEBHOOK_SECRET,
    smsWebhookMaxAttempts: parsePositiveNumber(process.env.SMS_WEBHOOK_MAX_ATTEMPTS, 3, 1),
    smsWebhookRetryDelayMs: parsePositiveNumber(process.env.SMS_WEBHOOK_RETRY_DELAY_MS, 250, 0),
    aiRelayProvider: parseAiRelayProvider(process.env.AI_RELAY_PROVIDER),
    aiRelayBaseUrl: process.env.AI_RELAY_BASE_URL,
    aiRelayApiKey: process.env.AI_RELAY_API_KEY,
    aiRelayModel: process.env.AI_RELAY_MODEL,
    aiRelayRequiredForHosted: (process.env.AI_RELAY_REQUIRED_FOR_HOSTED ?? "false") === "true",
    aiRelayRateLimitMax: parsePositiveNumber(process.env.AI_RELAY_RATE_LIMIT_MAX, 20, 1),
    aiRelayRateLimitWindowMs: parsePositiveNumber(
      process.env.AI_RELAY_RATE_LIMIT_WINDOW_MS,
      60_000,
      1000
    ),
    aiRelayFreeMonthlyTokenLimit: parsePositiveNumber(
      process.env.AI_RELAY_FREE_MONTHLY_TOKEN_LIMIT,
      100_000,
      0
    ),
    wechatPayMchId: process.env.WECHAT_MCH_ID,
    wechatPayAppId: process.env.WECHAT_APP_ID,
    wechatPayApiV3Key: process.env.WECHAT_API_V3_KEY,
    wechatPayMerchantSerialNo: process.env.WECHAT_MERCHANT_SERIAL_NO,
    wechatPayNotifyUrl: process.env.WECHAT_NOTIFY_URL,
    wechatPayPrivateKey: process.env.WECHAT_PAY_PRIVATE_KEY,
    wechatPayPrivateKeyPath: process.env.WECHAT_PAY_PRIVATE_KEY_PATH,
    wechatPayApiBaseUrl: parseOptionalString(process.env.WECHAT_PAY_API_BASE_URL),
    wechatPayPlatformPublicKeyId: process.env.WECHAT_PLATFORM_PUBLIC_KEY_ID,
    wechatPayPlatformPublicKey: process.env.WECHAT_PLATFORM_PUBLIC_KEY,
    wechatPayPlatformPublicKeyPath: process.env.WECHAT_PLATFORM_PUBLIC_KEY_PATH,
    alipayAppId: process.env.ALIPAY_APP_ID,
    alipayPrivateKey: process.env.ALIPAY_PRIVATE_KEY,
    alipayPublicKey: process.env.ALIPAY_PUBLIC_KEY,
    alipayNotifyUrl: process.env.ALIPAY_NOTIFY_URL,
    alipayReturnUrl: process.env.ALIPAY_RETURN_URL,
    alipayGatewayUrl: process.env.ALIPAY_GATEWAY_URL ?? "https://openapi.alipay.com/gateway.do",
    alipayReconcileSecret: process.env.ALIPAY_RECONCILE_SECRET,
    freeProjectLimit: parsePositiveNumber(process.env.FREE_PROJECT_LIMIT, 2, 0),
    storageProvider,
    s3Endpoint: process.env.S3_ENDPOINT ?? process.env.MINIO_ENDPOINT ?? "http://localhost:9000",
    s3SignedUrlEndpoint:
      process.env.S3_SIGNED_URL_ENDPOINT || process.env.S3_PUBLIC_ENDPOINT || undefined,
    s3Region: process.env.S3_REGION ?? "local",
    s3AccessKey:
      process.env.S3_ACCESS_KEY ??
      process.env.MINIO_ACCESS_KEY ??
      process.env.MINIO_ROOT_USER ??
      "lingbase",
    s3SecretKey:
      process.env.S3_SECRET_KEY ??
      process.env.MINIO_SECRET_KEY ??
      process.env.MINIO_ROOT_PASSWORD ??
      "lingbase-secret",
    s3Bucket: process.env.S3_BUCKET ?? process.env.MINIO_BUCKET ?? "lingbase",
    s3ForcePathStyle,
    s3EnsureBucket:
      (process.env.S3_ENSURE_BUCKET ?? (storageProvider === "minio" ? "true" : "false")) ===
      "true",
    s3SignedUrlForcePathStyle:
      (process.env.S3_SIGNED_URL_FORCE_PATH_STYLE ?? String(s3ForcePathStyle)) === "true",
    s3RequestChecksumCalculation: parseChecksumMode(
      process.env.S3_REQUEST_CHECKSUM_CALCULATION,
      "WHEN_REQUIRED"
    ),
    s3ResponseChecksumValidation: parseChecksumMode(
      process.env.S3_RESPONSE_CHECKSUM_VALIDATION,
      "WHEN_REQUIRED"
    ),
    forgeRunnerEnabled:
      (process.env.FORGE_RUNNER_ENABLED ?? process.env.CODEX_RUNNER_ENABLED) !== undefined
        ? (process.env.FORGE_RUNNER_ENABLED ?? process.env.CODEX_RUNNER_ENABLED) === "true"
        : environment === "local",
    forgeRunnerRepositoryRoot:
      process.env.FORGE_RUNNER_REPOSITORY_ROOT ??
      process.env.CODEX_RUNNER_REPOSITORY_ROOT ??
      process.cwd(),
    forgeRunnerWorkspaceRoot: process.env.FORGE_RUNNER_WORKSPACE_ROOT ?? process.env.CODEX_RUNNER_WORKSPACE_ROOT,
    forgeRunnerMaxCommandTimeoutSeconds: parsePositiveNumber(
      process.env.FORGE_RUNNER_MAX_COMMAND_TIMEOUT_SECONDS ?? process.env.CODEX_RUNNER_MAX_COMMAND_TIMEOUT_SECONDS,
      180,
      1
    ),
    forgeWritebackAllowedPathPrefixes: parseCsvList(
      process.env.FORGE_WRITEBACK_ALLOWED_PATH_PREFIXES ?? process.env.CODEX_WRITEBACK_ALLOWED_PATH_PREFIXES,
      defaultForgeWritebackAllowedPathPrefixes
    ),
    forgeWritebackRequiredCommands: parseCsvList(
      process.env.FORGE_WRITEBACK_REQUIRED_COMMANDS ?? process.env.CODEX_WRITEBACK_REQUIRED_COMMANDS,
      defaultForgeWritebackRequiredCommands
    ),
    forgeWritebackRequiredBranch:
      (process.env.FORGE_WRITEBACK_REQUIRED_BRANCH ?? process.env.CODEX_WRITEBACK_REQUIRED_BRANCH)?.trim() ||
      undefined
  };
}

export function validateProductionConfig(config: ApiConfig): string[] {
  if (config.environment === "local") {
    return [];
  }

  const errors: string[] = [];
  if (!config.controlPlaneToken) {
    errors.push("LINGBASE_CONTROL_PLANE_TOKEN is required outside local development.");
  }
  if (config.forgeRunnerEnabled) {
    const allowedPathPrefixes = config.forgeWritebackAllowedPathPrefixes ?? defaultForgeWritebackAllowedPathPrefixes;
    const requiredCommands = config.forgeWritebackRequiredCommands ?? defaultForgeWritebackRequiredCommands;
    if (allowedPathPrefixes.length === 0) {
      errors.push("FORGE_WRITEBACK_ALLOWED_PATH_PREFIXES must not be empty when Forge runner writeback is enabled outside local development.");
    }
    if (requiredCommands.length === 0) {
      errors.push("FORGE_WRITEBACK_REQUIRED_COMMANDS must not be empty when Forge runner writeback is enabled outside local development.");
    }
  }
  if (config.apiKeyPepper === "dev_change_me") {
    errors.push("API_KEY_PEPPER must not use the development default outside local development.");
  }
  if (config.jwtSecret === "dev_change_me") {
    errors.push("JWT_SECRET must not use the development default outside local development.");
  }
  if (config.authReturnTestTokens) {
    errors.push("AUTH_RETURN_TEST_TOKENS must be false outside local development.");
  }
  if (config.authDeliveryProvider === "dev-log") {
    errors.push("AUTH_DELIVERY_PROVIDER must not be dev-log outside local development.");
  }
  if (config.authDeliveryProvider === "webhook" && !config.authDeliveryWebhookUrl) {
    errors.push("AUTH_DELIVERY_WEBHOOK_URL is required when webhook Auth delivery is enabled.");
  }
  if (config.authDeliveryProvider === "webhook" && !config.authDeliveryWebhookSecret) {
    errors.push("AUTH_DELIVERY_WEBHOOK_SECRET is required when webhook Auth delivery is enabled.");
  }
  if (config.authDeliveryProvider === "smtp") {
    if (!config.authSmtpHost) {
      errors.push("AUTH_SMTP_HOST is required when AUTH_DELIVERY_PROVIDER=smtp.");
    }
    if (!config.authSmtpUser) {
      errors.push("AUTH_SMTP_USER is required when AUTH_DELIVERY_PROVIDER=smtp.");
    }
    if (!config.authSmtpPassword) {
      errors.push("AUTH_SMTP_PASSWORD is required when AUTH_DELIVERY_PROVIDER=smtp.");
    }
    if (!config.authEmailFrom) {
      errors.push("AUTH_EMAIL_FROM is required when AUTH_DELIVERY_PROVIDER=smtp.");
    }
  }
  if (config.smsProvider === "tencent-cloud") {
    if (!config.tencentCloudSecretId) {
      errors.push("TENCENT_CLOUD_SECRET_ID is required when SMS_PROVIDER=tencent-cloud.");
    }
    if (!config.tencentCloudSecretKey) {
      errors.push("TENCENT_CLOUD_SECRET_KEY is required when SMS_PROVIDER=tencent-cloud.");
    }
    if (!config.tencentSmsSdkAppId) {
      errors.push("TENCENT_SMS_SDK_APP_ID is required when SMS_PROVIDER=tencent-cloud.");
    }
    if (!config.tencentSmsSignName) {
      errors.push("TENCENT_SMS_SIGN_NAME is required when SMS_PROVIDER=tencent-cloud.");
    }
    if (!config.tencentSmsTemplateId) {
      errors.push("TENCENT_SMS_TEMPLATE_ID is required when SMS_PROVIDER=tencent-cloud.");
    }
  }
  if (config.smsProvider === "webhook") {
    if (!config.smsWebhookUrl) {
      errors.push("SMS_WEBHOOK_URL is required when SMS_PROVIDER=webhook.");
    }
    if (!config.smsWebhookSecret) {
      errors.push("SMS_WEBHOOK_SECRET is required when SMS_PROVIDER=webhook.");
    }
  }
  if (config.aiRelayRequiredForHosted) {
    if (config.aiRelayProvider === "none") {
      errors.push("AI_RELAY_PROVIDER must be configured when AI_RELAY_REQUIRED_FOR_HOSTED=true.");
    }
    if (!config.aiRelayBaseUrl) {
      errors.push("AI_RELAY_BASE_URL is required when AI_RELAY_REQUIRED_FOR_HOSTED=true.");
    }
    if (!config.aiRelayApiKey) {
      errors.push("AI_RELAY_API_KEY is required when AI_RELAY_REQUIRED_FOR_HOSTED=true.");
    }
  }
  if (config.storageProvider === "oss") {
    if (config.s3ForcePathStyle) {
      errors.push("S3_FORCE_PATH_STYLE must be false when STORAGE_PROVIDER=oss.");
    }
    if (config.s3Region === "local") {
      errors.push("S3_REGION must be set to an Alibaba Cloud OSS region when STORAGE_PROVIDER=oss.");
    }
    if (config.s3Endpoint.includes("-internal") && !config.s3SignedUrlEndpoint) {
      errors.push("S3_SIGNED_URL_ENDPOINT is required when the OSS server endpoint is internal.");
    }
  }

  return errors;
}
