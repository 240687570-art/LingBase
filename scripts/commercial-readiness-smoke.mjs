import { spawn } from "node:child_process";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { recordSmokeResult, smokeResultPath } from "./smoke-result-utils.mjs";

const smokeId = "commercial_readiness_smoke";

const DEFAULT_CHECKS = [
  {
    id: "runtime_status",
    label: "Runtime status",
    command: "npm run test:runtime-status",
    smokeResultId: "smoke_runtime_status"
  },
  {
    id: "redis_rate_limit",
    label: "Redis rate limit",
    command: "npm run test:redis-rate-limit",
    smokeResultId: "redis_rate_limit_smoke",
    env: {
      REDIS_RATE_LIMIT_SMOKE_OUTPUT: "outputs/redis-rate-limit-smoke.json"
    }
  },
  {
    id: "auth_webhook",
    label: "Auth delivery webhook",
    command: "npm run test:auth-webhook",
    env: {
      AUTH_DELIVERY_WEBHOOK_SMOKE_OUTPUT: "outputs/auth-delivery-webhook-smoke.json"
    }
  },
  {
    id: "sms_webhook",
    label: "SMS webhook",
    command: "npm run test:sms-webhook",
    env: {
      SMS_WEBHOOK_SMOKE_OUTPUT: "outputs/sms-webhook-smoke.json"
    }
  },
  {
    id: "ai_relay",
    label: "AI relay",
    command: "npm run test:ai-relay",
    env: {
      AI_RELAY_SMOKE_OUTPUT: "outputs/ai-relay-smoke.json",
      AI_RELAY_SMOKE_USE_EXISTING_UPSTREAM: "1"
    }
  },
  {
    id: "billing_checkout",
    label: "Billing checkout",
    command: "npm run test:billing-checkout",
    env: {
      BILLING_SMOKE_OUTPUT: "outputs/billing-checkout-smoke.json"
    }
  },
  {
    id: "dashboard_onboarding",
    label: "Dashboard onboarding",
    command: "npm run test:onboarding-browser",
    smokeResultId: "dashboard_onboarding_browser_smoke"
  },
  {
    id: "dashboard_storage",
    label: "Dashboard storage",
    command: "npm run test:storage-browser",
    smokeResultId: "dashboard_storage_browser_smoke"
  }
];

function parseArgs(argv = process.argv.slice(2)) {
  const options = {
    checks: DEFAULT_CHECKS,
    outputPath: process.env.COMMERCIAL_READINESS_OUTPUT ?? "outputs/commercial-readiness.json",
    skipBrowser: false
  };

  for (const arg of argv) {
    if (arg === "--skip-browser") {
      options.skipBrowser = true;
      continue;
    }
    if (arg.startsWith("--output=")) {
      options.outputPath = arg.slice("--output=".length);
    }
  }

  if (options.skipBrowser) {
    options.checks = options.checks.filter((check) => !check.id.startsWith("dashboard_"));
  }

  return options;
}

function isLocalApi(apiUrl) {
  try {
    const hostname = new URL(apiUrl).hostname;
    return hostname === "localhost" || hostname === "127.0.0.1" || hostname === "::1";
  } catch {
    return false;
  }
}

function defaultEnv() {
  const apiUrl = process.env.LINGBASE_PUBLIC_API_URL ?? "http://localhost:4300";
  const localApi = isLocalApi(apiUrl);
  const maybeLocalDefaults = localApi
    ? {
        LINGBASE_CONTROL_PLANE_TOKEN: process.env.LINGBASE_CONTROL_PLANE_TOKEN ?? "dev_control_plane_change_me",
        AUTH_DELIVERY_WEBHOOK_SECRET:
          process.env.AUTH_DELIVERY_WEBHOOK_SECRET ?? "local_auth_delivery_webhook_secret",
        SMS_WEBHOOK_SECRET: process.env.SMS_WEBHOOK_SECRET ?? "local_sms_webhook_secret",
        AI_RELAY_API_KEY: process.env.AI_RELAY_API_KEY ?? "local_ai_relay_key"
      }
    : {};

  return {
    ...maybeLocalDefaults,
    LINGBASE_PUBLIC_API_URL: apiUrl,
    LINGBASE_DASHBOARD_URL: process.env.LINGBASE_DASHBOARD_URL ?? "http://localhost:4301"
  };
}

async function readSmokeResults() {
  try {
    return JSON.parse(await readFile(smokeResultPath, "utf8"));
  } catch {
    return {};
  }
}

