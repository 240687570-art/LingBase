import { createSign, createVerify, randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import type { BillingPackage } from "@lingbase/shared";
import type { ApiConfig } from "./config.js";

export const billingPackages: BillingPackage[] = [
  {
    id: "team_trial_30d",
    name: "团队商用版",
    amountCents: 29_900,
    currency: "CNY",
    description: "299 元/30 天，10 个项目，AI 中转每月 3,000,000 tokens，含一次 30 分钟接入指导。"
  },
  {
    id: "dev_monthly",
    name: "个人开发版",
    amountCents: 1_900,
    currency: "CNY",
    description: "19 元/月，5 个项目，AI 中转每月 500,000 tokens，邮件支持，不含人工部署。"
  },
  {
    id: "delivery_support_30d",
    name: "交付支持版",
    amountCents: 99_900,
    currency: "CNY",
    description: "999 元/30 天，20 个项目，AI 中转每月 10,000,000 tokens，含 2 次远程协助和上线链路检查。"
  }
];

export function getBillingPackage(packageId: string | undefined): BillingPackage | undefined {
  return billingPackages.find((item) => item.id === (packageId ?? "team_trial_30d"));
}

export function isWechatPayConfigured(config: ApiConfig): boolean {
  return Boolean(
    config.wechatPayMchId &&
      config.wechatPayAppId &&
      config.wechatPayMerchantSerialNo &&
      config.wechatPayNotifyUrl &&
      (config.wechatPayPrivateKey || config.wechatPayPrivateKeyPath)
  );
}

export function isAlipayConfigured(config: ApiConfig): boolean {
  return Boolean(
    config.alipayAppId &&
      config.alipayPrivateKey &&
      config.alipayPublicKey &&
      config.alipayNotifyUrl &&
      config.alipayReturnUrl
  );
}

export async function createWechatNativeOrder(
  config: ApiConfig,
  input: {
    outTradeNo: string;
    description: string;
    amountCents: number;
  },
  fetchImpl: typeof fetch = fetch
): Promise<{ codeUrl: string }> {
  if (!isWechatPayConfigured(config)) {
    throw new Error("WeChat Pay is not configured.");
  }

  const body = JSON.stringify({
    appid: config.wechatPayAppId,
    mchid: config.wechatPayMchId,
    description: input.description.slice(0, 127),
    out_trade_no: input.outTradeNo,
    notify_url: config.wechatPayNotifyUrl,
    amount: {
      total: input.amountCents,
      currency: "CNY"
    }
  });
  const path = "/v3/pay/transactions/native";
  const endpoint = `https://api.mch.weixin.qq.com${path}`;
  const timestamp = Math.floor(Date.now() / 1000).toString();
  const nonce = randomUUID().replaceAll("-", "");
  const privateKey = await loadWechatPrivateKey(config);
  const signature = signWechatRequest({
    method: "POST",
    path,
    timestamp,
    nonce,
    body,
    privateKey
  });

  const response = await fetchImpl(endpoint, {
    method: "POST",
    headers: {
      authorization: [
        'WECHATPAY2-SHA256-RSA2048',
        `mchid="${config.wechatPayMchId}"`,
        `nonce_str="${nonce}"`,
        `signature="${signature}"`,
        `timestamp="${timestamp}"`,
        `serial_no="${config.wechatPayMerchantSerialNo}"`
      ].join(","),
      accept: "application/json",
      "content-type": "application/json"
    },
    body
  });
  const responseText = await response.text();
  const responseBody = safeJson(responseText);

  if (!response.ok) {
    throw new Error(`WeChat Pay native order failed with ${response.status}: ${responseText.slice(0, 300)}`);
  }

  const codeUrl = (responseBody as { code_url?: unknown } | undefined)?.code_url;
  if (typeof codeUrl !== "string" || !codeUrl) {
    throw new Error("WeChat Pay native order did not return code_url.");
  }

  return { codeUrl };
}

export function createAlipayPagePayUrl(
  config: ApiConfig,
  input: {
    outTradeNo: string;
    subject: string;
    amountCents: number;
  }
): string {
  if (!isAlipayConfigured(config)) {
    throw new Error("Alipay is not configured.");
  }

  const params: Record<string, string> = {
    app_id: config.alipayAppId!,
    method: "alipay.trade.page.pay",
    charset: "utf-8",
    sign_type: "RSA2",
    timestamp: formatAlipayTimestamp(new Date()),
    version: "1.0",
    notify_url: config.alipayNotifyUrl!,
    return_url: config.alipayReturnUrl!,
    biz_content: JSON.stringify({
      out_trade_no: input.outTradeNo,
      product_code: "FAST_INSTANT_TRADE_PAY",
      total_amount: (input.amountCents / 100).toFixed(2),
      subject: input.subject.slice(0, 128)
    })
  };
  const signContent = buildAlipaySignContent(params);
  params.sign = signRsaSha256(signContent, normalizeRsaPrivateKey(config.alipayPrivateKey!));

  const query = new URLSearchParams(params);
  return `${config.alipayGatewayUrl}?${query.toString()}`;
}

export function verifyAlipayNotification(config: ApiConfig, params: Record<string, string>): boolean {
  if (!config.alipayPublicKey) {
    return false;
  }

  const sign = params.sign;
  if (!sign) {
    return false;
  }

  const content = buildAlipaySignContent(
    Object.fromEntries(
      Object.entries(params).filter(([key]) => key !== "sign" && key !== "sign_type")
    )
  );
  const verifier = createVerify("RSA-SHA256");
  verifier.update(content);
  verifier.end();

  try {
    return verifier.verify(normalizeRsaPublicKey(config.alipayPublicKey), sign, "base64");
  } catch {
    return false;
  }
}

function signWechatRequest(input: {
  method: "POST";
  path: string;
  timestamp: string;
  nonce: string;
  body: string;
  privateKey: string;
}): string {
  const message = `${input.method}\n${input.path}\n${input.timestamp}\n${input.nonce}\n${input.body}\n`;
  return signRsaSha256(message, input.privateKey);
}

function signRsaSha256(content: string, privateKey: string): string {
  const signer = createSign("RSA-SHA256");
  signer.update(content);
  signer.end();
  return signer.sign(privateKey, "base64");
}

async function loadWechatPrivateKey(config: ApiConfig): Promise<string> {
  if (config.wechatPayPrivateKey) {
    return normalizeRsaPrivateKey(config.wechatPayPrivateKey);
  }

  if (!config.wechatPayPrivateKeyPath) {
    throw new Error("WeChat Pay merchant private key is missing.");
  }

  return readFile(config.wechatPayPrivateKeyPath, "utf8");
}

function normalizeRsaPrivateKey(value: string): string {
  if (value.includes("BEGIN")) {
    return value.replace(/\\n/g, "\n");
  }

  const body = value.match(/.{1,64}/g)?.join("\n") ?? value;
  return `-----BEGIN PRIVATE KEY-----\n${body}\n-----END PRIVATE KEY-----`;
}

function normalizeRsaPublicKey(value: string): string {
  if (value.includes("BEGIN")) {
    return value.replace(/\\n/g, "\n");
  }

  const body = value.match(/.{1,64}/g)?.join("\n") ?? value;
  return `-----BEGIN PUBLIC KEY-----\n${body}\n-----END PUBLIC KEY-----`;
}

function buildAlipaySignContent(params: Record<string, string>): string {
  return Object.entries(params)
    .filter(([, value]) => value !== "")
    .sort(([left], [right]) => left.localeCompare(right))
    .map(([key, value]) => `${key}=${value}`)
    .join("&");
}

function formatAlipayTimestamp(date: Date): string {
  const pad = (value: number) => String(value).padStart(2, "0");
  return [
    date.getFullYear(),
    "-",
    pad(date.getMonth() + 1),
    "-",
    pad(date.getDate()),
    " ",
    pad(date.getHours()),
    ":",
    pad(date.getMinutes()),
    ":",
    pad(date.getSeconds())
  ].join("");
}

function safeJson(value: string): unknown | undefined {
  try {
    return JSON.parse(value) as unknown;
  } catch {
    return undefined;
  }
}
