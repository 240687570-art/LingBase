import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const scriptPath = fileURLToPath(new URL("./commercial-approval-gates.mjs", import.meta.url));
const baseEnv = Object.fromEntries(
  Object.entries({
    PATH: process.env.PATH,
    SystemRoot: process.env.SystemRoot,
    ComSpec: process.env.ComSpec
  }).filter(([, value]) => value !== undefined)
);

function completeEnv() {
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

function completeIntakeMarkdown() {
  return [
    "# Basevora Commercial Approval Intake",
    "",
    "## Production Domain, TLS, And Public Routing",
    "",
    "| Variable | Expected | Approval Value | Evidence Or Reference |",
    "| --- | --- | --- | --- |",
    "| PRODUCTION_DOMAIN | configured | app.basevora.example.com | DNS record approved |",
    "| LINGBASE_PUBLIC_API_URL | https public URL | https://api.basevora.example.com | API route approved |",
    "| BASEVORA_PUBLIC_SITE_URL or LINGBASE_PUBLIC_SITE_URL | https public URL | https://app.basevora.example.com | Dashboard route approved |",
    "| TLS_CERTIFICATE_STATUS | issued | issued | Certificate issued |",
    "",
    "## Provider Credentials And Secret Ownership",
    "",
    "| Variable | Expected | Approval Value | Evidence Or Reference |",
    "| --- | --- | --- | --- |",
    "| PRODUCTION_SECRET_MANAGER | configured | customer-secret-manager | Secret manager approved |",
    "| PRODUCTION_SECRETS_OWNER | configured | ops-owner | Owner approved |",
    "| PROVIDER_CREDENTIALS_OWNER | configured | provider-owner | Owner approved |",
    "| PROVIDER_CREDENTIALS_APPROVED | true | true | Provider approvals recorded |",
    "",
    "## Monitoring And Alert Ownership",
    "",
    "| Variable | Expected | Approval Value | Evidence Or Reference |",
    "| --- | --- | --- | --- |",
    "| MONITORING_OWNER | configured | sre-owner | Monitoring owner approved |",
    "| ALERT_CHANNEL | configured | launch-alerts | Alert channel approved |",
    "| API_MONITORING_URL | configured | https://monitoring.example.com/basevora/api | Dashboard registered |",
    "| PAYMENT_ALERT_OWNER | configured | payment-owner | Owner approved |",
    "| SMS_ALERT_OWNER | configured | sms-owner | Owner approved |",
    "| AI_RELAY_ALERT_OWNER | configured | ai-owner | Owner approved |",
    "",
    "## Backup, Restore, Retention, RPO, And RTO",
    "",
    "| Variable | Expected | Approval Value | Evidence Or Reference |",
    "| --- | --- | --- | --- |",
    "| BACKUP_OWNER | configured | backup-owner | Owner approved |",
    "| BACKUP_RETENTION_DAYS | positive number | 30 | Policy approved |",
    "| BACKUP_RESTORE_DRILL_STATUS | passed | passed | Restore drill passed |",
    "| RPO_MINUTES | positive number | 15 | RPO approved |",
    "| RTO_MINUTES | positive number | 60 | RTO approved |",
    "",
    "## Payment, Pricing, Support, SLA, And Legal Approval",
    "",
    "| Variable | Expected | Approval Value | Evidence Or Reference |",
    "| --- | --- | --- | --- |",
    "| COMMERCIAL_APPROVAL_OWNER | configured | founder | Launch approval recorded |",
    "| SUPPORT_OWNER | configured | support-owner | Support owner approved |",
    "| PRICING_APPROVED | true | true | Pricing approved |",
    "| SLA_APPROVED | true | true | SLA approved |",
    "| LEGAL_COPY_APPROVED | true | true | Legal copy approved |",
    "| REFUND_POLICY_APPROVED | true | true | Refund policy approved |",
    ""
  ].join("\n");
}

function runCheck(env, args = []) {
  const result = spawnSync(process.execPath, [scriptPath, "--json", ...args], {
    env: { ...baseEnv, ...env },
    encoding: "utf8"
  });
  return {
    ...result,
    report: JSON.parse(result.stdout)
  };
}

test("commercial approval gates block when approvals are missing", () => {
  const result = runCheck({});

  assert.equal(result.status, 1);
  assert.equal(result.report.ok, false);
  assert.equal(result.report.result, "blocked");
  assert.equal(result.report.summary.blocked > 0, true);
  assert.equal(result.report.summary.gatesBlocked, 5);
  assert.equal(result.stdout.includes("super-secret"), false);
});

test("commercial approval gates pass with complete approvals without printing values", () => {
  const result = runCheck(completeEnv());

  assert.equal(result.status, 0);
  assert.equal(result.report.ok, true);
  assert.equal(result.report.result, "pass");
  assert.equal(result.report.summary.blocked, 0);
  assert.equal(result.report.summary.gatesPassed, 5);
  assert.equal(result.stdout.includes("super-secret"), false);
  assert.equal(result.stdout.includes("app.basevora.example.com"), false);
});

test("commercial approval gates read approvals from env file", () => {
  const dir = mkdtempSync(join(tmpdir(), "basevora-approval-env-"));
  const envPath = join(dir, "commercial-approval.env");
  writeFileSync(
    envPath,
    Object.entries(completeEnv())
      .map(([key, value]) => `${key}=${value}`)
      .join("\n"),
    "utf8"
  );

  const result = runCheck({}, [`--env-file=${envPath}`]);

  assert.equal(result.status, 0);
  assert.equal(result.report.ok, true);
  assert.equal(result.report.result, "pass");
  assert.equal(result.report.source, "env-file");
  assert.equal(result.stdout.includes("super-secret"), false);
});

test("commercial approval gates write a safe env example template", () => {
  const dir = mkdtempSync(join(tmpdir(), "basevora-approval-template-"));
  const envPath = join(dir, "commercial-approval.env.example");
  const result = runCheck({}, [`--write-env-example=${envPath}`]);
  const content = readFileSync(envPath, "utf8");

  assert.equal(result.status, 0);
  assert.equal(result.report.ok, true);
  assert.equal(result.report.result, "template-written");
  assert.match(content, /LINGBASE_PUBLIC_API_URL=https:\/\/api\.basevora\.example\.com/);
  assert.match(content, /PROVIDER_CREDENTIALS_APPROVED=false/);
  assert.match(content, /BACKUP_RESTORE_DRILL_STATUS=pending/);
  assert.match(content, /PRICING_APPROVED=false/);
  assert.equal(content.includes("super-secret"), false);
});

test("commercial approval gates write a fillable approval intake form", () => {
  const dir = mkdtempSync(join(tmpdir(), "basevora-approval-intake-"));
  const intakePath = join(dir, "commercial-approval-intake.md");
  const result = runCheck(completeEnv(), [`--write-intake=${intakePath}`]);
  const content = readFileSync(intakePath, "utf8");

  assert.equal(result.status, 0);
  assert.equal(result.report.ok, true);
  assert.equal(result.report.result, "intake-written");
  assert.match(content, /Basevora Commercial Approval Intake/);
  assert.match(content, /Owner role: DevOps/);
  assert.match(content, /\| PRODUCTION_DOMAIN \| configured \|  \|  \|/);
  assert.match(content, /Do not paste raw provider credentials/);
  assert.equal(content.includes("super-secret"), false);
  assert.equal(content.includes("app.basevora.example.com"), false);
});

test("commercial approval gates write a blocked env draft from blank intake", () => {
  const dir = mkdtempSync(join(tmpdir(), "basevora-approval-env-from-blank-intake-"));
  const intakePath = join(dir, "commercial-approval-intake.md");
  const envPath = join(dir, "commercial-approval.env");
  runCheck({}, [`--write-intake=${intakePath}`]);

  const result = runCheck({}, [`--intake-file=${intakePath}`, `--write-env-from-intake=${envPath}`]);
  const content = readFileSync(envPath, "utf8");

  assert.equal(result.status, 1);
  assert.equal(result.report.ok, false);
  assert.equal(result.report.result, "env-from-intake-blocked");
  assert.equal(result.report.summary.missing > 0, true);
  assert.match(content, /# Missing approval values/);
  assert.match(content, /# PRODUCTION_DOMAIN=/);
  assert.equal(content.includes("super-secret"), false);
});

test("commercial approval gates write a complete env from filled intake", () => {
  const dir = mkdtempSync(join(tmpdir(), "basevora-approval-env-from-intake-"));
  const intakePath = join(dir, "commercial-approval-intake.md");
  const envPath = join(dir, "commercial-approval.env");
  writeFileSync(intakePath, completeIntakeMarkdown(), "utf8");

  const result = runCheck({}, [`--intake-file=${intakePath}`, `--write-env-from-intake=${envPath}`]);
  const content = readFileSync(envPath, "utf8");

  assert.equal(result.status, 0);
  assert.equal(result.report.ok, true);
  assert.equal(result.report.result, "env-from-intake-written");
  assert.equal(result.report.summary.missing, 0);
  assert.match(content, /PRODUCTION_DOMAIN=app\.basevora\.example\.com/);
  assert.match(content, /LINGBASE_PUBLIC_SITE_URL=https:\/\/app\.basevora\.example\.com/);
  assert.doesNotMatch(content, /BASEVORA_PUBLIC_SITE_URL=/);
  assert.equal(result.stdout.includes("app.basevora.example.com"), false);
});

test("commercial approval gates reject secret-looking intake values", () => {
  const dir = mkdtempSync(join(tmpdir(), "basevora-approval-secret-intake-"));
  const intakePath = join(dir, "commercial-approval-intake.md");
  const envPath = join(dir, "commercial-approval.env");
  writeFileSync(
    intakePath,
    completeIntakeMarkdown().replace("customer-secret-manager", "sk-proj-secretsecretsecretsecret"),
    "utf8"
  );

  const result = runCheck({}, [`--intake-file=${intakePath}`, `--write-env-from-intake=${envPath}`]);

  assert.equal(result.status, 1);
  assert.equal(result.report.ok, false);
  assert.equal(result.report.result, "error");
  assert.match(result.report.error, /matched OpenAI-style project key/);
  assert.equal(result.stdout.includes("sk-proj-secretsecretsecretsecret"), false);
});

test("commercial approval gates write a blocked checklist without failing generation", () => {
  const dir = mkdtempSync(join(tmpdir(), "basevora-approval-checklist-blocked-"));
  const checklistPath = join(dir, "commercial-approval-checklist.md");
  const result = runCheck({}, [`--write-checklist=${checklistPath}`]);
  const content = readFileSync(checklistPath, "utf8");

  assert.equal(result.status, 0);
  assert.equal(result.report.ok, true);
  assert.equal(result.report.result, "checklist-written");
  assert.equal(result.report.readiness, "blocked");
  assert.match(content, /Result: BLOCKED/);
  assert.match(content, /Production Domain, TLS, And Public Routing/);
  assert.equal(content.includes("super-secret"), false);
});

test("commercial approval gates write a passing checklist without printing values", () => {
  const dir = mkdtempSync(join(tmpdir(), "basevora-approval-checklist-pass-"));
  const checklistPath = join(dir, "commercial-approval-checklist.md");
  const result = runCheck(completeEnv(), [`--write-checklist=${checklistPath}`]);
  const content = readFileSync(checklistPath, "utf8");

  assert.equal(result.status, 0);
  assert.equal(result.report.ok, true);
  assert.equal(result.report.result, "checklist-written");
  assert.equal(result.report.readiness, "pass");
  assert.match(content, /Result: PASS/);
  assert.equal(content.includes("super-secret"), false);
  assert.equal(content.includes("app.basevora.example.com"), false);
});
