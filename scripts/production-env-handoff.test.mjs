import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { writeProductionEnvHandoff } from "./production-env-handoff.mjs";

test("production env handoff writes template, checklist, manifest, and readme", async () => {
  const dir = await mkdtemp(join(tmpdir(), "basevora-production-env-"));

  const result = await writeProductionEnvHandoff({
    cwd: dir,
    outputDir: "outputs/production-env-handoff"
  });
  const outputDir = join(dir, "outputs/production-env-handoff");
  const envExample = await readFile(join(outputDir, "basevora.production.env.example"), "utf8");
  const checklist = await readFile(join(outputDir, "production-env-checklist.md"), "utf8");
  const readme = await readFile(join(outputDir, "README.md"), "utf8");
  const manifest = JSON.parse(await readFile(join(outputDir, "production-env-manifest.json"), "utf8"));

  assert.equal(result.ok, true);
  assert.equal(result.result, "production-env-handoff-written");
  assert.equal(result.files, 4);
  assert.equal(manifest.kind, "basevora-production-env-handoff");
  assert.equal(manifest.summary.sections, 4);
  assert.equal(manifest.summary.verificationCommands, 8);
  assert.equal(manifest.summary.variables > 50, true);
  assert.match(envExample, /LINGBASE_CONTROL_PLANE_TOKEN=REPLACE_WITH_SECRET_VALUE/);
  assert.match(envExample, /TENCENT_CLOUD_SECRET_ID=REPLACE_WITH_SECRET_VALUE/);
  assert.match(envExample, /FORGE_RUNNER_WORKSPACE_ROOT=\/srv\/basevora\/workspaces/);
  assert.match(checklist, /npm run test:commercial-readiness/);
  assert.match(checklist, /WECHAT_MCH_ID/);
  assert.match(readme, /Basevora Production Environment Handoff/);
  assert.equal(envExample.includes("super-secret"), false);
  assert.equal(checklist.includes("sk-proj-"), false);

  await rm(dir, { recursive: true, force: true });
});
