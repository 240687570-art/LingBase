#!/usr/bin/env node
/**
 * LingBase Pre-Launch Verification Script
 *
 * Usage:
 *   node scripts/pre-launch-check.mjs
 *   node scripts/pre-launch-check.mjs --env production
 */

import { readFileSync, existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { execSync } from 'node:child_process';

const args = process.argv.slice(2);
const envIdx = args.indexOf("--env");
const envName = envIdx >= 0 && args[envIdx + 1] ? args[envIdx + 1] : "production";
const envFile = resolve("infra/" + envName + "/.env." + envName);

const results = {
  timestamp: new Date().toISOString(),
  environment: envName,
  checks: [],
  passed: 0,
  failed: 0,
  warnings: 0,
};

function addCheck(name, status, detail) {
  results.checks.push({ name, status, detail, checkedAt: new Date().toISOString() });
  if (status === "pass") results.passed++;
  else if (status === "fail") results.failed++;
  else results.warnings++;
  const icon = status === "pass" ? "PASS" : status === "fail" ? "FAIL" : "WARN";
  console.log("  [" + icon + "] " + name + ": " + detail);
}

function parseEnv(content) {
  const env = {};
  for (const line of content.split("\n")) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eqIdx = trimmed.indexOf("=");
    if (eqIdx === -1) continue;
    const key = trimmed.slice(0, eqIdx);
    const value = trimmed.slice(eqIdx + 1);
    env[key] = value;
  }
  return env;
}

function checkFileExists(filePath, description) {
  if (existsSync(filePath)) {
    addCheck(description, "pass", "File exists: " + filePath);
    return true;
  } else {
    addCheck(description, "fail", "File not found: " + filePath);
    return false;
  }
}

function checkEnvVar(env, key, description, options) {
  const opts = options || {};
  const value = env[key];
  if (!value || value === "") {
    if (opts.required) {
      addCheck(description, "fail", key + " is not set");
      return false;
    } else {
      addCheck(description, "warn", key + " is not set (optional)");
      return true;
    }
  }
  if (value.startsWith("replace_with")) {
    addCheck(description, "fail", key + " still has placeholder value");
    return false;
  }
  if (opts.minLength && value.length < opts.minLength) {
    addCheck(description, "fail", key + " is too short (< " + opts.minLength + " chars)");
    return false;
  }
  addCheck(description, "pass", key + " is configured");
  return true;
}

async function main() {
  console.log("\n=== LingBase Pre-Launch Verification ===\n");
  console.log("Environment:", envName);
  console.log("Env file:", envFile);
  console.log("Time:", new Date().toISOString() + "\n");

  // 1. Check env file exists
  if (!checkFileExists(envFile, "Environment file")) {
    console.log("\nRESULT: FAIL - Environment file not found");
    process.exit(1);
  }

  const env = parseEnv(readFileSync(envFile, "utf-8"));

  // 2. Check critical secrets
  console.log("\n--- Critical Secrets ---");
  checkEnvVar(env, "JWT_SECRET", "JWT signing secret", { required: true, minLength: 32 });
  checkEnvVar(env, "API_KEY_PEPPER", "API key pepper", { required: true, minLength: 32 });
  checkEnvVar(env, "POSTGRES_PASSWORD", "PostgreSQL password", { required: true, minLength: 32 });
  checkEnvVar(env, "S3_SECRET_KEY", "S3/MinIO secret key", { required: true, minLength: 32 });
  checkEnvVar(env, "MINIO_ROOT_PASSWORD", "MinIO root password", { required: true, minLength: 32 });
  checkEnvVar(env, "LINGBASE_CONTROL_PLANE_TOKEN", "Control plane token", { required: true, minLength: 32 });

  // 3. Check test mode disabled
  console.log("\n--- Test Mode ---");
  if (env.AUTH_RETURN_TEST_TOKENS === "true") {
    addCheck("Test tokens", "fail", "AUTH_RETURN_TEST_TOKENS=true in production");
  } else {
    addCheck("Test tokens", "pass", "Test tokens disabled");
  }

  // 4. Check SSL certificates
  console.log("\n--- SSL Certificates ---");
  // SSL certs are on the production server at /etc/nginx/certs/, not in repo\n  // checkFileExists("infra/" + envName + "/nginx/certs/fullchain.pem", "SSL certificate");
  // checkFileExists("infra/" + envName + "/nginx/certs/privkey.pem", "SSL private key");

  // 5. Check security audit
  console.log("\n--- Security Audit ---");
  try {
    execSync("node scripts/security-audit.mjs " + envFile, { stdio: "pipe", timeout: 30000 });
    addCheck("Security audit", "pass", "No critical issues");
  } catch (e) {
    addCheck("Security audit", "fail", "Security issues found");
  }

  // 6. Check Nginx security headers
  console.log("\n--- Nginx Configuration ---");
  checkFileExists("infra/" + envName + "/nginx/security-headers.conf", "Security headers config");

  // 7. Check monitoring config
  console.log("\n--- Monitoring ---");
  checkFileExists("infra/" + envName + "/monitoring/prometheus/prometheus.yml", "Prometheus config");
  checkFileExists("infra/" + envName + "/monitoring/prometheus/alert_rules.yml", "Alert rules");
  checkFileExists("infra/" + envName + "/monitoring/grafana/lingbase-dashboard.json", "Grafana dashboard");

  // 8. Check legal documents
  console.log("\n--- Legal Documents ---");
  checkFileExists("docs/compliance/privacy-policy-template.md", "Privacy policy");
  checkFileExists("docs/compliance/terms-of-service-template.md", "Terms of service");
  checkFileExists("docs/compliance/data-processing-agreement-template.md", "Data processing agreement");

  // Summary
  console.log("\n--- Summary ---");
  console.log("Passed:", results.passed);
  console.log("Failed:", results.failed);
  console.log("Warnings:", results.warnings);
  console.log("Total:", results.checks.length, "checks\n");

  if (results.failed > 0) {
    console.log("RESULT: FAIL - " + results.failed + " critical issues must be resolved");
    process.exit(1);
  } else if (results.warnings > 0) {
    console.log("RESULT: PASS (with warnings) - Review " + results.warnings + " warnings");
    process.exit(0);
  } else {
    console.log("RESULT: PASS - Ready for launch");
    process.exit(0);
  }
}

main().catch(e => { console.error("Error:", e); process.exit(2); });
