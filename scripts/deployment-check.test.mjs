import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const scriptPath = fileURLToPath(new URL("./deployment-check.mjs", import.meta.url));
const baseEnv = {
  PATH: process.env.PATH,
  SystemRoot: process.env.SystemRoot,
  ComSpec: process.env.ComSpec
};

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

test("deployment check blocks when required configuration is missing", () => {
  const result = runCheck({});

  assert.equal(result.status, 1);
  assert.equal(result.report.ok, false);
  assert.equal(result.report.result, "blocked");
  assert.equal(result.report.summary.missingOrInvalidRequired > 0, true);
  assert.equal(result.stdout.includes("super-secret"), false);
});

test("deployment check passes with complete private deployment configuration", () => {
  const result = runCheck({
    DATABASE_URL: "postgres://user:pass@example.com:5432/lingbase",
    API_KEY_PEPPER: "super-secret-pepper",
    JWT_SECRET: "super-secret-jwt",
    AUTH_RETURN_TEST_TOKENS: "false",
    AUTH_DELIVERY_PROVIDER: "webhook",
    AUTH_DELIVERY_WEBHOOK_URL: "https://notify.example.com/lingbase",
    AUTH_DELIVERY_WEBHOOK_SECRET: "super-secret-webhook",
    S3_ENDPOINT: "https://s3.example.com",
    S3_ACCESS_KEY: "super-secret-access",
    S3_SECRET_KEY: "super-secret-storage",
    S3_BUCKET: "lingbase-private",
    LINGBASE_PUBLIC_API_URL: "https://api.example.com",
    S3_REGION: "cn-east-1",
    SESSION_TTL_SECONDS: "604800"
  });

  assert.equal(result.status, 0);
  assert.equal(result.report.ok, true);
  assert.equal(result.report.result, "pass");
  assert.equal(result.report.summary.missingOrInvalidRequired, 0);
  assert.equal(result.report.summary.missingRecommended, 0);
  assert.equal(result.stdout.includes("super-secret"), false);
});

test("deployment check reads complete configuration from env file", () => {
  const dir = mkdtempSync(join(tmpdir(), "lingbase-deploy-"));
  const envPath = join(dir, "deployment.env");
  writeFileSync(
    envPath,
    [
      "DATABASE_URL=postgres://user:pass@example.com:5432/lingbase",
      "API_KEY_PEPPER=super-secret-pepper",
      "JWT_SECRET=super-secret-jwt",
      "AUTH_RETURN_TEST_TOKENS=false",
      "AUTH_DELIVERY_PROVIDER=webhook",
      "AUTH_DELIVERY_WEBHOOK_URL=https://notify.example.com/lingbase",
      "AUTH_DELIVERY_WEBHOOK_SECRET=super-secret-webhook",
      "S3_ENDPOINT=https://s3.example.com",
      "S3_ACCESS_KEY=super-secret-access",
      "S3_SECRET_KEY=super-secret-storage",
      "S3_BUCKET=lingbase-private",
      "LINGBASE_PUBLIC_API_URL=https://api.example.com",
      "S3_REGION=cn-east-1",
      "SESSION_TTL_SECONDS=604800"
    ].join("\n")
  );

  const result = runCheck({}, [`--env-file=${envPath}`]);

  assert.equal(result.status, 0);
  assert.equal(result.report.ok, true);
  assert.equal(result.report.result, "pass");
  assert.equal(result.report.source, "env-file");
  assert.equal(result.stdout.includes("super-secret"), false);
});
