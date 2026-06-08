import test from "node:test";
import assert from "node:assert/strict";
import { rm } from "node:fs/promises";
import { createCommercialReadinessRunner } from "./commercial-readiness-smoke.mjs";

test("commercial readiness runner reports all checks passed", async () => {
  const recorded = [];
  const commands = [];
  const runner = createCommercialReadinessRunner({
    checks: [
      { id: "runtime_status", label: "Runtime", command: "runtime" },
      { id: "billing", label: "Billing", command: "billing" }
    ],
    outputPath: "outputs/test-commercial-readiness.json",
    runCommand: async (command) => {
      commands.push(command);
      return {
        command,
        exitCode: 0,
        durationMs: 1,
        stdout: "",
        stderr: ""
      };
    },
    log: () => undefined,
    recordResult: async (...args) => recorded.push(args)
  });

  const result = await runner.runAll();

  assert.equal(result.status, "passed");
  assert.equal(result.ok, true);
  assert.deepEqual(commands, ["runtime", "billing"]);
  assert.deepEqual(result.summary, { passed: 2, failed: 0, skipped: 0, total: 2 });
  assert.equal(recorded[0][0], "commercial_readiness_smoke");
  assert.equal(recorded[0][1], "passed");

  await rm("outputs/test-commercial-readiness.json", { force: true });
});

test("commercial readiness runner keeps running after a failed check", async () => {
  const commands = [];
  const runner = createCommercialReadinessRunner({
    checks: [
      { id: "runtime_status", label: "Runtime", command: "runtime" },
      { id: "billing", label: "Billing", command: "billing" }
    ],
    outputPath: "outputs/test-commercial-readiness-failed.json",
    runCommand: async (command) => {
      commands.push(command);
      return {
        command,
        exitCode: command === "runtime" ? 1 : 0,
        durationMs: 1,
        stdout: command,
        stderr: ""
      };
    },
    log: () => undefined,
    recordResult: async () => undefined
  });

  const previousExitCode = process.exitCode;
  process.exitCode = undefined;
  const result = await runner.runAll();
  const exitCode = process.exitCode;
  process.exitCode = previousExitCode;

  assert.equal(result.status, "failed");
  assert.equal(result.ok, false);
  assert.deepEqual(commands, ["runtime", "billing"]);
  assert.deepEqual(result.summary, { passed: 1, failed: 1, skipped: 0, total: 2 });
  assert.equal(exitCode, 1);

  await rm("outputs/test-commercial-readiness-failed.json", { force: true });
});
