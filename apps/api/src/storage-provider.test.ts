import test from "node:test";
import assert from "node:assert/strict";
import type { ApiConfig } from "./config.js";
import { S3StorageProvider, isStorageNotFoundError } from "./storage-provider.js";

function makeConfig(input: Partial<ApiConfig> = {}): ApiConfig {
  return {
    environment: "local",
    port: 4300,
    host: "127.0.0.1",
    databaseUrl: "postgres://example",
    redisUrl: undefined,
    controlPlaneToken: undefined,
    publicSignupEnabled: false,
    apiKeyPepper: "pepper",
    jwtSecret: "secret",
    sessionTtlSeconds: 3600,
    authReturnTestTokens: true,
    authDeliveryProvider: "dev-log",
    authDeliveryWebhookUrl: undefined,
    authDeliveryWebhookSecret: undefined,
    authDeliveryWebhookMaxAttempts: 3,
    authDeliveryWebhookRetryDelayMs: 250,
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
    s3Endpoint: "http://minio:9000",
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

test("detects storage provider not-found errors", () => {
  assert.equal(isStorageNotFoundError({ $metadata: { httpStatusCode: 404 } }), true);
  assert.equal(isStorageNotFoundError({ name: "NoSuchKey" }), true);
  assert.equal(isStorageNotFoundError({ Code: "NoSuchKey" }), true);
  assert.equal(isStorageNotFoundError({ code: "NoSuchKey" }), true);
});

test("does not hide storage provider availability or permission errors", () => {
  assert.equal(isStorageNotFoundError({ $metadata: { httpStatusCode: 403 } }), false);
  assert.equal(isStorageNotFoundError({ name: "CredentialsProviderError" }), false);
  assert.equal(isStorageNotFoundError(new Error("network unavailable")), false);
  assert.equal(isStorageNotFoundError(undefined), false);
});

test("uses a separate public endpoint for signed browser URLs", async () => {
  const provider = new S3StorageProvider(
    makeConfig({
      storageProvider: "oss",
      s3Endpoint: "https://s3.oss-cn-beijing-internal.aliyuncs.com",
      s3SignedUrlEndpoint: "https://s3.oss-cn-beijing.aliyuncs.com",
      s3Region: "cn-beijing",
      s3ForcePathStyle: false,
      s3SignedUrlForcePathStyle: false
    })
  );

  const upload = await provider.createUploadUrl({
    bucketName: "basevora-prod",
    objectKey: "projects/proj_1/buckets/avatars/a.txt",
    contentType: "text/plain"
  });

  const url = new URL(upload.url);
  assert.equal(url.hostname, "basevora-prod.s3.oss-cn-beijing.aliyuncs.com");
  assert.equal(url.pathname, "/projects/proj_1/buckets/avatars/a.txt");
  assert.equal(url.searchParams.get("X-Amz-Content-Sha256"), "UNSIGNED-PAYLOAD");
});
