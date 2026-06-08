import test from "node:test";
import assert from "node:assert/strict";
import { createRedisRateLimitSmokeRunner } from "./redis-rate-limit-smoke.mjs";

function jsonResponse(data, status = 200, headers = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "content-type": "application/json",
      ...headers
    }
  });
}

function createRedisSmokeFetch(options = {}) {
  const provider = options.provider ?? "redis";
  const authEmailMax = options.authEmailMax ?? 2;
  const requests = [];
  let resetAttempts = 0;

  const fetchImpl = async (url, init = {}) => {
    const requestUrl = new URL(url);
    const path = `${requestUrl.pathname}${requestUrl.search}`;
    requests.push({
      method: init.method ?? "GET",
      path,
      body: init.body,
      headers: init.headers ?? {}
    });

    if (path === "/health") {
      return jsonResponse({ ok: true });
    }

    if (path === "/v0/runtime/status") {
      return jsonResponse({
        data: {
          rateLimit: {
            provider,
            authEmailMax,
            authEmailWindowMs: 60_000,
            authRefreshMax: 30,
            authRefreshWindowMs: 60_000
          }
        }
      });
    }

    if (path === "/v0/projects" && init.method === "POST") {
      return jsonResponse({ data: { id: "proj_redis_test" } }, 201);
    }

    if (path === "/v0/projects/proj_redis_test/auth/password-reset/request" && init.method === "POST") {
      resetAttempts += 1;
      if (resetAttempts > authEmailMax) {
        return jsonResponse({ error: "Too many password reset attempts. Try again later." }, 429, {
          "retry-after": "60"
        });
      }
      return jsonResponse({ data: { ok: true } });
    }

    throw new Error(`Unexpected Redis smoke request: ${init.method ?? "GET"} ${path}`);
  };

  return { fetchImpl, requests };
}

test("redis rate-limit smoke blocks the request after the configured max", async () => {
  const { fetchImpl, requests } = createRedisSmokeFetch({ authEmailMax: 2 });
  const records = [];

  const result = await createRedisRateLimitSmokeRunner({
    fetchImpl,
    log: () => undefined,
    now: () => 1000,
    recordResult: async (...args) => records.push(args)
  }).run();

  assert.equal(result.ok, true);
  assert.equal(result.provider, "redis");
  assert.equal(result.blockedAttempt, 3);
  assert.deepEqual(
    result.attempts.map((attempt) => attempt.status),
    [200, 200, 429]
  );
  assert.equal(
    requests.some((request) => request.path === "/v0/projects/proj_redis_test/auth/password-reset/request"),
    true
  );
  assert.equal(records[0][1], "passed");
});

test("redis rate-limit smoke fails when the API is still using memory limits", async () => {
  const { fetchImpl } = createRedisSmokeFetch({ provider: "memory" });

  await assert.rejects(
    createRedisRateLimitSmokeRunner({
      fetchImpl,
      log: () => undefined,
      recordResult: async () => undefined
    }).run(),
    /REDIS_URL/
  );
});
