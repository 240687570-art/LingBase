import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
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
    LINGBASE_CONTROL_PLANE_TOKEN: "super-secret-control",
    VITE_LINGBASE_CONTROL_PLANE_TOKEN: "super-secret-control",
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
    REDIS_URL: "redis://redis:6379",
    SESSION_TTL_SECONDS: "604800",
    AUTH_DELIVERY_WEBHOOK_MAX_ATTEMPTS: "3",
    AUTH_DELIVERY_WEBHOOK_RETRY_DELAY_MS: "250",
    AUTH_EMAIL_RATE_LIMIT_MAX: "8",
    AUTH_EMAIL_RATE_LIMIT_WINDOW_MS: "60000",
    AUTH_REFRESH_RATE_LIMIT_MAX: "30",
    AUTH_REFRESH_RATE_LIMIT_WINDOW_MS: "60000"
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
      "LINGBASE_CONTROL_PLANE_TOKEN=super-secret-control",
      "VITE_LINGBASE_CONTROL_PLANE_TOKEN=super-secret-control",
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
      "REDIS_URL=redis://redis:6379",
      "SESSION_TTL_SECONDS=604800",
      "AUTH_DELIVERY_WEBHOOK_MAX_ATTEMPTS=3",
      "AUTH_DELIVERY_WEBHOOK_RETRY_DELAY_MS=250",
      "AUTH_EMAIL_RATE_LIMIT_MAX=8",
      "AUTH_EMAIL_RATE_LIMIT_WINDOW_MS=60000",
      "AUTH_REFRESH_RATE_LIMIT_MAX=30",
      "AUTH_REFRESH_RATE_LIMIT_WINDOW_MS=60000"
    ].join("\n")
  );

  const result = runCheck({}, [`--env-file=${envPath}`]);

  assert.equal(result.status, 0);
  assert.equal(result.report.ok, true);
  assert.equal(result.report.result, "pass");
  assert.equal(result.report.source, "env-file");
  assert.equal(result.stdout.includes("super-secret"), false);
});

test("deployment check writes a safe env example template", () => {
  const dir = mkdtempSync(join(tmpdir(), "lingbase-deploy-example-"));
  const envPath = join(dir, "deployment.env.example");
  const result = spawnSync(process.execPath, [scriptPath, "--json", `--write-env-example=${envPath}`], {
    env: baseEnv,
    encoding: "utf8"
  });
  const report = JSON.parse(result.stdout);
  const content = readFileSync(envPath, "utf8");

  assert.equal(result.status, 0);
  assert.equal(report.ok, true);
  assert.equal(report.result, "template-written");
  assert.equal(report.summary.required > 0, true);
  assert.match(content, /DATABASE_URL=postgres:\/\/lingbase:REPLACE_ME@postgres:5432\/lingbase/);
  assert.match(content, /LINGBASE_CONTROL_PLANE_TOKEN=REPLACE_WITH_RANDOM_32_BYTES/);
  assert.match(content, /VITE_LINGBASE_CONTROL_PLANE_TOKEN=REPLACE_WITH_RANDOM_32_BYTES/);
  assert.match(content, /AUTH_RETURN_TEST_TOKENS=false/);
  assert.match(content, /AUTH_DELIVERY_PROVIDER=webhook/);
  assert.match(content, /S3_SECRET_KEY=REPLACE_WITH_S3_SECRET_KEY/);
  assert.match(content, /AUTH_EMAIL_RATE_LIMIT_MAX=8/);
  assert.match(content, /AUTH_REFRESH_RATE_LIMIT_MAX=30/);
  assert.equal(content.includes("super-secret"), false);
});

