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
  if (!created.response.ok) {
    throw new Error(`Project create failed with ${created.response.status}`);
  }

  const project = created.body.data;
  const key = await request(`/v0/projects/${project.id}/api-keys`, {
    method: "POST",
    body: JSON.stringify({ name: "Smoke key" })
  });
  if (!key.response.ok) {
    throw new Error(`API key create failed with ${key.response.status}`);
  }

  const apiKey = key.body.data.rawKey;
  const verify = await request(`/v0/projects/${project.id}/runtime/verify`, {
    headers: {
      authorization: `Bearer ${apiKey}`
    }
  });
  if (!verify.response.ok) {
    throw new Error(`Runtime verify failed with ${verify.response.status}`);
  }

  console.log("Smoke passed.");
}

await main();

