import { resolve } from "node:path";
import { fileURLToPath } from "node:url";

export function assertOk(result, label) {
  if (!result.response.ok) {
    throw new Error(`${label} failed with ${result.response.status}`);
  }
}

export function createSmokeRunner(options = {}) {
  const apiUrl = options.apiUrl ?? process.env.LINGBASE_PUBLIC_API_URL ?? "http://localhost:4300";
  const shouldUploadStorageObject =
    options.shouldUploadStorageObject ?? process.env.LINGBASE_SMOKE_STORAGE_UPLOAD === "1";
  const controlPlaneToken = options.controlPlaneToken ?? process.env.LINGBASE_CONTROL_PLANE_TOKEN;
  const fetchImpl = options.fetchImpl ?? fetch;
  const log = options.log ?? console.log;
  const now = options.now ?? Date.now;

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
      if (!health.response.ok) {
        throw new Error(`Health check failed with ${health.response.status}`);
      }
    } catch {
      log("Smoke skipped: LingBase API is not running.");
      return;
    }

    const projects = await request("/v0/projects");
    if (projects.response.status === 503) {
      log("Smoke skipped: API is running but Postgres is unavailable.");
      return;
    }
    if (!projects.response.ok) {
      throw new Error(`Project list failed with ${projects.response.status}`);
    }

    const projectName = `Smoke ${now()}`;
    const created = await request("/v0/projects", {
      method: "POST",
      body: JSON.stringify({ name: projectName, region: "local" })
    });
    assertOk(created, "Project create");

    const project = created.body.data;
    const key = await request(`/v0/projects/${project.id}/api-keys`, {
      method: "POST",
      body: JSON.stringify({ name: "Smoke key" })
    });
    assertOk(key, "API key create");

    const apiKey = key.body.data.rawKey;
    const authHeaders = {
      authorization: `Bearer ${apiKey}`
    };
    const verify = await request(`/v0/projects/${project.id}/runtime/verify`, {
      headers: authHeaders
    });
    assertOk(verify, "Runtime verify");

    const authConfig = await request(`/v0/projects/${project.id}/auth/config`, {
      headers: authHeaders
    });
    assertOk(authConfig, "Auth config read");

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

    const email = `smoke-${now()}@lingbase.local`;
    const session = await request(`/v0/projects/${project.id}/auth/signup`, {
      method: "POST",
      body: JSON.stringify({
        email,
        password: "lingbase123"
      })
    });
    assertOk(session, "Auth signup");

    const me = await request(`/v0/projects/${project.id}/auth/me`, {
      headers: {
        authorization: `Bearer ${session.body.data.accessToken}`
      }
    });
    assertOk(me, "Auth me");

    const emailVerification = await request(`/v0/projects/${project.id}/auth/email-verification/request`, {
      method: "POST",
      body: JSON.stringify({ email })
    });
    assertOk(emailVerification, "Auth email verification request");

    const verificationToken = emailVerification.body.data?.verificationToken;
    if (verificationToken) {
      const emailVerified = await request(`/v0/projects/${project.id}/auth/email-verification/confirm`, {
        method: "POST",
        body: JSON.stringify({ verificationToken })
      });
      assertOk(emailVerified, "Auth email verification confirm");
    } else {
      log("Smoke note: email verification token is hidden by the auth delivery configuration; confirm step skipped.");
    }

    const disabledUser = await request(`/v0/projects/${project.id}/auth/users/${session.body.data.user.id}`, {
      method: "PATCH",
      headers: authHeaders,
      body: JSON.stringify({ status: "disabled" })
    });
    assertOk(disabledUser, "Auth user disable");

    const enabledUser = await request(`/v0/projects/${project.id}/auth/users/${session.body.data.user.id}`, {
      method: "PATCH",
      headers: authHeaders,
      body: JSON.stringify({ status: "active" })
    });
    assertOk(enabledUser, "Auth user enable");

    const passwordReset = await request(`/v0/projects/${project.id}/auth/password-reset/request`, {
      method: "POST",
      body: JSON.stringify({ email })
    });
    assertOk(passwordReset, "Auth password reset request");

    const resetToken = passwordReset.body.data?.resetToken;
    if (resetToken) {
      const resetConfirmed = await request(`/v0/projects/${project.id}/auth/password-reset/confirm`, {
        method: "POST",
        body: JSON.stringify({
          resetToken,
          password: "lingbase456"
        })
      });
      assertOk(resetConfirmed, "Auth password reset confirm");

      const resetSignIn = await request(`/v0/projects/${project.id}/auth/signin`, {
        method: "POST",
        body: JSON.stringify({
          email,
          password: "lingbase456"
        })
      });
      assertOk(resetSignIn, "Auth signin after password reset");
    } else {
      log("Smoke note: password reset token is hidden by the auth delivery configuration; reset confirm step skipped.");
      const unchangedPasswordSignIn = await request(`/v0/projects/${project.id}/auth/signin`, {
        method: "POST",
        body: JSON.stringify({
          email,
          password: "lingbase123"
        })
      });
      assertOk(unchangedPasswordSignIn, "Auth signin after hidden password reset token request");
    }

    const auditLogs = await request(`/v0/projects/${project.id}/auth/audit-logs?limit=10`, {
      headers: authHeaders
    });
    assertOk(auditLogs, "Auth audit logs");

    const table = await request(`/v0/projects/${project.id}/db/tables`, {
      method: "POST",
      headers: authHeaders,
      body: JSON.stringify({
        tableName: "app_todos",
        columns: [
          { name: "title", type: "text", nullable: false },
          { name: "done", type: "boolean", nullable: false }
        ]
      })
    });
    assertOk(table, "App table create");

    const row = await request(`/v0/projects/${project.id}/db/tables/app_todos/rows`, {
      method: "POST",
      headers: authHeaders,
      body: JSON.stringify({
        title: "Smoke todo",
        done: false
      })
    });
    assertOk(row, "App row insert");

    const rows = await request(`/v0/projects/${project.id}/db/tables/app_todos/rows?limit=1`, {
      headers: authHeaders
    });
    assertOk(rows, "App row list");

    const bucketName = `smoke-${now()}`;
    const objectPath = "avatars/u1.png";
    const bucket = await request(`/v0/projects/${project.id}/storage/buckets`, {
      method: "POST",
      headers: authHeaders,
      body: JSON.stringify({
        name: bucketName,
        visibility: "private"
      })
    });
    assertOk(bucket, "Storage bucket create");

    const uploadUrl = await request(`/v0/projects/${project.id}/storage/sign-upload`, {
      method: "POST",
      headers: authHeaders,
      body: JSON.stringify({
        bucketName,
        path: objectPath,
        contentType: "image/png",
        expiresInSeconds: 300
      })
    });
    assertOk(uploadUrl, "Storage upload URL");

    if (shouldUploadStorageObject) {
      const upload = uploadUrl.body.data;
      const uploadResponse = await fetchImpl(upload.url, {
        method: upload.method,
        headers: upload.headers,
        body: new Uint8Array([137, 80, 78, 71])
      });

      if (!uploadResponse.ok) {
        throw new Error(`Storage object upload failed with ${uploadResponse.status}`);
      }

      const confirmed = await request(`/v0/projects/${project.id}/storage/confirm-upload`, {
        method: "POST",
        headers: authHeaders,
        body: JSON.stringify({
          bucketName,
          path: objectPath,
          contentType: "image/png"
        })
      });
      assertOk(confirmed, "Storage upload confirm");

      const downloadUrl = await request(`/v0/projects/${project.id}/storage/sign-download`, {
        method: "POST",
        headers: authHeaders,
        body: JSON.stringify({
          bucketName,
          path: objectPath,
          expiresInSeconds: 300
        })
      });
      assertOk(downloadUrl, "Storage download URL");
    }

    log("Smoke passed.");
  }

  return { request, run };
}

export async function main(options) {
  await createSmokeRunner(options).run();
}

function isMainModule() {
  return process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url);
}

if (isMainModule()) {
  await main();
}