function statusFromSmokeResult(result) {
  if (!result) {
    return undefined;
  }

  if (result.status === "passed") {
    return "passed";
  }

  if (result.status === "skipped") {
    return "skipped";
  }

  return "failed";
}

function runCommand(command, options = {}) {
  return new Promise((resolveRun) => {
    const startedAt = Date.now();
    const child = spawn(command, {
      cwd: options.cwd,
      env: options.env,
      shell: true
    });
    let stdout = "";
    let stderr = "";

    child.stdout.on("data", (chunk) => {
      const text = chunk.toString();
      stdout += text;
      options.onStdout?.(text);
    });
    child.stderr.on("data", (chunk) => {
      const text = chunk.toString();
      stderr += text;
      options.onStderr?.(text);
    });
    child.on("close", (exitCode) => {
      resolveRun({
        command,
        exitCode,
        durationMs: Date.now() - startedAt,
        stdout,
        stderr
      });
    });
  });
}

export function createCommercialReadinessRunner(options = {}) {
  const cwd = options.cwd ?? resolve(fileURLToPath(new URL("..", import.meta.url)));
  const checks = options.checks ?? DEFAULT_CHECKS;
  const outputPath = options.outputPath ?? "outputs/commercial-readiness.json";
  const run = options.runCommand ?? runCommand;
  const log = options.log ?? console.log;
  const recordResult = options.recordResult ?? recordSmokeResult;
  const baseEnv = {
    ...process.env,
    ...defaultEnv(),
    ...(options.env ?? {})
  };

  async function runCheck(check) {
    const startedAt = new Date().toISOString();
    log(`\n[commercial-readiness] ${check.label}`);
    const commandResult = await run(check.command, {
      cwd,
      env: {
        ...baseEnv,
        ...(check.env ?? {})
      },
      onStdout: (text) => process.stdout.write(text),
      onStderr: (text) => process.stderr.write(text)
    });
    const smokeResults = check.smokeResultId ? await readSmokeResults() : {};
    const smokeStatus = statusFromSmokeResult(smokeResults[check.smokeResultId]);
    const status =
      commandResult.exitCode === 0
        ? smokeStatus ?? "passed"
        : "failed";

    return {
      id: check.id,
      label: check.label,
      command: check.command,
      status,
      exitCode: commandResult.exitCode,
      durationMs: commandResult.durationMs,
      startedAt,
      completedAt: new Date().toISOString(),
      smokeResultId: check.smokeResultId,
      summary:
        commandResult.exitCode === 0
          ? smokeResults[check.smokeResultId]?.summary ?? `${check.label} passed`
          : `${check.label} failed`,
      detail:
        commandResult.exitCode === 0
          ? smokeResults[check.smokeResultId]?.detail ?? ""
          : (commandResult.stderr || commandResult.stdout).trim().split("\n").slice(-6).join("\n")
    };
  }

  async function runAll() {
    const startedAt = new Date().toISOString();
    const results = [];

    for (const check of checks) {
      results.push(await runCheck(check));
    }

    const failed = results.filter((result) => result.status === "failed");
    const skipped = results.filter((result) => result.status === "skipped");
    const passed = results.filter((result) => result.status === "passed");
    const overallStatus = failed.length > 0 ? "failed" : skipped.length > 0 ? "warning" : "passed";
    const payload = {
      ok: overallStatus === "passed",
      status: overallStatus,
      startedAt,
      completedAt: new Date().toISOString(),
      summary: {
        passed: passed.length,
        failed: failed.length,
        skipped: skipped.length,
        total: results.length
      },
      checks: results
    };

    await mkdir(dirname(resolve(cwd, outputPath)), { recursive: true });
    await writeFile(resolve(cwd, outputPath), `${JSON.stringify(payload, null, 2)}\n`);
    await recordResult(
      smokeId,
      overallStatus === "passed" ? "passed" : "failed",
      overallStatus === "passed"
        ? "Commercial readiness smoke passed"
        : `Commercial readiness smoke ${overallStatus}`,
      `${passed.length}/${results.length} checks passed; ${failed.length} failed; ${skipped.length} skipped.`
    );

    log(`\nCommercial readiness: ${overallStatus}`);
    log(JSON.stringify(payload.summary, null, 2));

    if (overallStatus !== "passed") {
      process.exitCode = 1;
    }

    return payload;
  }

  return { runAll, runCheck };
}

export async function main(argv) {
  const options = parseArgs(argv);
  return createCommercialReadinessRunner(options).runAll();
}

function isMainModule() {
  return process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url);
}

if (isMainModule()) {
  await main();
}
