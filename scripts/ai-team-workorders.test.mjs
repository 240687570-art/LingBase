import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const scriptPath = fileURLToPath(new URL("./ai-team-workorders.mjs", import.meta.url));
const baseEnv = {
  PATH: process.env.PATH,
  SystemRoot: process.env.SystemRoot,
  ComSpec: process.env.ComSpec
};

test("renders AI team work orders as JSON", () => {
  const result = spawnSync(process.execPath, [scriptPath, "--json"], {
    env: baseEnv,
    encoding: "utf8"
  });
  const manifest = JSON.parse(result.stdout);

  assert.equal(result.status, 0);
  assert.equal(manifest.kind, "lingbase-ai-team-workorders");
  assert.equal(manifest.workOrders.length >= 4, true);
  assert.equal(manifest.workOrders.some((order) => order.owner === "Engineering Lead"), true);
  assert.equal(manifest.leadershipRule.includes("Production secrets"), false);
  assert.equal(manifest.leadershipRule.includes("production secrets"), true);
});

test("writes AI team work orders as Markdown", () => {
  const dir = mkdtempSync(join(tmpdir(), "lingbase-ai-workorders-"));
  const outputPath = join(dir, "ai-team-workorders.md");
  const result = spawnSync(process.execPath, [scriptPath, `--write=${outputPath}`], {
    env: baseEnv,
    encoding: "utf8"
  });
  const content = readFileSync(outputPath, "utf8");

  assert.equal(result.status, 0);
  assert.match(content, /# LingBase AI Team Work Orders/);
  assert.match(content, /Product Engineering/);
  assert.match(content, /Private Deployment/);
  assert.match(content, /Founder approves/);
});
