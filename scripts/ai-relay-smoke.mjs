import { createServer } from "node:http";
import { writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";

const DEFAULT_UPSTREAM_PORT = 4303;
const DEFAULT_UPSTREAM_API_KEY = "local_ai_relay_key";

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

export function createMockAiUpstream(options = {}) {
  const port = options.port ?? DEFAULT_UPSTREAM_PORT;
  const expectedApiKey = options.expectedApiKey ?? DEFAULT_UPSTREAM_API_KEY;
  const requests = [];

  const server = createServer(async (request, response) => {
    if (request.method !== "POST" || request.url !== "/v1/chat/completions") {
      response.writeHead(404).end();
      return;
    }

    const rawBody = await readBody(request);
    const body = rawBody ? JSON.parse(rawBody) : {};
    const received = {
      body,
      method: request.method,
      path: request.url,
      upstreamApiKey: request.headers["x-api-key"],
      upstreamApiKeyValid: request.headers["x-api-key"] === expectedApiKey
    };
    requests.push(received);

    if (!received.upstreamApiKeyValid) {
      response
        .writeHead(401, { "content-type": "application/json" })
        .end(JSON.stringify({ error: "invalid upstream api key" }));
      return;
    }

    response
      .writeHead(200, { "content-type": "application/json" })
      .end(
        JSON.stringify({
          id: "chatcmpl_basevora_smoke",
          object: "chat.completion",
          created: Math.floor(Date.now() / 1000),
          model: body.model ?? "basevora-smoke-model",
          choices: [
            {
              index: 0,
              message: {
                role: "assistant",
                content: "Basevora AI relay smoke passed."
              },
              finish_reason: "stop"
            }
          ],
          usage: {
            prompt_tokens: 7,
            completion_tokens: 5,
            total_tokens: 12
          }
        })
      );
  });

  function listen() {
    return new Promise((resolveListen, reject) => {
      server.once("error", reject);
      server.listen(port, "0.0.0.0", () => {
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

  return {
    close,
    listen,
    requests,
    baseUrl: `http://localhost:${port}/v1`
  };
}

export function createAiRelaySmokeRunner(options = {}) {
  const apiUrl = options.apiUrl ?? process.env.LINGBASE_PUBLIC_API_URL ?? "http://localhost:4300";
  const controlPlaneToken = options.controlPlaneToken ?? process.env.LINGBASE_CONTROL_PLANE_TOKEN;
  const fetchImpl = options.fetchImpl ?? fetch;
  const log = options.log ?? console.log;
  const now = options.now ?? Date.now;
  const upstreamPort = options.upstreamPort ?? Number(process.env.AI_RELAY_SMOKE_PORT ?? DEFAULT_UPSTREAM_PORT);
  const upstreamApiKey = options.upstreamApiKey ?? process.env.AI_RELAY_API_KEY ?? DEFAULT_UPSTREAM_API_KEY;
  const outputPath = options.outputPath ?? process.env.AI_RELAY_SMOKE_OUTPUT;
  const useExistingUpstream =
    options.useExistingUpstream ?? process.env.AI_RELAY_SMOKE_USE_EXISTING_UPSTREAM === "1";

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
    const upstream = useExistingUpstream
      ? {
          baseUrl: `http://localhost:${upstreamPort}/v1`,
          close: async () => undefined,
          listen: async () => undefined,
          requests: []
        }
      : createMockAiUpstream({ port: upstreamPort, expectedApiKey: upstreamApiKey });
    await upstream.listen();

    try {
      const runtime = await request("/v0/runtime/status");
      assertOk(runtime, "Runtime status");

      if (!runtime.body.data.aiRelay.configured) {
        throw new Error(
          `Expected AI relay to be configured. Restart the API with AI_RELAY_PROVIDER=tokenai, AI_RELAY_BASE_URL=${upstream.baseUrl}, and AI_RELAY_API_KEY before running this smoke.`
        );
      }

      if (runtime.body.data.aiRelay.provider !== "tokenai") {
        throw new Error(`Expected AI_RELAY_PROVIDER=tokenai, got ${runtime.body.data.aiRelay.provider}.`);
      }

      const created = await request("/v0/projects", {
        method: "POST",
        body: JSON.stringify({ name: `AI Relay Smoke ${now()}`, region: "local" })
      });
      assertOk(created, "Project create");

      const project = created.body.data;
      const key = await request(`/v0/projects/${project.id}/api-keys`, {
        method: "POST",
        body: JSON.stringify({ name: "AI relay smoke key" })
      });
      assertOk(key, "API key create");

      const apiKey = key.body.data.rawKey;
      const chat = await request(`/v0/projects/${project.id}/ai/chat/completions`, {
        method: "POST",
        headers: {
          authorization: `Bearer ${apiKey}`
        },
        body: JSON.stringify({
          model: "basevora-smoke-model",
          messages: [{ role: "user", content: "Reply with Basevora AI relay smoke passed." }],
          temperature: 0
        })
      });
      assertOk(chat, "AI relay chat completion");

      const upstreamRequest = upstream.requests[0];
      if (!useExistingUpstream) {
        if (!upstreamRequest) {
          throw new Error("Mock AI upstream did not receive a chat completion request.");
        }
        if (!upstreamRequest.upstreamApiKeyValid) {
          throw new Error("AI relay did not forward the expected upstream x-api-key header.");
        }
        if (upstreamRequest.body.model !== "basevora-smoke-model") {
          throw new Error(`Expected model basevora-smoke-model, got ${upstreamRequest.body.model}.`);
        }
      }

      const assistantMessage = chat.body.choices?.[0]?.message?.content;
      if (assistantMessage !== "Basevora AI relay smoke passed.") {
        throw new Error(`Unexpected AI relay response content: ${assistantMessage}`);
      }

      const usage = await request(`/v0/projects/${project.id}/ai/usage?limit=5`, {
        headers: {
          authorization: `Bearer ${apiKey}`
        }
      });
      assertOk(usage, "AI relay usage");

      const summary = usage.body.data.summary;
      const usageRecord = usage.body.data.requests[0];
      if (!usageRecord || usageRecord.status !== "success" || usageRecord.upstreamStatus !== 200) {
        throw new Error("AI relay usage ledger did not record a successful upstream request.");
      }
      if (summary.totalTokensEstimate < 12 || usageRecord.totalTokensEstimate !== 12) {
        throw new Error("AI relay usage ledger did not record upstream token usage.");
      }

      const result = {
        ok: true,
        apiUrl,
        upstreamBaseUrl: upstream.baseUrl,
        upstreamMode: useExistingUpstream ? "existing" : "managed",
        projectId: project.id,
        model: upstreamRequest?.body?.model ?? "basevora-smoke-model",
        upstreamRequestCount: upstream.requests.length,
        upstreamApiKeyValid: upstreamRequest?.upstreamApiKeyValid ?? null,
        responseContent: assistantMessage,
        usage: {
          requestCount: summary.requestCount,
          successCount: summary.successCount,
          totalTokensEstimate: summary.totalTokensEstimate,
          latestStatus: usageRecord.status,
          latestUpstreamStatus: usageRecord.upstreamStatus
        }
      };

      if (outputPath) {
        await writeFile(outputPath, `${JSON.stringify(result, null, 2)}\n`);
      }

      log("AI relay smoke passed.");
      log(JSON.stringify(result, null, 2));
    } finally {
      await upstream.close();
    }
  }

  return { request, run };
}

export async function main(options) {
  await createAiRelaySmokeRunner(options).run();
}

export async function serveMockUpstream(options = {}) {
  const upstreamPort = options.upstreamPort ?? Number(process.env.AI_RELAY_SMOKE_PORT ?? DEFAULT_UPSTREAM_PORT);
  const upstreamApiKey = options.upstreamApiKey ?? process.env.AI_RELAY_API_KEY ?? DEFAULT_UPSTREAM_API_KEY;
  const upstream = createMockAiUpstream({ port: upstreamPort, expectedApiKey: upstreamApiKey });
  await upstream.listen();
  console.log(`Mock AI relay upstream listening at ${upstream.baseUrl}`);

  const close = async () => {
    await upstream.close();
    process.exit(0);
  };
  process.once("SIGINT", () => void close());
  process.once("SIGTERM", () => void close());

  await new Promise(() => undefined);
}

function isMainModule() {
  return process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url);
}

if (isMainModule()) {
  if (process.argv.includes("--serve")) {
    await serveMockUpstream();
  } else {
    await main();
  }
}
