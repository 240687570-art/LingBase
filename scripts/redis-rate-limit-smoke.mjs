import { writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { recordSmokeResult } from "./smoke-result-utils.mjs";

const smokeId = "redis_rate_limit_smoke";

function detailForError(error) {
  return error instanceof Error ? error.message : String(error);
}

function assertOk(result, label) {
  if (!result.response.ok) {
    throw new Error(`${label} failed with ${result.response.status}: ${JSON.stringify(result.body)}`);
  }
}

export function createRedisRateLimitSmokeRunner(options = {}) {
  const apiUrl = options.apiUrl ?? process.env.LINGBASE_PUBLIC_API_URL ?? "http://localhost:4300";
  const controlPlaneToken = options.controlPlaneToken ?? process.env.LINGBASE_CONTROL_PLANE_TOKEN;
  const fetchImpl = options.fetchImpl ?? fetch;
  const log = options.log ?? console.log;
  const now = options.now ?? Date.now;
  const recordResult = options.recordResult ?? recordSmokeResult;
  const outputPath = options.outputPath ?? process.env.REDIS_RATE_LIMIT_SMOKE_OUTPUT;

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
    try {
      const health = await request("/health");
      assertOk(health, "Health check");
    } catch (error) {
      const detail = detailForError(error);
      await recordResult(smokeId, "skipped", "API is not running", detail);
      log(`Redis rate-limit smoke skipped: ${detail}`);
      return {
        ok: false,
        skipped: true,
        reason: detail
      };
    }

    const runtime = await request("/v0/runtime/status");
    assertOk(runtime, "Runtime status");

    const rateLimit = runtime.body?.data?.rateLimit;
    if (rateLimit?.provider !== "redis") {
      throw new Error(
        `Expected runtime rateLimit.provider=redis, got ${rateLimit?.provider ?? "unknown"}. Restart the API with REDIS_URL before running this smoke.`
      );
    }

    const maxAttempts = Number(rateLimit.authEmailMax);
    if (!Number.isInteger(maxAttempts) || maxAttempts < 1) {
      throw new Error(`Invalid auth email rate-limit max: ${rateLimit.authEmailMax}`);
    }

    const created = await request("/v0/projects", {
      method: "POST",
      body: JSON.stringify({ name: `Redis Rate Limit Smoke ${now()}`, region: "local" })
    });
    assertOk(created, "Project create");

    const project = created.body.data;
    const email = `redis-limit-${now()}@lingbase.local`;
    const attempts = [];

    for (let index = 0; index <= maxAttempts; index += 1) {
      const attempt = await request(`/v0/projects/${project.id}/auth/password-reset/request`, {
        method: "POST",
        body: JSON.stringify({ email })
      });
      attempts.push({
        index: index + 1,
        status: attempt.response.status,
        retryAfter: attempt.response.headers.get("retry-after")
      });
    }

    const blockedAttempt = attempts.at(-1);
    if (blockedAttempt?.status !== 429) {
      throw new Error(
        `Expected attempt ${maxAttempts + 1} to be rate limited with 429, got ${blockedAttempt?.status ?? "missing"}.`
      );
    }

    const unexpectedEarlyBlock = attempts.slice(0, -1).find((attempt) => attempt.status !== 200);
    if (unexpectedEarlyBlock) {
      throw new Error(
        `Expected attempts 1-${maxAttempts} to pass before the limit, but attempt ${unexpectedEarlyBlock.index} returned ${unexpectedEarlyBlock.status}.`
      );
    }

    const result = {
      ok: true,
      apiUrl,
      projectId: project.id,
      provider: rateLimit.provider,
      authEmailMax: maxAttempts,
      authEmailWindowMs: rateLimit.authEmailWindowMs,
      blockedAttempt: blockedAttempt.index,
      blockedStatus: blockedAttempt.status,
      retryAfter: blockedAttempt.retryAfter,
      attempts
    };

    if (outputPath) {
      await writeFile(outputPath, `${JSON.stringify(result, null, 2)}\n`);
    }

    await recordResult(
      smokeId,
      "passed",
      "Redis-backed rate limiting passed",
      `Attempt ${blockedAttempt.index} returned 429 with provider=${rateLimit.provider}.`
    );
    log("Redis rate-limit smoke passed.");
    log(JSON.stringify(result, null, 2));
    return result;
  }

  return { request, run };
}

export async function main(options = {}) {
  const recordResult = options.recordResult ?? recordSmokeResult;
  try {
    await createRedisRateLimitSmokeRunner(options).run();
  } catch (error) {
    const detail = detailForError(error);
    await recordResult(smokeId, "failed", "Redis rate-limit smoke failed", detail);
    if (options.throwOnFailure) {
      throw error;
    }
    console.error(`Redis rate-limit smoke failed: ${detail}`);
    process.exitCode = 1;
    return {
      ok: false,
      error: detail
    };
  }
}

function isMainModule() {
  return process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url);
}

if (isMainModule()) {
  await main();
}
