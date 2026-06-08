import { createHmac } from "node:crypto";
import { createServer } from "node:http";
import { writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";

const DEFAULT_WEBHOOK_PORT = 4304;
const DEFAULT_WEBHOOK_SECRET = "local_sms_webhook_secret";
const DEFAULT_PHONE_NUMBER = "13812345678";

function assertOk(result, label) {
  if (!result.response.ok) {
    throw new Error(`${label} failed with ${result.response.status}: ${JSON.stringify(result.body)}`);
  }
}

function readBody(request) {
  return new Promise((resolveBody, reject) => {
    const chunks = [];
    request.on("data", (chunk) => chunks.push(chunk));
    request.on("end", () => resolveBody(Buffer.concat(chunks).toString("utf8")));
    request.on("error", reject);
  });
}

function expectedSignature(secret, body) {
  return `sha256=${createHmac("sha256", secret).update(body).digest("hex")}`;
}

function createSmsWebhookReceiver(options = {}) {
  const port = options.port ?? DEFAULT_WEBHOOK_PORT;
  const secret = options.secret ?? DEFAULT_WEBHOOK_SECRET;
  const events = [];
  const waiters = [];

  const server = createServer(async (request, response) => {
    if (request.method !== "POST" || request.url !== "/sms") {
      response.writeHead(404).end();
      return;
    }

    try {
      const rawBody = await readBody(request);
      const signature = request.headers["x-lingbase-signature"];
      const expected = expectedSignature(secret, rawBody);
      const event = JSON.parse(rawBody);
      const received = {
        event,
        rawBody,
        signature,
        signatureValid: signature === expected
      };
      events.push(received);

      for (const waiter of [...waiters]) {
        if (waiter.predicate(received)) {
          waiter.resolve(received);
          waiters.splice(waiters.indexOf(waiter), 1);
        }
      }

      if (!received.signatureValid) {
        response.writeHead(401, { "content-type": "application/json" }).end(JSON.stringify({ error: "invalid signature" }));
        return;
      }

      response.writeHead(204).end();
    } catch (error) {
      response.writeHead(500, { "content-type": "application/json" }).end(JSON.stringify({ error: String(error) }));
    }
  });

  function listen() {
    return new Promise((resolveListen, reject) => {
      server.once("error", reject);
      server.listen(port, () => {
        server.off("error", reject);
        resolveListen();
      });
    });
  }

  function close() {
    return new Promise((resolveClose, reject) => {
      server.close((error) => (error ? reject(error) : resolveClose()));
    });
  }

  function waitFor(predicate, label, timeoutMs = 10_000) {
    const existing = events.find(predicate);
    if (existing) {
      return Promise.resolve(existing);
    }

    return new Promise((resolveWait, reject) => {
      const waiter = {
        predicate,
        resolve: (event) => {
          clearTimeout(timer);
          resolveWait(event);
        }
      };
      const timer = setTimeout(() => {
        waiters.splice(waiters.indexOf(waiter), 1);
        reject(new Error(`Timed out waiting for ${label}.`));
      }, timeoutMs);
      waiters.push(waiter);
    });
  }

  return {
    close,
    events,
    listen,
    url: `http://localhost:${port}/sms`,
    waitFor
  };
}

export function createSmsWebhookSmokeRunner(options = {}) {
  const apiUrl = options.apiUrl ?? process.env.LINGBASE_PUBLIC_API_URL ?? "http://localhost:4300";
  const controlPlaneToken = options.controlPlaneToken ?? process.env.LINGBASE_CONTROL_PLANE_TOKEN;
  const fetchImpl = options.fetchImpl ?? fetch;
  const log = options.log ?? console.log;
  const now = options.now ?? Date.now;
  const webhookPort = options.webhookPort ?? Number(process.env.SMS_WEBHOOK_SMOKE_PORT ?? DEFAULT_WEBHOOK_PORT);
  const webhookSecret = options.webhookSecret ?? process.env.SMS_WEBHOOK_SECRET ?? DEFAULT_WEBHOOK_SECRET;
  const phoneNumber = options.phoneNumber ?? process.env.SMS_WEBHOOK_SMOKE_PHONE ?? DEFAULT_PHONE_NUMBER;
  const outputPath = options.outputPath ?? process.env.SMS_WEBHOOK_SMOKE_OUTPUT;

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
    const body = text ? JSON.parse(text) : undefined;
    return { response, body };
  }

  async function run() {
    const receiver = createSmsWebhookReceiver({ port: webhookPort, secret: webhookSecret });
    await receiver.listen();

    try {
      const runtime = await request("/v0/runtime/status");
      assertOk(runtime, "Runtime status");

      if (runtime.body.data.sms.provider !== "webhook") {
        throw new Error(`Expected SMS_PROVIDER=webhook, got ${runtime.body.data.sms.provider}.`);
      }

      if (!runtime.body.data.sms.configured || !runtime.body.data.sms.webhookConfigured) {
        throw new Error("Expected SMS_WEBHOOK_URL to be configured before running this smoke.");
      }

      if (runtime.body.data.auth.returnTestTokens) {
        throw new Error("Expected AUTH_RETURN_TEST_TOKENS=false so phone codes are delivered only through SMS.");
      }

      const testDelivery = await request("/v0/notifications/sms/test", {
        method: "POST",
        body: JSON.stringify({
          phoneNumber,
          templateParams: ["000000"],
          sessionContext: "sms-webhook-smoke:test"
        })
      });
      assertOk(testDelivery, "SMS test delivery");

      const testEvent = await receiver.waitFor(
        (received) =>
          received.signatureValid &&
          received.event.type === "sms_template" &&
          received.event.sessionContext === "sms-webhook-smoke:test",
        "control-plane SMS test webhook"
      );

      const created = await request("/v0/projects", {
        method: "POST",
        body: JSON.stringify({ name: `SMS Webhook Smoke ${now()}`, region: "local" })
      });
      assertOk(created, "Project create");

      const project = created.body.data;
      const key = await request(`/v0/projects/${project.id}/api-keys`, {
        method: "POST",
        body: JSON.stringify({ name: "SMS webhook smoke key" })
      });
      assertOk(key, "API key create");

      const authHeaders = {
        authorization: `Bearer ${key.body.data.rawKey}`
      };

      const updatedAuthConfig = await request(`/v0/projects/${project.id}/auth/config`, {
        method: "PATCH",
        headers: authHeaders,
        body: JSON.stringify({
          emailPasswordEnabled: true,
          signUpEnabled: true,
          sessionTtlSeconds: 3600,
          maxActiveSessionsPerUser: 5
        })
      });
      assertOk(updatedAuthConfig, "Auth config update");

      const phoneRequest = await request(`/v0/projects/${project.id}/auth/phone-code/request`, {
        method: "POST",
        body: JSON.stringify({ phoneNumber })
      });
      assertOk(phoneRequest, "Phone verification request");
      if (phoneRequest.body.data?.verificationCode) {
        throw new Error("Phone verification code leaked in API response while AUTH_RETURN_TEST_TOKENS=false.");
      }

      const codeEvent = await receiver.waitFor(
        (received) =>
          received.signatureValid &&
          received.event.type === "sms_template" &&
          received.event.sessionContext === `auth-phone:${project.id}` &&
          received.event.templateParams?.[0],
        "phone verification SMS webhook"
      );

      const verificationCode = codeEvent.event.templateParams[0];
      const session = await request(`/v0/projects/${project.id}/auth/phone-code/confirm`, {
        method: "POST",
        body: JSON.stringify({
          phoneNumber,
          code: verificationCode
        })
      });
      assertOk(session, "Phone verification confirm with webhook code");

      if (!session.body.data?.accessToken || session.body.data.user?.phoneNumber !== codeEvent.event.phoneNumber) {
        throw new Error("Phone verification confirm did not create a signed-in phone user.");
      }

      const result = {
        ok: true,
        apiUrl,
        webhookUrl: receiver.url,
        projectId: project.id,
        phoneNumber: codeEvent.event.phoneNumber,
        testDeliveryRequestId: testDelivery.body.data.requestId,
        phoneDeliveryRequestId: codeEvent.event.eventId,
        sessionUserId: session.body.data.user.id,
        events: receiver.events.map((received) => ({
          type: received.event.type,
          eventId: received.event.eventId,
          phoneNumber: received.event.phoneNumber,
          sessionContext: received.event.sessionContext,
          signatureValid: received.signatureValid,
          codeDelivered: Boolean(received.event.templateParams?.[0])
        }))
      };

      if (outputPath) {
        await writeFile(outputPath, `${JSON.stringify(result, null, 2)}\n`);
      }

      log("SMS webhook smoke passed.");
      log(JSON.stringify(result, null, 2));
    } finally {
      await receiver.close();
    }
  }

  return { request, run };
}

export async function main(options) {
  await createSmsWebhookSmokeRunner(options).run();
}

function isMainModule() {
  return process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url);
}

if (isMainModule()) {
  await main();
}
