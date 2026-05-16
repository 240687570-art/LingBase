export type AuthDeliveryProvider = "dev-log" | "none" | "webhook";

export interface ApiConfig {
  port: number;
  host: string;
  databaseUrl: string;
  redisUrl?: string;
  apiKeyPepper: string;
  jwtSecret: string;
  sessionTtlSeconds: number;
  authReturnTestTokens: boolean;
  authDeliveryProvider: AuthDeliveryProvider;
  authDeliveryWebhookUrl?: string;
  authDeliveryWebhookSecret?: string;
  authDeliveryWebhookMaxAttempts: number;
  authDeliveryWebhookRetryDelayMs: number;
  authEmailRateLimitMax: number;
  authEmailRateLimitWindowMs: number;
  authRefreshRateLimitMax: number;
  authRefreshRateLimitWindowMs: number;
  s3Endpoint: string;
  s3Region: string;
  s3AccessKey: string;
  s3SecretKey: string;
  s3Bucket: string;
  s3ForcePathStyle: boolean;
}

function parseAuthDeliveryProvider(value: string | undefined): AuthDeliveryProvider {
  if (value === "none" || value === "webhook") {
    return value;
  }

  return "dev-log";
}

function parsePositiveNumber(value: string | undefined, fallback: number, min: number): number {
  const parsed = Number(value ?? fallback);
  if (!Number.isFinite(parsed)) {
    return fallback;
  }

  return Math.max(min, parsed);
}

export function loadConfig(): ApiConfig {
  return {
    port: Number(process.env.LINGBASE_API_PORT ?? 4300),
    host: process.env.LINGBASE_API_HOST ?? "0.0.0.0",
    databaseUrl:
      process.env.DATABASE_URL ??
      "postgres://lingbase:lingbase@localhost:5432/lingbase",
    redisUrl: process.env.REDIS_URL,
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
    s3Endpoint: process.env.S3_ENDPOINT ?? process.env.MINIO_ENDPOINT ?? "http://localhost:9000",
    s3Region: process.env.S3_REGION ?? "local",
    s3AccessKey: process.env.S3_ACCESS_KEY ?? process.env.MINIO_ACCESS_KEY ?? "lingbase",
    s3SecretKey: process.env.S3_SECRET_KEY ?? process.env.MINIO_SECRET_KEY ?? "lingbase-secret",
    s3Bucket: process.env.S3_BUCKET ?? process.env.MINIO_BUCKET ?? "lingbase",
    s3ForcePathStyle: (process.env.S3_FORCE_PATH_STYLE ?? "true") === "true"
  };
}
