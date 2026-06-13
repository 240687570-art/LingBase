import { createServer } from "node:http";
import { writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { provisionSmokePlatformAccount } from "./dashboard-smoke-account.mjs";

function assertOk(result, label) {
  if (!result.response.ok) {
    throw new Error(`${label} failed with ${result.response.status}: ${JSON.stringify(result.body)}`);
  }
}

function now() {
  return Date.now();
}

function isSafeMockBaseUrl(value) {
  try {
    const parsed = new URL(value);
    return ["localhost", "127.0.0.1", "host.docker.internal"].includes(parsed.hostname);
  } catch {
    return false;
  }
}

async function readRequestBody(request) {
  const chunks = [];
  for await (const chunk of request) {
    chunks.push(chunk);
  }
  return Buffer.concat(chunks).toString("utf8");
}

async function startWechatPayMock({ port }) {
  const requests = [];
  const server = createServer(async (request, response) => {
    const bodyText = await readRequestBody(request);
    const authorization = request.headers.authorization ?? "";
    const body = bodyText ? JSON.parse(bodyText) : {};
    requests.push({
      method: request.method,
      url: request.url,
      authorization,
      body
    });

    if (request.method !== "POST" || request.url !== "/v3/pay/transactions/native") {
      response.writeHead(404, { "content-type": "application/json" });
      response.end(JSON.stringify({ code: "NOT_FOUND" }));
      return;
    }

    if (!authorization.includes("WECHATPAY2-SHA256-RSA2048")) {
      response.writeHead(401, { "content-type": "application/json" });
      response.end(JSON.stringify({ code: "MISSING_SIGNATURE" }));
      return;
    }

    response.writeHead(200, { "content-type": "application/json" });
    response.end(JSON.stringify({ code_url: `weixin://wxpay/bizpayurl?pr=lingbase_mock_${now()}` }));
  });

  await new Promise((resolveListen, rejectListen) => {
    server.once("error", rejectListen);
    server.listen(port, "0.0.0.0", () => {
      server.off("error", rejectListen);
      resolveListen();
    });
  });

  return {
    requests,
    close: () => new Promise((resolveClose, rejectClose) => {
      server.close((error) => {
        if (error) {
          rejectClose(error);
          return;
        }
        resolveClose();
      });
    })
  };
}

export function createWechatPayCheckoutSmokeRunner(options = {}) {
  const apiUrl = options.apiUrl ?? process.env.LINGBASE_PUBLIC_API_URL ?? "http://localhost:4300";
  const controlPlaneToken = options.controlPlaneToken ?? process.env.LINGBASE_CONTROL_PLANE_TOKEN;
  const mockPort = Number(options.mockPort ?? process.env.WECHAT_PAY_MOCK_PORT ?? 4305);
  const expectedApiBaseUrl = options.expectedApiBaseUrl ?? process.env.WECHAT_PAY_API_BASE_URL;
  const fetchImpl = options.fetchImpl ?? fetch;
  const log = options.log ?? console.log;
  const outputPath = options.outputPath ?? process.env.WECHAT_PAY_SMOKE_OUTPUT;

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
    if (!expectedApiBaseUrl || !isSafeMockBaseUrl(expectedApiBaseUrl)) {
      throw new Error(
        "WECHAT_PAY_API_BASE_URL must point to localhost, 127.0.0.1, or host.docker.internal before running this mock smoke."
      );
    }

    const mock = await startWechatPayMock({ port: mockPort });
    try {
      const runtime = await request("/v0/runtime/status");
      assertOk(runtime, "Runtime status");
      if (!runtime.body.data.billing.wechatPayConfigured) {
        throw new Error("Expected WeChat Pay to be configured before running this smoke.");
      }
      if (!runtime.body.data.billing.wechatPayApiBaseUrlOverridden) {
        throw new Error("Expected API runtime to use an overridden WeChat Pay API base URL.");
      }

      const email = `wechat-pay-smoke-${now()}@lingbase.local`;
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
        throw new Error("No billing package is available for WeChat Pay checkout smoke.");
      }

      const checkout = await request("/v0/billing/checkout", {
        method: "POST",
        headers: platformHeaders,
        body: JSON.stringify({ provider: "wechat", packageId: billingPackage.id })
      });
      assertOk(checkout, "WeChat Pay checkout");

      if (mock.requests.length !== 1) {
        throw new Error(`Expected the mock WeChat Pay API to receive exactly one request; received ${mock.requests.length}.`);
      }

      const mockRequest = mock.requests[0];
      const payment = checkout.body.data.payment;
      const order = checkout.body.data.order;
      if (payment.provider !== "wechat" || payment.mode !== "native_qr" || !payment.codeUrl) {
        throw new Error("WeChat Pay checkout did not return a Native QR code URL.");
      }
      if (order.provider !== "wechat" || order.status !== "pending" || order.codeUrl !== payment.codeUrl) {
        throw new Error("WeChat Pay checkout order was not recorded as a pending QR order.");
      }
      if (mockRequest.body.out_trade_no !== order.outTradeNo) {
        throw new Error("Mock WeChat Pay request does not match the created order trade number.");
      }
      if (mockRequest.body.amount?.total !== order.amountCents) {
        throw new Error("Mock WeChat Pay request amount does not match the billing order.");
      }

      const orders = await request("/v0/billing/orders?limit=5", {
        headers: platformHeaders
      });
      assertOk(orders, "Billing order list");
      const listedOrder = orders.body.data.find((item) => item.id === order.id);
      if (!listedOrder || listedOrder.codeUrl !== payment.codeUrl || listedOrder.status !== "pending") {
        throw new Error("WeChat Pay order was not visible in the billing order list.");
      }

      const result = {
        ok: true,
        apiUrl,
        accountEmail: email,
        packageId: billingPackage.id,
        orderId: order.id,
        outTradeNo: order.outTradeNo,
        amountCents: order.amountCents,
        mockRequestReceived: true,
        mockRequestSigned: mockRequest.authorization.includes("WECHATPAY2-SHA256-RSA2048"),
        codeUrlRecorded: true,
        finalStatus: listedOrder.status,
        accountProvisioningMode: account.mode
      };

      if (outputPath) {
        await writeFile(outputPath, `${JSON.stringify(result, null, 2)}\n`);
      }

      log("WeChat Pay checkout mock smoke passed.");
      log(JSON.stringify(result, null, 2));
    } finally {
      await mock.close();
    }
  }

  return { request, run };
}

export async function main(options) {
  await createWechatPayCheckoutSmokeRunner(options).run();
}

function isMainModule() {
  return process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url);
}

if (isMainModule()) {
  await main();
}
