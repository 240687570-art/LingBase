export type AuthDeliveryProvider = "dev-log" | "none" | "webhook";

export interface ApiConfig {
  port: number;
  host: string;
  databaseUrl: string;
  apiKeyPepper: string;
  jwtSecret: string;
  sessionTtlSeconds: number;
  authReturnTestTokens: boolean;
  authDeliveryProvider: AuthDeliveryProvider;
  authDeliveryWebhookUrl?: string;
  authDeliveryWebhookSecret?: string;
  authDeliveryWebhookMaxAttempts: number;
  authDeliveryWebhookRetryDelayMs: number;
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

export function loadConfig(): ApiConfig {
  return {
    port: Number(process.env.LINGBASE_API_PORT ?? 4300),
    host: process.env.LINGBASE_API_HOST ?? "0.0.0.0",
    databaseUrl:
      process.env.DATABASE_URL ??
      "postgres://lingbase:lingbase@localhost:5432/lingbase",
    apiKeyPepper: process.env.API_KEY_PEPPER ?? "dev_change_me",
    jwtSecret: process.env.JWT_SECRET ?? "dev_change_me",
    sessionTtlSeconds: Number(process.env.SESSION_TTL_SECONDS ?? 60 * 60 * 24 * 7),
    authReturnTestTokens: (process.env.AUTH_RETURN_TEST_TOKENS ?? "true") === "true",
    authDeliveryProvider: parseAuthDeliveryProvider(process.env.AUTH_DELIVERY_PROVIDER),
    authDeliveryWebhookUrl: process.env.AUTH_DELIVERY_WEBHOOK_URL,
    authDeliveryWebhookSecret: process.env.AUTH_DELIVERY_WEBHOOK_SECRET,
    authDeliveryWebhookMaxAttempts: Math.max(
      1,
      Number(process.env.AUTH_DELIVERY_WEBHOOK_MAX_ATTEMPTS ?? 3)
    ),
    authDeliveryWebhookRetryDelayMs: Math.max(
      0,
      Number(process.env.AUTH_DELIVERY_WEBHOOK_RETRY_DELAY_MS ?? 250)
    ),
    s3Endpoint: process.env.S3_ENDPOINT ?? process.env.MINIO_ENDPOINT ?? "http://localhost:9000",
    s3Region: process.env.S3_REGION ?? "local",
    s3AccessKey: process.env.S3_ACCESS_KEY ?? process.env.MINIO_ACCESS_KEY ?? "lingbase",
    s3SecretKey: process.env.S3_SECRET_KEY ?? process.env.MINIO_SECRET_KEY ?? "lingbase-secret",
    s3Bucket: process.env.S3_BUCKET ?? process.env.MINIO_BUCKET ?? "lingbase",
    s3ForcePathStyle: (process.env.S3_FORCE_PATH_STYLE ?? "true") === "true"
  };
}
