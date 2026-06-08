import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const DEFAULT_INPUT = "outputs/commercial-readiness.json";
const DEFAULT_OUTPUT = "outputs/commercial-readiness-report.md";

const manualApprovalGates = [
  "Production domain, TLS, and public routing are configured for the target environment.",
  "Production provider credentials are stored in the approved secret manager, not in repository docs.",
  "Monitoring and alert owners are named for API, Postgres, Redis, object storage, payment callbacks, SMS, Auth delivery, and AI relay.",
  "Backup, restore, retention, RPO, and RTO owners have approved the operating policy.",
  "Payment, pricing, refund, support, SLA, and legal wording have founder or business-owner approval."
];

function parseArgs(argv = process.argv.slice(2)) {
  const options = {
    inputPath: process.env.COMMERCIAL_READINESS_INPUT ?? DEFAULT_INPUT,
    outputPath: process.env.COMMERCIAL_READINESS_REPORT ?? DEFAULT_OUTPUT
  };

  for (const arg of argv) {
    if (arg.startsWith("--input=")) {
      options.inputPath = arg.slice("--input=".length);
      continue;
    }

    if (arg.startsWith("--output=")) {
      options.outputPath = arg.slice("--output=".length);
    }
  }

  return options;
}

function formatDuration(ms) {
  if (!Number.isFinite(ms)) {
    return "n/a";
  }

  if (ms < 1000) {
    return `${ms}ms`;
  }

  return `${(ms / 1000).toFixed(1)}s`;
}

function decisionFor(readiness) {
  if (readiness.status === "passed" && readiness.ok) {
    return {
      label: "GO",
      headline: "Current target environment passed the commercial readiness smoke gate.",
      action: "Proceed to human go-live approval and production handoff review."
    };
  }

  return {
    label: "NO-GO",
    headline: "Current target environment did not pass the commercial readiness smoke gate.",
    action: "Resolve failed checks and rerun npm run test:commercial-readiness before go-live approval."
  };
}

function renderTable(rows) {
  return [
    "| Check | Status | Duration | Command | Evidence |",
    "| --- | --- | ---: | --- | --- |",
    ...rows.map((check) =>
      `| ${check.label} | ${check.status} | ${formatDuration(check.durationMs)} | \`${check.command}\` | ${
        check.summary || "n/a"
      } |`
    )
  ].join("\n");
}

export function buildCommercialReadinessReport(readiness) {
  const decision = decisionFor(readiness);
  const failedChecks = readiness.checks.filter((check) => check.status === "failed");
  const skippedChecks = readiness.checks.filter((check) => check.status === "skipped");
  const lines = [
    "# Basevora Commercial Readiness Report",
    "",
    `Generated at: ${new Date().toISOString()}`,
    `Readiness started at: ${readiness.startedAt ?? "unknown"}`,
    `Readiness completed at: ${readiness.completedAt ?? "unknown"}`,
    "",
    "## Decision",
    "",
    `Decision: ${decision.label}`,
    "",
    decision.headline,
    "",
    decision.action,
    "",
    "Scope: this report covers the currently running target environment and its smoke evidence. It does not replace production business, legal, support, or provider approval.",
    "",
    "## Summary",
    "",
    `- Passed: ${readiness.summary?.passed ?? 0}`,
    `- Failed: ${readiness.summary?.failed ?? 0}`,
    `- Skipped: ${readiness.summary?.skipped ?? 0}`,
    `- Total: ${readiness.summary?.total ?? readiness.checks.length}`,
    "",
    "## Check Matrix",
    "",
    renderTable(readiness.checks),
    "",
    "## Manual Approval Gates",
    "",
    ...manualApprovalGates.map((gate) => `- [ ] ${gate}`),
    "",
    "Use `npm run check:commercial-approvals`, `npm run write:commercial-approval-checklist`, and `npm run check:commercial-go-live` to turn these gates into an explicit final launch decision.",
    "",
    "## Failed Or Skipped Checks",
    ""
  ];

  if (failedChecks.length === 0 && skippedChecks.length === 0) {
    lines.push("- None.");
  } else {
    for (const check of [...failedChecks, ...skippedChecks]) {
      lines.push(`- ${check.label}: ${check.status}. ${check.detail || check.summary || "No detail."}`);
    }
  }

  lines.push(
    "",
    "## Evidence Files",
    "",
    "- `outputs/commercial-readiness.json`",
    "- `docs/operations/smoke-check-results.json`",
    "- `outputs/redis-rate-limit-smoke.json`",
    "- `outputs/auth-delivery-webhook-smoke.json`",
    "- `outputs/sms-webhook-smoke.json`",
    "- `outputs/ai-relay-smoke.json`",
    "- `outputs/billing-checkout-smoke.json`",
    "- `outputs/basevora-onboarding-browser-smoke.png`",
    "- `outputs/basevora-storage-browser-smoke.png`",
    "- `outputs/commercial-approval-intake.md`",
    "- `outputs/commercial-approval-checklist.md`",
    "- `outputs/commercial-go-live-report.md`",
    "- `outputs/commercial-launch-workorders.md`",
    "- `outputs/commercial-launch-package/README.md`",
    "",
    "## Rerun",
    "",
    "```bash",
    "npm run test:commercial-readiness",
    "npm run write:commercial-readiness-report",
    "npm run check:commercial-approvals",
    "npm run write:commercial-approval-intake",
    "npm run write:commercial-approval-checklist",
    "npm run check:commercial-go-live",
    "npm run write:commercial-go-live-report",
    "npm run write:commercial-launch-workorders",
    "npm run write:commercial-launch-package",
    "```",
    "",
    "For API-only verification without browser automation:",
    "",
    "```bash",
    "npm run test:commercial-readiness -- --skip-browser",
    "```",
    ""
  );

  return lines.join("\n");
}

export async function writeCommercialReadinessReport(options = {}) {
  const cwd = options.cwd ?? resolve(fileURLToPath(new URL("..", import.meta.url)));
  const inputPath = resolve(cwd, options.inputPath ?? DEFAULT_INPUT);
  const outputPath = resolve(cwd, options.outputPath ?? DEFAULT_OUTPUT);
  const readiness = JSON.parse(await readFile(inputPath, "utf8"));
  const report = buildCommercialReadinessReport(readiness);
  await mkdir(dirname(outputPath), { recursive: true });
  await writeFile(outputPath, report, "utf8");
  return {
    ok: readiness.ok === true,
    status: readiness.status,
    inputPath,
    outputPath,
    summary: readiness.summary
  };
}

export async function main(argv) {
  const options = parseArgs(argv);
  const result = await writeCommercialReadinessReport(options);
  console.log(`Wrote commercial readiness report to ${result.outputPath}`);
  if (!result.ok) {
    process.exitCode = 1;
  }
  return result;
}

function isMainModule() {
  return process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url);
}

if (isMainModule()) {
  await main();
}