test("deployment check writes a non-secret handover manifest", () => {
  const dir = mkdtempSync(join(tmpdir(), "lingbase-deploy-manifest-"));
  const envPath = join(dir, "deployment.env");
  const manifestPath = join(dir, "handover.json");
  writeFileSync(
    envPath,
    [
      "DATABASE_URL=postgres://user:pass@example.com:5432/lingbase",
      "API_KEY_PEPPER=super-secret-pepper",
      "JWT_SECRET=super-secret-jwt",
      "LINGBASE_CONTROL_PLANE_TOKEN=super-secret-control",
      "VITE_LINGBASE_CONTROL_PLANE_TOKEN=super-secret-control",
      "AUTH_RETURN_TEST_TOKENS=false",
      "AUTH_DELIVERY_PROVIDER=webhook",
      "AUTH_DELIVERY_WEBHOOK_URL=https://notify.example.com/lingbase",
      "AUTH_DELIVERY_WEBHOOK_SECRET=super-secret-webhook",
      "S3_ENDPOINT=https://s3.example.com",
      "S3_ACCESS_KEY=super-secret-access",
      "S3_SECRET_KEY=super-secret-storage",
      "S3_BUCKET=lingbase-private"
    ].join("\n")
  );

  const result = spawnSync(
    process.execPath,
    [scriptPath, "--json", `--env-file=${envPath}`, `--write-handover-manifest=${manifestPath}`],
    {
      env: baseEnv,
      encoding: "utf8"
    }
  );
  const report = JSON.parse(result.stdout);
  const manifest = JSON.parse(readFileSync(manifestPath, "utf8"));
  const manifestText = JSON.stringify(manifest);

  assert.equal(result.status, 0);
  assert.equal(report.ok, true);
  assert.equal(report.result, "manifest-written");
  assert.equal(report.readiness, "pass-with-warnings");
  assert.equal(manifest.kind, "lingbase-private-deployment-handover");
  assert.equal(manifest.source, "env-file");
  assert.equal(manifest.required.every((item) => item.status === "ok"), true);
  assert.equal(manifestText.includes("super-secret"), false);
  assert.equal(manifestText.includes("user:pass"), false);
  assert.equal(manifest.secretBoundary.length > 0, true);
});

