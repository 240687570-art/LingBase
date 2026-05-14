const apiUrl = process.env.LINGBASE_PUBLIC_API_URL ?? "http://localhost:4300";

async function request(path, init) {
  const response = await fetch(`${apiUrl}${path}`, {
    headers: {
      "content-type": "application/json",
      ...init?.headers
    },
    ...init
  });
  const text = await response.text();
  const body = text ? JSON.parse(text) : undefined;
  return { response, body };
}

function assertOk(result, label) {
  if (!result.response.ok) {
    throw new Error(`${label} failed with ${result.response.status}`);
  }
}

async function main() {
  try {
    const health = await request("/health");
    if (!health.response.ok) {
      throw new Error(`Health check failed with ${health.response.status}`);
    }
  } catch {
    console.log("Smoke skipped: LingBase API is not running.");
    return;
  }

  const projects = await request("/v0/projects");
  if (projects.response.status === 503) {
    console.log("Smoke skipped: API is running but Postgres is unavailable.");
    return;
  }
  if (!projects.response.ok) {
    throw new Error(`Project list failed with ${projects.response.status}`);
  }

  const projectName = `Smoke ${Date.now()}`;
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
      sessionTtlSeconds: 3600
    })
  });
  assertOk(updatedAuthConfig, "Auth config update");

  const email = `smoke-${Date.now()}@lingbase.local`;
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

  console.log("Smoke passed.");
}

await main();
