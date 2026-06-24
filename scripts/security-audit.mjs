#!/usr/bin/env node
/**
 * Security audit script for production environment.
 * Checks for common misconfigurations and security issues.
 */

import { readFileSync, existsSync } from "node:fs";
import { resolve } from "node:path";

const envFile = process.argv[2] ?? "infra/production/.env.production";

if (!existsSync(envFile)) {
  console.error(`Error: ${envFile} not found.`);
  console.error("Usage: node scripts/security-audit.mjs [path-to-env-file]");
  process.exit(1);
}

const content = readFileSync(envFile, "utf8");
const env = {};
for (const line of content.split("\n")) {
  const trimmed = line.trim();
  if (!trimmed || trimmed.startsWith("#")) continue;
  const eqIndex = trimmed.indexOf("=");
  if (eqIndex === -1) continue;
  const key = trimmed.slice(0, eqIndex);
  const value = trimmed.slice(eqIndex + 1);
  env[key] = value;
}

const issues = [];
const warnings = [];
const passed = [];

// Check critical secrets are not default/empty
const criticalSecrets = [
  { key: "API_KEY_PEPPER", desc: "API key pepper" },
  { key: "JWT_SECRET", desc: "JWT signing secret" },
  { key: "LINGBASE_CONTROL_PLANE_TOKEN", desc: "Control plane token" },
  { key: "POSTGRES_PASSWORD", desc: "PostgreSQL password" },
  { key: "S3_SECRET_KEY", desc: "S3/MinIO secret key" },
  { key: "MINIO_ROOT_PASSWORD", desc: "MinIO root password" }
];

for (const { key, desc } of criticalSecrets) {
  const value = env[key];
  if (!value || value === "" || value.startsWith("replace_with")) {
    issues.push(`[CRITICAL] ${desc} (${key}) is not configured`);
  } else if (value.length < 32) {
    warnings.push(`[WARNING] ${desc} (${key}) is shorter than 32 characters`);
  } else {
    passed.push(`[OK] ${desc} is configured`);
  }
}

// Check auth delivery is not using test tokens
if (env.AUTH_RETURN_TEST_TOKENS === "true") {
  issues.push("[CRITICAL] AUTH_RETURN_TEST_TOKENS=true in production");
} else {
  passed.push("[OK] Test tokens disabled");
}

// Check webhook secret is set when webhook is enabled
if (env.AUTH_DELIVERY_PROVIDER === "webhook") {
  if (!env.AUTH_DELIVERY_WEBHOOK_URL) {
    issues.push("[CRITICAL] Webhook delivery enabled but AUTH_DELIVERY_WEBHOOK_URL is empty");
  } else {
    passed.push("[OK] Webhook URL configured");
  }
  if (!env.AUTH_DELIVERY_WEBHOOK_SECRET) {
    warnings.push("[WARNING] Webhook delivery enabled but AUTH_DELIVERY_WEBHOOK_SECRET is empty (signatures disabled)");
  } else {
    passed.push("[OK] Webhook secret configured");
  }
}

// Check SMTP credentials
if (env.AUTH_DELIVERY_PROVIDER === "smtp") {
  if (!env.AUTH_SMTP_HOST) {
    issues.push("[CRITICAL] SMTP delivery enabled but AUTH_SMTP_HOST is empty");
  }
  if (!env.AUTH_EMAIL_FROM) {
    warnings.push("[WARNING] SMTP delivery enabled but AUTH_EMAIL_FROM is empty");
  }
}

// Check public signup
if (env.PUBLIC_SIGNUP_ENABLED === "true") {
  warnings.push("[WARNING] Public signup is enabled - ensure rate limiting is configured");
} else {
  passed.push("[OK] Public signup disabled");
}

// Check AI relay configuration
if (env.AI_RELAY_PROVIDER && env.AI_RELAY_PROVIDER !== "none") {
  if (!env.AI_RELAY_API_KEY) {
    warnings.push("[WARNING] AI relay provider set but API key is empty");
  }
  passed.push("[OK] AI relay provider configured");
}

// Check payment provider keys
const paymentKeys = [
  { key: "WECHAT_PAY_PRIVATE_KEY_PATH", desc: "WeChat Pay private key" },
  { key: "ALIPAY_PRIVATE_KEY", desc: "Alipay private key" }
];

for (const { key, desc } of paymentKeys) {
  if (env[key] && !env[key].startsWith("replace_with")) {
    passed.push(`[OK] ${desc} configured`);
  }
}

// Check Redis URL for security
if (env.REDIS_URL && env.REDIS_URL.includes("localhost")) {
  warnings.push("[WARNING] Redis URL points to localhost - ensure this is intentional for production");
}

// Check database URL
if (env.DATABASE_URL && (env.DATABASE_URL.includes("localhost") || env.DATABASE_URL.includes("127.0.0.1"))) {
  warnings.push("[WARNING] Database URL points to localhost - ensure this is intentional for production");
}

// Output results
console.log("\n=== LingBase Security Audit ===\n");

if (issues.length > 0) {
  console.log("ISSUES (must fix before production):\n");
  for (const issue of issues) console.log(`  ${issue}`);
  console.log();
}

if (warnings.length > 0) {
  console.log("WARNINGS (review recommended):\n");
  for (const warning of warnings) console.log(`  ${warning}`);
  console.log();
}

if (passed.length > 0) {
  console.log("PASSED:\n");
  for (const p of passed) console.log(`  ${p}`);
  console.log();
}

console.log(`\nSummary: ${issues.length} issues, ${warnings.length} warnings, ${passed.length} passed\n`);

if (issues.length > 0) {
  console.log("RESULT: FAIL - Critical issues must be resolved before production deployment.");
  process.exit(1);
} else {
  console.log("RESULT: PASS - No critical issues found.");
  process.exit(0);
}