test("deployment check writes a readable non-secret handover report", () => {
  const dir = mkdtempSync(join(tmpdir(), "lingbase-deploy-report-"));
  const envPath = join(dir, "deployment.env");
  const reportPath = join(dir, "handover.md");
  writeFileSync(
    envPath,
    [
      "DATABASE_URL=postgres://user:pass@example.com:5432/lingbase",
      "API_KEY_PEPPER=super-secret-pepper",
      "JWT_SECRET=super-secret-jwt",
      "LINGBASE_CONTROL_PLANE_TOKEN=super-secret-control",
      "VITE_LINGBASE_CONTROL_PLANE_TOKEN=super-secret-control",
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
      "REDIS_URL=redis://redis:6379",
      "SESSION_TTL_SECONDS=604800",
      "AUTH_DELIVERY_WEBHOOK_MAX_ATTEMPTS=3",
      "AUTH_DELIVERY_WEBHOOK_RETRY_DELAY_MS=250",
      "AUTH_EMAIL_RATE_LIMIT_MAX=8",
      "AUTH_EMAIL_RATE_LIMIT_WINDOW_MS=60000",
      "AUTH_REFRESH_RATE_LIMIT_MAX=30",
      "AUTH_REFRESH_RATE_LIMIT_WINDOW_MS=60000"
    ].join("\n")
  );

  const result = spawnSync(
    process.execPath,
    [scriptPath, "--json", `--env-file=${envPath}`, `--write-handover-report=${reportPath}`],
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
  assert.equal(summary.readiness, "pass");
  assert.match(content, /# LingBase Private Deployment Handover/);
  assert.match(content, /## Secret Boundary/);
  assert.match(content, /\| DATABASE_URL \| ok \|/);
  assert.equal(content.includes("super-secret"), false);
  assert.equal(content.includes("user:pass"), false);
});

test("deployment check writes a non-secret acceptance checklist", () => {
  const dir = mkdtempSync(join(tmpdir(), "lingbase-deploy-acceptance-"));
  const envPath = join(dir, "deployment.env");
  const checklistPath = join(dir, "acceptance.md");
  writeFileSync(
    envPath,
    [
      "DATABASE_URL=postgres://user:pass@example.com:5432/lingbase",
      "API_KEY_PEPPER=super-secret-pepper",
      "JWT_SECRET=super-secret-jwt",
      "LINGBASE_CONTROL_PLANE_TOKEN=super-secret-control",
      "VITE_LINGBASE_CONTROL_PLANE_TOKEN=super-secret-control",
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
      "REDIS_URL=redis://redis:6379",
      "SESSION_TTL_SECONDS=604800",
      "AUTH_DELIVERY_WEBHOOK_MAX_ATTEMPTS=3",
      "AUTH_DELIVERY_WEBHOOK_RETRY_DELAY_MS=250",
      "AUTH_EMAIL_RATE_LIMIT_MAX=8",
      "AUTH_EMAIL_RATE_LIMIT_WINDOW_MS=60000",
      "AUTH_REFRESH_RATE_LIMIT_MAX=30",
      "AUTH_REFRESH_RATE_LIMIT_WINDOW_MS=60000"
    ].join("\n")
  );

  const result = spawnSync(
    process.execPath,
    [scriptPath, "--json", `--env-file=${envPath}`, `--write-acceptance-checklist=${checklistPath}`],
    {
      env: baseEnv,
      encoding: "utf8"
    }
  );
  const summary = JSON.parse(result.stdout);
  const content = readFileSync(checklistPath, "utf8");

  assert.equal(result.status, 0);
  assert.equal(summary.ok, true);
  assert.equal(summary.result, "acceptance-checklist-written");
  assert.equal(summary.readiness, "pass");
  assert.match(content, /# LingBase Private Deployment Acceptance Checklist/);
  assert.match(content, /- \[ \] API health endpoint returns OK\./);
  assert.match(content, /## Sign-off/);
  assert.equal(content.includes("super-secret"), false);
  assert.equal(content.includes("user:pass"), false);
});

test("deployment check writes a non-secret package manifest", () => {
  const dir = mkdtempSync(join(tmpdir(), "lingbase-deploy-package-"));
  const envPath = join(dir, "deployment.env");
  const packagePath = join(dir, "package.json");
  writeFileSync(
    envPath,
    [
      "DATABASE_URL=postgres://user:pass@example.com:5432/lingbase",
      "API_KEY_PEPPER=super-secret-pepper",
      "JWT_SECRET=super-secret-jwt",
      "LINGBASE_CONTROL_PLANE_TOKEN=super-secret-control",
      "VITE_LINGBASE_CONTROL_PLANE_TOKEN=super-secret-control",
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
      "REDIS_URL=redis://redis:6379",
      "SESSION_TTL_SECONDS=604800",
      "AUTH_DELIVERY_WEBHOOK_MAX_ATTEMPTS=3",
      "AUTH_DELIVERY_WEBHOOK_RETRY_DELAY_MS=250",
      "AUTH_EMAIL_RATE_LIMIT_MAX=8",
      "AUTH_EMAIL_RATE_LIMIT_WINDOW_MS=60000",
      "AUTH_REFRESH_RATE_LIMIT_MAX=30",
      "AUTH_REFRESH_RATE_LIMIT_WINDOW_MS=60000"
    ].join("\n")
  );

  const result = spawnSync(
    process.execPath,
    [scriptPath, "--json", `--env-file=${envPath}`, `--write-package-manifest=${packagePath}`],
    {
      env: baseEnv,
      encoding: "utf8"
    }
  );
  const summary = JSON.parse(result.stdout);
  const manifest = JSON.parse(readFileSync(packagePath, "utf8"));
  const manifestText = JSON.stringify(manifest);

  assert.equal(result.status, 0);
  assert.equal(summary.ok, true);
  assert.equal(summary.result, "package-manifest-written");
  assert.equal(summary.readiness, "pass");
  assert.equal(manifest.kind, "lingbase-private-deployment-package");
  assert.equal(manifest.artifacts.some((artifact) => artifact.name === "deployment-acceptance.md"), true);
  assert.equal(manifest.artifacts.some((artifact) => artifact.name === "backup-manifest.json"), true);
  assert.equal(manifest.packageRules.length > 0, true);
  assert.equal(manifestText.includes("super-secret"), false);
  assert.equal(manifestText.includes("user:pass"), false);
});

test("deployment check writes a non-secret backup manifest", () => {
  const dir = mkdtempSync(join(tmpdir(), "lingbase-backup-manifest-"));
  const envPath = join(dir, "deployment.env");
  const backupPath = join(dir, "backup-manifest.json");
  writeFileSync(
    envPath,
    [
      "DATABASE_URL=postgres://user:pass@example.com:5432/lingbase",
      "API_KEY_PEPPER=super-secret-pepper",
      "JWT_SECRET=super-secret-jwt",
      "LINGBASE_CONTROL_PLANE_TOKEN=super-secret-control",
      "VITE_LINGBASE_CONTROL_PLANE_TOKEN=super-secret-control",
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
      "REDIS_URL=redis://redis:6379",
      "SESSION_TTL_SECONDS=604800",
      "AUTH_DELIVERY_WEBHOOK_MAX_ATTEMPTS=3",
      "AUTH_DELIVERY_WEBHOOK_RETRY_DELAY_MS=250",
      "AUTH_EMAIL_RATE_LIMIT_MAX=8",
      "AUTH_EMAIL_RATE_LIMIT_WINDOW_MS=60000",
      "AUTH_REFRESH_RATE_LIMIT_MAX=30",
      "AUTH_REFRESH_RATE_LIMIT_WINDOW_MS=60000"
    ].join("\n")
  );

  const result = spawnSync(
    process.execPath,
    [scriptPath, "--json", `--env-file=${envPath}`, `--write-backup-manifest=${backupPath}`],
    {
      env: baseEnv,
      encoding: "utf8"
    }
  );
  const summary = JSON.parse(result.stdout);
  const manifest = JSON.parse(readFileSync(backupPath, "utf8"));
  const manifestText = JSON.stringify(manifest);

  assert.equal(result.status, 0);
  assert.equal(summary.result, "backup-manifest-written");
  assert.equal(summary.targets, 4);
  assert.equal(manifest.kind, "lingbase-private-deployment-backup-manifest");
  assert.equal(manifest.targets.some((target) => target.name.includes("Postgres")), true);
  assert.equal(manifestText.includes("super-secret"), false);
  assert.equal(manifestText.includes("user:pass"), false);
});

test("deployment check writes a complete non-secret package directory", () => {
  const dir = mkdtempSync(join(tmpdir(), "lingbase-deploy-package-dir-"));
  const envPath = join(dir, "deployment.env");
  const packageDir = join(dir, "package");
  writeFileSync(
    envPath,
    [
      "DATABASE_URL=postgres://user:pass@example.com:5432/lingbase",
      "API_KEY_PEPPER=super-secret-pepper",
      "JWT_SECRET=super-secret-jwt",
      "LINGBASE_CONTROL_PLANE_TOKEN=super-secret-control",
      "VITE_LINGBASE_CONTROL_PLANE_TOKEN=super-secret-control",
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
      "REDIS_URL=redis://redis:6379",
      "SESSION_TTL_SECONDS=604800",
      "AUTH_DELIVERY_WEBHOOK_MAX_ATTEMPTS=3",
      "AUTH_DELIVERY_WEBHOOK_RETRY_DELAY_MS=250",
      "AUTH_EMAIL_RATE_LIMIT_MAX=8",
      "AUTH_EMAIL_RATE_LIMIT_WINDOW_MS=60000",
      "AUTH_REFRESH_RATE_LIMIT_MAX=30",
      "AUTH_REFRESH_RATE_LIMIT_WINDOW_MS=60000"
    ].join("\n")
  );

  const result = spawnSync(
    process.execPath,
    [scriptPath, "--json", `--env-file=${envPath}`, `--write-package-dir=${packageDir}`],
    {
      env: baseEnv,
      encoding: "utf8"
    }
  );
  const summary = JSON.parse(result.stdout);
  const expectedFiles = [
    "deployment.env.example",
    "deployment-handover.json",
    "deployment-handover.md",
    "deployment-acceptance.md",
    "backup-manifest.json",
    "deployment-package.json",
    "deployment-package-checksums.json"
  ];
  const allContent = expectedFiles.map((file) => readFileSync(join(packageDir, file), "utf8")).join("\n");
  const checksumManifest = JSON.parse(readFileSync(join(packageDir, "deployment-package-checksums.json"), "utf8"));

  assert.equal(result.status, 0);
  assert.equal(summary.ok, true);
  assert.equal(summary.result, "package-written");
  assert.equal(summary.readiness, "pass");
  assert.equal(summary.files.length, expectedFiles.length);
  assert.equal(expectedFiles.every((file) => existsSync(join(packageDir, file))), true);
  assert.equal(checksumManifest.kind, "lingbase-private-deployment-package-checksums");
  assert.equal(checksumManifest.artifacts.length, expectedFiles.length - 1);
  assert.equal(checksumManifest.artifacts.every((artifact) => /^[a-f0-9]{64}$/.test(artifact.sha256)), true);
  assert.equal(allContent.includes("super-secret"), false);
  assert.equal(allContent.includes("user:pass"), false);
});
