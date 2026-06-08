import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const scriptPath = fileURLToPath(new URL("./commercial-go-live-check.mjs", import.meta.url));
const baseEnv = Object.fromEntries(
  Object.entries({
    PATH: process.env.PATH,
    SystemRoot: process.env.SystemRoot,
    ComSpec: process.env.ComSpec
  }).filter(([, value]) => value !== undefined)
);

function sampleReadiness(overrides = {}) {
  return {
    ok: true,
    status: "passed",
    summary: {
      passed: 2,
      failed: 0,
      skipped: 0,
      total: 2
    },
    checks: [
      {
        id: "runtime_status",
        label: "Runtime status",
        command: "npm run test:runtime-status",
        status: "passed",
        summary: "Runtime passed"
      },
      {
        id: "billing_checkout",
        label: "Billing checkout",
        command: "npm run test:billing-checkout",
        status: "passed",
        summary: "Billing passed"
      }
    ],
    ...overrides
  };
}

function completeApprovalEnv() {
  return {
    PRODUCTION_DOMAIN: "app.basevora.example.com",
    LINGBASE_PUBLIC_API_URL: "https://api.basevora.example.com",
    BASEVORA_PUBLIC_SITE_URL: "https://app.basevora.example.com",
    TLS_CERTIFICATE_STATUS: "issued",
    PRODUCTION_SECRET_MANAGER: "super-secret-manager",
    PRODUCTION_SECRETS_OWNER: "super-secret-owner",
    PROVIDER_CREDENTIALS_OWNER: "super-secret-provider-owner",
    PROVIDER_CREDENTIALS_APPROVED: "true",
    MONITORING_OWNER: "super-secret-monitor-owner",
    ALERT_CHANNEL: "super-secret-alert-channel",
    API_MONITORING_URL: "super-secret-monitoring-url",
    PAYMENT_ALERT_OWNER: "super-secret-payment-owner",
    SMS_ALERT_OWNER: "super-secret-sms-owner",
    AI_RELAY_ALERT_OWNER: "super-secret-ai-owner",
    BACKUP_OWNER: "super-secret-backup-owner",
    BACKUP_RETENTION_DAYS: "30",
    BACKUP_RESTORE_DRILL_STATUS: "passed",
    RPO_MINUTES: "15",
    RTO_MINUTES: "60",
    COMMERCIAL_APPROVAL_OWNER: "super-secret-commercial-owner",
    SUPPORT_OWNER: "super-secret-support-owner",
    PRICING_APPROVED: "true",
    SLA_APPROVED: "true",
    LEGAL_COPY_APPROVED: "true",
    REFUND_POLICY_APPROVED: "true"
  };
}

function writeReadinessFile(readiness) {
  const dir = mkdtempSync(join(tmpdir(), "basevora-go-live-"));
  const readinessPath = join(dir, "commercial-readiness.json");
  writeFileSync(readinessPath, `${JSON.stringify(readiness, null, 2)}\n`, "utf8");
  return { dir, readinessPath };
}

function writeApprovalEnvFile(env) {
  const dir = mkdtempSync(join(tmpdir(), "basevora-go-live-env-"));
  const envPath = join(dir, "commercial-approval.env");
  writeFileSync(
    envPath,
    Object.entries(env)
      .map(([key, value]) => `${key}=${value}`)
      .join("\n"),
    "utf8"
  );
  return envPath;
}

function runCheck(readiness, env = {}, args = []) {
  const { readinessPath } = writeReadinessFile(readiness);
  const result = spawnSync(process.execPath, [scriptPath, "--json", `--readiness=${readinessPath}`, ...args], {
    env: { ...baseEnv, ...env },
    encoding: "utf8"
  });
  return {
    ...result,
    report: JSON.parse(result.stdout)
  };
}

test("commercial go-live check passes only when readiness and approvals pass", () => {
  const result = runCheck(sampleReadiness(), completeApprovalEnv());

  assert.equal(result.status, 0);
  assert.equal(result.report.ok, true);
  assert.equal(result.report.decision, "GO");
  assert.equal(result.report.summary.blockers, 0);
  assert.equal(result.stdout.includes("super-secret"), false);
  assert.equal(result.stdout.includes("app.basevora.example.com"), false);
});

test("commercial go-live check blocks when approvals are missing", () => {
  const result = runCheck(sampleReadiness(), {});

  assert.equal(result.status, 1);
  assert.equal(result.report.ok, false);
  assert.equal(result.report.decision, "NO-GO");
  assert.equal(result.report.summary.readiness.ok, true);
  assert.equal(result.report.summary.approvals.ok, false);
  assert.equal(result.report.blockers.some((blocker) => blocker.type === "approval-gates"), true);
  assert.equal(result.stdout.includes("super-secret"), false);
});

