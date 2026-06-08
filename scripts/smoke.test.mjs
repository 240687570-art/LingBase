import test from "node:test";
import assert from "node:assert/strict";
import { createSmokeRunner } from "./smoke.mjs";

function jsonResponse(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "content-type": "application/json" }
  });
}

function createSmokeFetch(options = {}) {
  const returnTestTokens = options.returnTestTokens ?? true;
  const requests = [];

  const fetchImpl = async (url, init = {}) => {
    const requestUrl = new URL(url);
    const path = `${requestUrl.pathname}${requestUrl.search}`;
    requests.push({
      body: init.body,
      headers: init.headers ?? {},
      method: init.method ?? "GET",
      path,
      url
    });

    if (url === "http://storage.local/upload") {
      return jsonResponse({});
    }

    if (path === "/health") {
      return jsonResponse({ ok: true });
    }
    if (path === "/v0/projects" && (init.method ?? "GET") === "GET") {
      return jsonResponse({ data: [] });
    }
    if (path === "/v0/projects" && init.method === "POST") {
      return jsonResponse({ data: { id: "proj_test" } }, 201);
    }
    if (path === "/v0/projects/proj_test/api-keys" && init.method === "POST") {
      return jsonResponse({ data: { rawKey: "lb_secret_test" } }, 201);
    }
    if (path === "/v0/projects/proj_test/runtime/verify") {
      return jsonResponse({ data: { ok: true } });
    }
    if (path === "/v0/projects/proj_test/auth/config") {
      return jsonResponse({ data: {} });
    }
    if (path === "/v0/projects/proj_test/auth/signup" && init.method === "POST") {
      return jsonResponse({
        data: {
          accessToken: "access_test",
          user: { id: "user_test" }
        }
      }, 201);
    }
    if (path === "/v0/projects/proj_test/auth/me") {
      return jsonResponse({ data: { id: "user_test" } });
    }
    if (path === "/v0/projects/proj_test/auth/email-verification/request") {
      return jsonResponse({ data: returnTestTokens ? { verificationToken: "verify_test" } : {} });
    }
    if (path === "/v0/projects/proj_test/auth/email-verification/confirm") {
      return jsonResponse({ data: {} });
    }
    if (path === "/v0/projects/proj_test/auth/users/user_test") {
      return jsonResponse({ data: { id: "user_test" } });
    }
    if (path === "/v0/projects/proj_test/auth/password-reset/request") {
      return jsonResponse({ data: returnTestTokens ? { resetToken: "reset_test" } : {} });
    }
    if (path === "/v0/projects/proj_test/auth/password-reset/confirm") {
      return jsonResponse({ data: {} });
    }
    if (path === "/v0/projects/proj_test/auth/signin") {
      return jsonResponse({ data: { accessToken: "access_after_reset" } });
    }
    if (path === "/v0/projects/proj_test/auth/audit-logs?limit=10") {
      return jsonResponse({ data: [] });
    }
    if (path === "/v0/projects/proj_test/db/tables" && init.method === "POST") {
      return jsonResponse({ data: { tableName: "app_todos" } }, 201);
    }
    if (path === "/v0/projects/proj_test/db/tables/app_todos/rows" && init.method === "POST") {
      return jsonResponse({ data: { id: "row_test" } }, 201);
    }
    if (path === "/v0/projects/proj_test/db/tables/app_todos/rows?limit=1") {
      return jsonResponse({ data: [{ id: "row_test" }] });
    }
    if (path === "/v0/projects/proj_test/storage/buckets" && init.method === "POST") {
      return jsonResponse({ data: { name: "smoke-1003" } }, 201);
    }
    if (path === "/v0/projects/proj_test/storage/sign-upload") {
      return jsonResponse({
        data: {
          headers: { "content-type": "image/png" },
          method: "PUT",
          url: "http://storage.local/upload"
        }
      });
    }
    if (path === "/v0/projects/proj_test/storage/confirm-upload") {
      return jsonResponse({ data: { id: "object_test" } });
    }
    if (path === "/v0/projects/proj_test/storage/sign-download") {
      return jsonResponse({ data: { url: "http://storage.local/download" } });
    }

    throw new Error(`Unexpected smoke request: ${init.method ?? "GET"} ${path}`);
  };

  return { fetchImpl, requests };
}

test("smoke request preserves JSON content type when auth headers are supplied", async () => {
  const { fetchImpl, requests } = createSmokeFetch();
  const runner = createSmokeRunner({
    fetchImpl,
    log: () => undefined
  });

  await runner.request("/v0/projects/proj_test/auth/users/user_test", {
    method: "PATCH",
    headers: {
      authorization: "Bearer lb_secret_test"
    },
    body: JSON.stringify({ status: "disabled" })
  });

  assert.equal(requests[0].headers["content-type"], "application/json");
  assert.equal(requests[0].headers.authorization, "Bearer lb_secret_test");
});

test("default smoke does not request a download URL before storage upload confirmation", async () => {
  const { fetchImpl, requests } = createSmokeFetch();
  let tick = 1000;

  await createSmokeRunner({
    fetchImpl,
    log: () => undefined,
    now: () => tick++,
    shouldUploadStorageObject: false
  }).run();

  assert.equal(requests.some((request) => request.path === "/v0/projects/proj_test/storage/sign-upload"), true);
  assert.equal(requests.some((request) => request.path === "/v0/projects/proj_test/storage/confirm-upload"), false);
  assert.equal(requests.some((request) => request.path === "/v0/projects/proj_test/storage/sign-download"), false);
});

test("storage upload smoke confirms upload before requesting a download URL", async () => {
  const { fetchImpl, requests } = createSmokeFetch();
  let tick = 1000;

  await createSmokeRunner({
    fetchImpl,
    log: () => undefined,
    now: () => tick++,
    shouldUploadStorageObject: true
  }).run();

  const uploadIndex = requests.findIndex((request) => request.url === "http://storage.local/upload");
  const confirmIndex = requests.findIndex((request) => request.path === "/v0/projects/proj_test/storage/confirm-upload");
  const downloadIndex = requests.findIndex((request) => request.path === "/v0/projects/proj_test/storage/sign-download");

  assert.equal(uploadIndex > -1, true);
  assert.equal(confirmIndex > uploadIndex, true);
  assert.equal(downloadIndex > confirmIndex, true);
});

test("smoke tolerates hidden auth reset and verification tokens", async () => {
  const { fetchImpl, requests } = createSmokeFetch({ returnTestTokens: false });
  const logs = [];
  let tick = 1000;

  await createSmokeRunner({
    fetchImpl,
    log: (message) => logs.push(message),
    now: () => tick++,
    shouldUploadStorageObject: false
  }).run();

  assert.equal(
    requests.some((request) => request.path === "/v0/projects/proj_test/auth/email-verification/confirm"),
    false
  );
  assert.equal(
    requests.some((request) => request.path === "/v0/projects/proj_test/auth/password-reset/confirm"),
    false
  );
  assert.equal(
    requests.some(
      (request) =>
        request.path === "/v0/projects/proj_test/auth/signin" &&
        JSON.parse(request.body).password === "lingbase123"
    ),
    true
  );
  assert.equal(
    logs.some((message) => message.includes("email verification token is hidden")),
    true
  );
  assert.equal(
    logs.some((message) => message.includes("password reset token is hidden")),
    true
  );
});
