import { createSign } from "node:crypto";
import { readFile, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { provisionSmokePlatformAccount } from "./dashboard-smoke-account.mjs";

const DEFAULT_KEYS_PATH = ".private/local-payment-keys.json";

function assertOk(result, label) {
  if (!result.response.ok) {
    throw new Error(`${label} failed with ${result.response.status}`);
  }
}

function normalizeRsaPrivateKey(value) {
  if (value.includes("BEGIN")) {
    return value.replace(/\\n/g, "\n");
  }

  const body = value.match(/.{1,64}/g)?.join("\n") ?? value;
  return `-----BEGIN PRIVATE KEY-----\n${body}\n-----END PRIVATE KEY-----`;
}

function buildAlipaySignContent(params) {
  return Object.entries(params)
    .filter(([, value]) => value !== "")
    .sort(([left], [right]) => left.localeCompare(right))
    .map(([key, value]) => `${key}=${value}`)
    .join("&");
}

function signAlipayNotification(params, privateKey) {
  const signer = createSign("RSA-SHA256");
  signer.update(buildAlipaySignContent(params));
  signer.end();
  return signer.sign(normalizeRsaPrivateKey(privateKey), "base64");
}

async function loadPaymentKeys(path) {
  const raw = await readFile(path, "utf8");
  const keys = JSON.parse(raw);
  if (!keys.privateKeyBase64 || !keys.publicKeyBase64) {
    throw new Error(`${path} must include privateKeyBase64 and publicKeyBase64.`);
  }
  return keys;
}

export function createBillingCheckoutSmokeRunner(options = {}) {
  const apiUrl = options.apiUrl ?? process.env.LINGBASE_PUBLIC_API_URL ?? "http://localhost:4300";
  const controlPlaneToken = options.controlPlaneToken ?? process.env.LINGBASE_CONTROL_PLANE_TOKEN;
  const fetchImpl = options.fetchImpl ?? fetch;
  const log = options.log ?? console.log;
  const now = options.now ?? Date.now;
  const keysPath = options.keysPath ?? process.env.BILLING_SMOKE_KEYS_PATH ?? DEFAULT_KEYS_PATH;
  const outputPath = options.outputPath ?? process.env.BILLING_SMOKE_OUTPUT;

  async function request(path, init) {
    const response = await fetchImpl(`${apiUrl}${path}`, {
      ...init,
      headers: {
        "content-type": "application/json",
        ...(controlPlaneToken ? { "x-lingbase-control-plane-token": controlPlaneToken } : {}),
        ...init?.headers
      }
    });
    const text = await response.text();
    const contentType = response.headers.get("content-type") ?? "";
    const body = text && contentType.includes("application/json") ? JSON.parse(text) : text;
    return { response, body };
  }

  async function run() {
    const keys = await loadPaymentKeys(keysPath);

    const runtime = await request("/v0/runtime/status");
    assertOk(runtime, "Runtime status");

    if (!runtime.body.data.billing.alipayConfigured) {
      throw new Error(
        `Expected Alipay to be configured. Restart the API with ALIPAY_APP_ID, ALIPAY_PRIVATE_KEY, ALIPAY_PUBLIC_KEY, ALIPAY_NOTIFY_URL, and ALIPAY_RETURN_URL before running this smoke.`
      );
    }

    const email = `billing-smoke-${now()}@lingbase.local`;
    const password = "lingbase123";
    const account = await provisionSmokePlatformAccount({
      apiUrl,
      email,
      password,
      controlPlaneToken
    });

    const signin = await request("/v0/platform/signin", {
      method: "POST",
      body: JSON.stringify({ email, password })
    });
    assertOk(signin, "Platform signin");

    const platformHeaders = {
      "x-basevora-platform-token": signin.body.data.accessToken
    };
    const packages = await request("/v0/billing/packages");
    assertOk(packages, "Billing packages");
    const billingPackage = packages.body.data.find((item) => item.id === "team_trial_30d") ?? packages.body.data[0];
    if (!billingPackage) {
      throw new Error("No billing package is available for checkout smoke.");
    }

    const checkout = await request("/v0/billing/checkout", {
      method: "POST",
      headers: platformHeaders,
      body: JSON.stringify({ provider: "alipay", packageId: billingPackage.id })
    });
    assertOk(checkout, "Alipay checkout");

    const order = checkout.body.data.order;
    const payment = checkout.body.data.payment;
    if (payment.provider !== "alipay" || payment.mode !== "redirect" || !payment.paymentUrl) {
      throw new Error("Alipay checkout did not return a redirect payment URL.");
    }

    const paymentUrl = new URL(payment.paymentUrl);
    if (paymentUrl.searchParams.get("method") !== "alipay.trade.page.pay") {
      throw new Error("Alipay payment URL did not target alipay.trade.page.pay.");
    }
    if (!paymentUrl.searchParams.get("sign")) {
      throw new Error("Alipay payment URL is missing a signature.");
    }
    if (!paymentUrl.searchParams.get("biz_content")?.includes(order.outTradeNo)) {
      throw new Error("Alipay payment URL does not include the created order trade number.");
    }

    const pendingOrders = await request("/v0/billing/orders?limit=5", {
      headers: platformHeaders
    });
    assertOk(pendingOrders, "Billing order list before callback");
    const pendingOrder = pendingOrders.body.data.find((item) => item.id === order.id);
    if (!pendingOrder || pendingOrder.status !== "pending" || !pendingOrder.paymentUrl) {
      throw new Error("Pending billing order was not recorded after checkout.");
    }

    const notifyParams = {
      app_id: paymentUrl.searchParams.get("app_id") ?? "basevora_local_alipay",
      charset: "utf-8",
      out_trade_no: order.outTradeNo,
      total_amount: (order.amountCents / 100).toFixed(2),
      trade_no: `trade_${now()}`,
      trade_status: "TRADE_SUCCESS",
      version: "1.0"
    };
    notifyParams.sign = signAlipayNotification(notifyParams, keys.privateKeyBase64);
    notifyParams.sign_type = "RSA2";

    const callback = await request("/v0/billing/webhooks/alipay", {
      method: "POST",
      body: JSON.stringify(notifyParams)
    });
    if (!callback.response.ok || callback.body !== "success") {
      throw new Error(`Alipay callback failed with ${callback.response.status}: ${callback.body}`);
    }

    const paidOrders = await request("/v0/billing/orders?limit=5", {
      headers: platformHeaders
    });
    assertOk(paidOrders, "Billing order list after callback");
    const paidOrder = paidOrders.body.data.find((item) => item.id === order.id);
    if (!paidOrder || paidOrder.status !== "paid" || paidOrder.providerTradeNo !== notifyParams.trade_no || !paidOrder.paidAt) {
      throw new Error("Billing order was not marked paid after signed Alipay callback.");
    }

    const result = {
      ok: true,
      apiUrl,
      accountEmail: email,
      packageId: billingPackage.id,
      orderId: order.id,
      outTradeNo: order.outTradeNo,
      amountCents: order.amountCents,
      paymentUrlSigned: Boolean(paymentUrl.searchParams.get("sign")),
      callbackAccepted: true,
      finalStatus: paidOrder.status,
      accountProvisioningMode: account.mode,
      providerTradeNo: paidOrder.providerTradeNo
    };

    if (outputPath) {
      await writeFile(outputPath, `${JSON.stringify(result, null, 2)}\n`);
    }

    log("Billing checkout smoke passed.");
    log(JSON.stringify(result, null, 2));
  }

  return { request, run };
}

export async function main(options) {
  await createBillingCheckoutSmokeRunner(options).run();
}

function isMainModule() {
  return process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url);
}

if (isMainModule()) {
  await main();
}
