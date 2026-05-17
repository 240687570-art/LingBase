import { recordSmokeResult } from "./smoke-result-utils.mjs";

const apiUrl = process.env.LINGBASE_PUBLIC_API_URL ?? "http://localhost:4300";
const smokeId = "smoke_runtime_status";

async function request(path) {
  const response = await fetch(`${apiUrl}${path}`, {
    headers: {
      "content-type": "application/json"
    }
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
    assertOk(health, "Health check");

    const runtime = await request("/v0/runtime/status");
    assertOk(runtime, "Runtime status");

    const automation = await request("/v0/automation/status");
    assertOk(automation, "Automation status");

    const warnings = runtime.body?.data?.warnings ?? [];
    const nextAction = automation.body?.data?.nextRecommendedAction ?? "No next action reported.";
    const summary = warnings.length === 0 ? "Runtime smoke passed without warnings" : `Runtime smoke passed with ${warnings.length} warning(s)`;
    const detail = `API health ok; automation status ok; next action: ${nextAction}`;

    await recordSmokeResult(smokeId, "passed", summary, detail);
    console.log(`Runtime status smoke passed. ${warnings.length} warning(s).`);
  } catch (error) {
    const detail = error instanceof Error ? error.message : "Unknown runtime status smoke failure.";
    const summary = detail.includes("fetch failed") || detail.includes("ECONNREFUSED") ? "API is not running" : "Runtime status smoke failed";
    const status = summary === "API is not running" ? "skipped" : "failed";
    await recordSmokeResult(smokeId, status, summary, detail);
    if (status === "skipped") {
      console.log("Runtime status smoke skipped: LingBase API is not running.");
      return;
    }
    throw error;
  }
}

await main();
