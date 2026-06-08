import assert from "node:assert/strict";
import test from "node:test";
import { generateKeyPairSync } from "node:crypto";
import type { ApiConfig } from "./config.js";
import {
  createAlipayPagePayUrl,
  createWechatNativeOrder,
  isAlipayConfigured,
  isWechatPayConfigured,
  verifyAlipayNotification
} from "./payment-provider.js";

function makeConfig(input: Partial<ApiConfig> = {}): ApiConfig {
  return {
    environment: "local",
    port: 4300,
    host: "127.0.0.1",
    databaseUrl: "postgres://example",
    redisUrl: undefined,
    controlPlaneToken: "control-secret",
    publicSignupEnabled: false,
    apiKeyPepper: "pepper",
    jwtSecret: "secret",
    sessionTtlSeconds: 3600,
    authReturnTestTokens: false,
    authDeliveryProvider: "none",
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
    aiRelayProvider: "none",
    aiRelayBaseUrl: undefined,
    aiRelayApiKey: undefined,
    aiRelayModel: undefined,
    aiRelayRequiredForHosted: false,
    aiRelayRateLimitMax: 20,
    aiRelayRateLimitWindowMs: 60_000,
    aiRelayFreeMonthlyTokenLimit: 100_000,
    wechatPayMchId: undefined,
    wechatPayAppId: undefined,
    wechatPayApiV3Key: undefined,
    wechatPayMerchantSerialNo: undefined,
    wechatPayNotifyUrl: undefined,
    wechatPayPrivateKey: undefined,
    wechatPayPrivateKeyPath: undefined,
    alipayAppId: undefined,
    alipayPrivateKey: undefined,
    alipayPublicKey: undefined,
    alipayNotifyUrl: undefined,
    alipayReturnUrl: undefined,
    alipayGatewayUrl: "https://openapi.alipay.com/gateway.do",
    alipayReconcileSecret: undefined,
    freeProjectLimit: 2,
    storageProvider: "minio",
    s3Endpoint: "http://localhost:9000",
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

const testKeyPair = generateKeyPairSync("rsa", { modulusLength: 2048 });
const testPrivateKey = testKeyPair.privateKey.export({ type: "pkcs8", format: "pem" }).toString();
const testPublicKey = testKeyPair.publicKey.export({ type: "spki", format: "pem" }).toString();

test("payment provider configuration checks required fields", () => {
  assert.equal(isWechatPayConfigured(makeConfig()), false);
  assert.equal(isAlipayConfigured(makeConfig()), false);
  assert.equal(
    isWechatPayConfigured(
      makeConfig({
        wechatPayMchId: "mch",
        wechatPayAppId: "app",
        wechatPayMerchantSerialNo: "serial",
        wechatPayNotifyUrl: "https://example.com/wechat",
        wechatPayPrivateKey: testPrivateKey
      })
    ),
    true
  );
  assert.equal(
    isAlipayConfigured(
      makeConfig({
        alipayAppId: "app",
        alipayPrivateKey: testPrivateKey,
        alipayPublicKey: testPublicKey,
        alipayNotifyUrl: "https://example.com/alipay",
        alipayReturnUrl: "https://example.com/return"
      })
    ),
    true
  );
});

test("Alipay page pay creates a signed gateway URL", () => {
  const url = createAlipayPagePayUrl(
    makeConfig({
      alipayAppId: "2018000000000000",
      alipayPrivateKey: testPrivateKey,
      alipayPublicKey: testPublicKey,
      alipayNotifyUrl: "https://example.com/alipay",
      alipayReturnUrl: "https://example.com/return"
    }),
    {
      outTradeNo: "bv_test_123",
      subject: "Basevora pilot",
      amountCents: 98_000
    }
  );
  const parsed = new URL(url);

  assert.equal(parsed.hostname, "openapi.alipay.com");
  assert.equal(parsed.searchParams.get("method"), "alipay.trade.page.pay");
  assert.equal(parsed.searchParams.get("app_id"), "2018000000000000");
  assert.equal(parsed.searchParams.get("sign_type"), "RSA2");
  assert.equal(Boolean(parsed.searchParams.get("sign")), true);
  assert.match(parsed.searchParams.get("biz_content") ?? "", /bv_test_123/);
});

test("Alipay notification verifier rejects missing signatures", () => {
  assert.equal(
    verifyAlipayNotification(
      makeConfig({
        alipayPublicKey: testPublicKey
      }),
      {
        out_trade_no: "bv_test_123",
        trade_status: "TRADE_SUCCESS"
      }
    ),
    false
  );
});

test("WeChat native order signs and posts to API v3 endpoint", async () => {
  const requests: Array<{ url: string; headers: Headers; body?: string }> = [];
  const response = await createWechatNativeOrder(
    makeConfig({
      wechatPayMchId: "1486114582",
      wechatPayAppId: "wx_test",
      wechatPayMerchantSerialNo: "serial_test",
      wechatPayNotifyUrl: "https://example.com/wechat",
      wechatPayPrivateKey: testPrivateKey
    }),
    {
      outTradeNo: "bv_test_123",
      description: "Basevora pilot",
      amountCents: 98_000
    },
    async (input, init) => {
      requests.push({
        url: String(input),
        headers: new Headers(init?.headers),
        body: String(init?.body)
      });
      return new Response(JSON.stringify({ code_url: "weixin://wxpay/bizpayurl?pr=test" }), {
        status: 200,
        headers: { "content-type": "application/json" }
      });
    }
  );

  assert.equal(requests[0]?.url, "https://api.mch.weixin.qq.com/v3/pay/transactions/native");
  assert.match(requests[0]?.headers.get("authorization") ?? "", /WECHATPAY2-SHA256-RSA2048/);
  assert.match(requests[0]?.body ?? "", /bv_test_123/);
  assert.equal(response.codeUrl, "weixin://wxpay/bizpayurl?pr=test");
});
