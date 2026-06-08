import { createHmac } from "node:crypto";
import { createServer } from "node:http";
import { writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";

const DEFAULT_WEBHOOK_PORT = 4302;
const DEFAULT_WEBHOOK_SECRET = "local_auth_delivery_webhook_secret";

function assertOk(result, label) {
  if (!result.response.ok) {
    throw new Error(`${label} failed with ${result.response.status}`);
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

function createWebhookReceiver(options = {}) {
  const port = options.port ?? DEFAULT_WEBHOOK_PORT;
  const secret = options.secret ?? DEFAULT_WEBHOOK_SECRET;
  const events = [];
  const waiters = [];

  const server = createServer(async (request, response) => {
    if (request.method !== "POST" || request.url !== "/auth-delivery") {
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
    url: `http://localhost:${port}/auth-delivery`,
    waitFor
  };
}

export function createAuthDeliveryWebhookSmokeRunner(options = {}) {
  const apiUrl = options.apiUrl ?? process.env.LINGBASE_PUBLIC_API_URL ?? "http://localhost:4300";
  const controlPlaneToken = options.controlPlaneToken ?? process.env.LINGBASE_CONTROL_PLANE_TOKEN;
  const fetchImpl = options.fetchImpl ?? fetch;
  const log = options.log ?? console.log;
  const now = options.now ?? Date.now;
  const webhookPort = options.webhookPort ?? Number(process.env.AUTH_DELIVERY_WEBHOOK_SMOKE_PORT ?? DEFAULT_WEBHOOK_PORT);
  const webhookSecret = options.webhookSecret ?? process.env.AUTH_DELIVERY_WEBHOOK_SECRET ?? DEFAULT_WEBHOOK_SECRET;
  const outputPath = options.outputPath ?? process.env.AUTH_DELIVERY_WEBHOOK_SMOKE_OUTPUT;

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
    const receiver = createWebhookReceiver({ port: webhookPort, secret: webhookSecret });
    await receiver.listen();

    try {
      const runtime = await request("/v0/runtime/status");
      assertOk(runtime, "Runtime status");

      if (runtime.body.data.auth.deliveryProvider !== "webhook") {
        throw new Error(
          `Expected AUTH_DELIVERY_PROVIDER=webhook, got ${runtime.body.data.auth.deliveryProvider}. Restart the API with webhook delivery before running this smoke.`
        );
      }

      if (!runtime.body.data.auth.deliveryWebhookConfigured) {
        throw new Error("Expected AUTH_DELIVERY_WEBHOOK_URL to be configured before running this smoke.");
      }

      if (runtime.body.data.auth.returnTestTokens) {
        throw new Error("Expected AUTH_RETURN_TEST_TOKENS=false so auth tokens are delivered only through webhook.");
      }

      const projectName = `Auth Webhook Smoke ${now()}`;
      const created = await request("/v0/projects", {
        method: "POST",
        body: JSON.stringify({ name: projectName, region: "local" })
      });
      assertOk(created, "Project create");

      const project = created.body.data;
      const key = await request(`/v0/projects/${project.id}/api-keys`, {
        method: "POST",
        body: JSON.stringify({ name: "Auth webhook smoke key" })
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

      const email = `auth-webhook-${now()}@lingbase.local`;
      const session = await request(`/v0/projects/${project.id}/auth/signup`, {
        method: "POST",
        body: JSON.stringify({
          email,
          password: "lingbase123"
        })
      });
      assertOk(session, "Auth signup");

      const emailVerification = await request(`/v0/projects/${project.id}/auth/email-verification/request`, {
        method: "POST",
        body: JSON.stringify({ email })
      });
      assertOk(emailVerification, "Auth email verification request");
      if (emailVerification.body.data?.verificationToken) {
        throw new Error("Email verification token leaked in API response while AUTH_RETURN_TEST_TOKENS=false.");
      }

      const verificationEvent = await receiver.waitFor(
        (received) =>
          received.signatureValid &&
          received.event.type === "email_verification" &&
          received.event.projectId === project.id &&
          received.event.email === email,
        "email verification webhook"
      );

      const emailVerified = await request(`/v0/projects/${project.id}/auth/email-verification/confirm`, {
        method: "POST",
        body: JSON.stringify({ verificationToken: verificationEvent.event.token })
      });
      assertOk(emailVerified, "Auth email verification confirm with webhook token");

      const passwordReset = await request(`/v0/projects/${project.id}/auth/password-reset/request`, {
        method: "POST",
        body: JSON.stringify({ email })
      });
      assertOk(passwordReset, "Auth password reset request");
      if (passwordReset.body.data?.resetToken) {
        throw new Error("Password reset token leaked in API response while AUTH_RETURN_TEST_TOKENS=false.");
      }

      const resetEvent = await receiver.waitFor(
        (received) =>
          received.signatureValid &&
          received.event.type === "password_reset" &&
          received.event.projectId === project.id &&
          received.event.email === email,
        "password reset webhook"
      );

      const resetConfirmed = await request(`/v0/projects/${project.id}/auth/password-reset/confirm`, {
        method: "POST",
        body: JSON.stringify({
          resetToken: resetEvent.event.token,
          password: "lingbase456"
        })
      });
      assertOk(resetConfirmed, "Auth password reset confirm with webhook token");

      const resetSignIn = await request(`/v0/projects/${project.id}/auth/signin`, {
        method: "POST",
        body: JSON.stringify({
          email,
          password: "lingbase456"
        })
      });
      assertOk(resetSignIn, "Auth signin after webhook password reset");

      const result = {
        ok: true,
        apiUrl,
        webhookUrl: receiver.url,
        projectId: project.id,
        email,
        events: receiver.events.map((received) => ({
          type: received.event.type,
          eventId: received.event.eventId,
          projectId: received.event.projectId,
          email: received.event.email,
          signatureValid: received.signatureValid,
          tokenDelivered: Boolean(received.event.token)
        }))
      };

      if (outputPath) {
        await writeFile(outputPath, `${JSON.stringify(result, null, 2)}\n`);
      }

      log("Auth delivery webhook smoke passed.");
      log(JSON.stringify(result, null, 2));
    } finally {
      await receiver.close();
    }
  }

  return { request, run };
}

export async function main(options) {
  await createAuthDeliveryWebhookSmokeRunner(options).run();
}

function isMainModule() {
  return process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url);
}

if (isMainModule()) {
  await main();
}
