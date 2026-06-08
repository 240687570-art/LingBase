import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { writeCommercialLaunchPackage } from "./commercial-launch-package.mjs";

async function writeFixtureFile(root, path, content) {
  const { dirname } = await import("node:path");
  const { mkdir } = await import("node:fs/promises");
  const target = join(root, path);
  await mkdir(dirname(target), { recursive: true });
  await writeFile(target, content, "utf8");
}

async function writeLaunchPackageFixtures(root, overrides = {}) {
  const files = {
    "outputs/commercial-readiness-report.md": "# Readiness\n\nDecision: GO\n",
    "outputs/commercial-go-live-report.md": "# Go Live\n\nDecision: NO-GO\n",
    "outputs/commercial-approval-checklist.md": "# Approval\n\nResult: BLOCKED\n",
    "outputs/commercial-approval-intake.md": "# Approval Intake\n\nNo secrets here.\n",
    "outputs/commercial-launch-workorders.md": "# Workorders\n\nStatus: blocked\n",
    "outputs/commercial-approval.env.example": "PRODUCTION_DOMAIN=app.basevora.example.com\n",
    "outputs/commercial-readiness.json": '{ "ok": true, "status": "passed" }\n',
    "outputs/first-batch-user-launch-checklist.md": "# First Batch\n\nNo secrets here.\n",
    "docs/operations/commercial-readiness-smoke.md": "# Readiness Runbook\n",
    "docs/operations/commercial-approval-gates.md": "# Approval Runbook\n",
    "docs/operations/commercial-go-live-check.md": "# Go Live Runbook\n",
    "docs/operations/first-batch-user-launch-checklist.md": "# First Batch Runbook\n",
    ...overrides
  };

  for (const [path, content] of Object.entries(files)) {
    await writeFixtureFile(root, path, content);
  }
}

test("commercial launch package writes README, manifest, and copied artifacts", async () => {
  const dir = await mkdtemp(join(tmpdir(), "basevora-launch-package-"));
  await writeLaunchPackageFixtures(dir);

  const result = await writeCommercialLaunchPackage({
    cwd: dir,
    packageDir: "outputs/package"
  });
  const readme = await readFile(join(dir, "outputs/package/README.md"), "utf8");
  const manifest = JSON.parse(
    await readFile(join(dir, "outputs/package/commercial-launch-package-manifest.json"), "utf8")
  );
  const copiedReport = await readFile(join(dir, "outputs/package/commercial-go-live-report.md"), "utf8");

  assert.equal(result.ok, true);
  assert.equal(result.result, "package-written");
  assert.equal(result.decision, "NO-GO");
  assert.equal(result.status, "blocked");
  assert.equal(result.files, 18);
  assert.equal(manifest.kind, "basevora-commercial-launch-package");
  assert.equal(manifest.files.length, 16);
  assert.match(readme, /Basevora Commercial Launch Package/);
  assert.match(readme, /Decision: NO-GO/);
  assert.match(readme, /first-batch-user-launch-checklist\.md/);
  assert.match(readme, /production-env-handoff/);
  assert.match(copiedReport, /Decision: NO-GO/);
  assert.equal(readme.includes("super-secret"), false);

  await rm(dir, { recursive: true, force: true });
});

test("commercial launch package marks GO package ready for final signoff", async () => {
  const dir = await mkdtemp(join(tmpdir(), "basevora-launch-package-go-"));
  await writeLaunchPackageFixtures(dir, {
    "outputs/commercial-go-live-report.md": "# Go Live\n\nDecision: GO\n"
  });

  const result = await writeCommercialLaunchPackage({
    cwd: dir,
    packageDir: "outputs/package"
  });
  const manifest = JSON.parse(
    await readFile(join(dir, "outputs/package/commercial-launch-package-manifest.json"), "utf8")
  );

  assert.equal(result.decision, "GO");
  assert.equal(result.status, "ready-for-final-signoff");
  assert.equal(manifest.status, "ready-for-final-signoff");

  await rm(dir, { recursive: true, force: true });
});

test("commercial launch package refuses obvious secret-looking content", async () => {
  const dir = await mkdtemp(join(tmpdir(), "basevora-launch-package-secret-"));
  await writeLaunchPackageFixtures(dir, {
    "outputs/commercial-go-live-report.md": "# Go Live\n\nDecision: NO-GO\n\nsuper-secret-value\n"
  });

  await assert.rejects(
    () =>
      writeCommercialLaunchPackage({
        cwd: dir,
        packageDir: "outputs/package"
      }),
    /matched test fixture secret/
  );

  await rm(dir, { recursive: true, force: true });
});
