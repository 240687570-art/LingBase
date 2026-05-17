import { mkdir, writeFile } from "node:fs/promises";
import { dirname } from "node:path";
import { fileURLToPath } from "node:url";

const apiUrl = process.env.LINGBASE_PUBLIC_API_URL ?? "http://localhost:4300";
const resultPath = fileURLToPath(new URL("../docs/operations/smoke-check-results.json", import.meta.url));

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

async function recordResult(status, summary, detail) {
  const payload = {
    smoke_template_row_preview: {
      status,
      checkedAt: new Date().toISOString(),
      summary,
      detail
    }
  };

  await mkdir(dirname(resultPath), { recursive: true });
  await writeFile(resultPath, `${JSON.stringify(payload, null, 2)}\n`);
}

async function main() {
  try {
    const health = await request("/health");
    if (!health.response.ok) {
      throw new Error(`Health check failed with ${health.response.status}`);
    }
  } catch {
    const message = "Template row preview smoke skipped: LingBase API is not running.";
    await recordResult("skipped", "API is not running", message);
    console.log(message);
    return;
  }

  const projects = await request("/v0/projects");
  if (projects.response.status === 503) {
    const message = "Template row preview smoke skipped: API is running but Postgres is unavailable.";
    await recordResult("skipped", "Postgres is unavailable", message);
    console.log(message);
    return;
  }
  assertOk(projects, "Project list");

  const projectName = `Template Preview Smoke ${Date.now()}`;
  const created = await request("/v0/projects", {
    method: "POST",
    body: JSON.stringify({ name: projectName, region: "local" })
  });
  assertOk(created, "Project create");

  const project = created.body.data;
  const key = await request(`/v0/projects/${project.id}/api-keys`, {
    method: "POST",
    body: JSON.stringify({ name: "Template preview smoke key" })
  });
  assertOk(key, "API key create");

  const authHeaders = {
    authorization: `Bearer ${key.body.data.rawKey}`
  };

  const memberTable = await request(`/v0/projects/${project.id}/db/tables`, {
    method: "POST",
    headers: authHeaders,
    body: JSON.stringify({
      tableName: "app_members",
      columns: [
        { name: "phone", type: "text", nullable: false },
        { name: "nickname", type: "text", nullable: true },
        { name: "level_code", type: "text", nullable: false },
        { name: "points_balance", type: "integer", nullable: false }
      ]
    })
  });
  assertOk(memberTable, "Member table create");

  const orderTable = await request(`/v0/projects/${project.id}/db/tables`, {
    method: "POST",
    headers: authHeaders,
    body: JSON.stringify({
      tableName: "app_member_orders",
      columns: [
        { name: "member_id", type: "text", nullable: false },
        { name: "order_no", type: "text", nullable: false },
        { name: "amount_cents", type: "integer", nullable: false },
        { name: "status", type: "text", nullable: false }
      ]
    })
  });
  assertOk(orderTable, "Member order table create");

  const memberRow = await request(`/v0/projects/${project.id}/db/tables/app_members/rows`, {
    method: "POST",
    headers: authHeaders,
    body: JSON.stringify({
      phone: "13800000001",
      nickname: "演示会员",
      level_code: "gold",
      points_balance: 1280
    })
  });
  assertOk(memberRow, "Member seed row insert");

  const tables = await request(`/v0/projects/${project.id}/db/tables`, {
    headers: authHeaders
  });
  assertOk(tables, "Template table list");

  const tableNames = tables.body.data.map((table) => table.tableName);
  for (const expectedTable of ["app_members", "app_member_orders"]) {
    if (!tableNames.includes(expectedTable)) {
      throw new Error(`Expected generated template table ${expectedTable} to be listed.`);
    }
  }

  const rows = await request(`/v0/projects/${project.id}/db/tables/app_members/rows?limit=5`, {
    headers: authHeaders
  });
  assertOk(rows, "Template preview row list");

  const previewRows = rows.body.data;
  if (!previewRows.some((row) => row.phone === "13800000001" && row.level_code === "gold")) {
    throw new Error("Expected app_members preview rows to include the seeded demo member.");
  }

  const message = "Template row preview smoke passed.";
  await recordResult("passed", "Template preview rows are available", message);
  console.log(message);
}

try {
  await main();
} catch (error) {
  const detail = error instanceof Error ? error.message : "Unknown template row preview smoke failure.";
  await recordResult("failed", "Template row preview smoke failed", detail);
  throw error;
}