test("commercial go-live check blocks when readiness failed even if approvals pass", () => {
  const result = runCheck(
    sampleReadiness({
      ok: false,
      status: "failed",
      summary: {
        passed: 1,
        failed: 1,
        skipped: 0,
        total: 2
      },
      checks: [
        {
          id: "runtime_status",
          label: "Runtime status",
          command: "npm run test:runtime-status",
          status: "failed",
          summary: "Runtime failed"
        }
      ]
    }),
    completeApprovalEnv()
  );

  assert.equal(result.status, 1);
  assert.equal(result.report.ok, false);
  assert.equal(result.report.decision, "NO-GO");
  assert.equal(result.report.summary.readiness.ok, false);
  assert.equal(result.report.summary.approvals.ok, true);
  assert.equal(result.report.blockers.some((blocker) => blocker.type === "automated-readiness"), true);
});

test("commercial go-live check reads approval gates from env file", () => {
  const envPath = writeApprovalEnvFile(completeApprovalEnv());
  const result = runCheck(sampleReadiness(), {}, [`--env-file=${envPath}`]);

  assert.equal(result.status, 0);
  assert.equal(result.report.ok, true);
  assert.equal(result.report.decision, "GO");
  assert.equal(result.report.source.approvals, "env-file");
  assert.equal(result.stdout.includes("super-secret"), false);
});

test("commercial go-live check writes a report without failing generation", () => {
  const { readinessPath } = writeReadinessFile(sampleReadiness());
  const dir = mkdtempSync(join(tmpdir(), "basevora-go-live-report-"));
  const reportPath = join(dir, "commercial-go-live-report.md");
  const result = spawnSync(
    process.execPath,
    [scriptPath, "--json", `--readiness=${readinessPath}`, `--write-report=${reportPath}`],
    {
      env: baseEnv,
      encoding: "utf8"
    }
  );
  const summary = JSON.parse(result.stdout);
  const content = readFileSync(reportPath, "utf8");

  assert.equal(result.status, 0);
  assert.equal(summary.ok, true);
  assert.equal(summary.result, "report-written");
  assert.equal(summary.decision, "NO-GO");
  assert.match(content, /Basevora Commercial Go-Live Decision/);
  assert.match(content, /Decision: NO-GO/);
  assert.equal(content.includes("super-secret"), false);
});

test("commercial go-live check writes blocked launch workorders without leaking values", () => {
  const { readinessPath } = writeReadinessFile(sampleReadiness());
  const dir = mkdtempSync(join(tmpdir(), "basevora-launch-workorders-"));
  const workordersPath = join(dir, "commercial-launch-workorders.md");
  const result = spawnSync(
    process.execPath,
    [scriptPath, "--json", `--readiness=${readinessPath}`, `--write-workorders=${workordersPath}`],
    {
      env: baseEnv,
      encoding: "utf8"
    }
  );
  const summary = JSON.parse(result.stdout);
  const content = readFileSync(workordersPath, "utf8");

  assert.equal(result.status, 0);
  assert.equal(summary.ok, true);
  assert.equal(summary.result, "workorders-written");
  assert.equal(summary.decision, "NO-GO");
  assert.match(content, /Basevora Commercial Launch Workorders/);
  assert.match(content, /Production Domain, TLS, And Public Routing/);
  assert.match(content, /Owner role: DevOps/);
  assert.match(content, /Blocked variables: PRODUCTION_DOMAIN/);
  assert.equal(content.includes("super-secret"), false);
  assert.equal(content.includes("app.basevora.example.com"), false);
});

test("commercial go-live check writes empty workorders when launch is GO", () => {
  const { readinessPath } = writeReadinessFile(sampleReadiness());
  const dir = mkdtempSync(join(tmpdir(), "basevora-launch-workorders-go-"));
  const workordersPath = join(dir, "commercial-launch-workorders.md");
  const result = spawnSync(
    process.execPath,
    [scriptPath, "--json", `--readiness=${readinessPath}`, `--write-workorders=${workordersPath}`],
    {
      env: { ...baseEnv, ...completeApprovalEnv() },
      encoding: "utf8"
    }
  );
  const summary = JSON.parse(result.stdout);
  const content = readFileSync(workordersPath, "utf8");

  assert.equal(result.status, 0);
  assert.equal(summary.ok, true);
  assert.equal(summary.decision, "GO");
  assert.match(content, /- None\. The current report is GO\./);
  assert.equal(content.includes("super-secret"), false);
  assert.equal(content.includes("app.basevora.example.com"), false);
});
