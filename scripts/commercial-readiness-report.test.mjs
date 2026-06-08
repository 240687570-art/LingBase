import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  buildCommercialReadinessReport,
  writeCommercialReadinessReport
} from "./commercial-readiness-report.mjs";

function sampleReadiness(input = {}) {
  return {
    ok: true,
    status: "passed",
    startedAt: "2026-05-26T00:00:00.000Z",
    completedAt: "2026-05-26T00:01:00.000Z",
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
        durationMs: 1200,
        summary: "Runtime smoke passed without warnings"
      },
      {
        id: "billing_checkout",
        label: "Billing checkout",
        command: "npm run test:billing-checkout",
        status: "passed",
        durationMs: 2500,
        summary: "Billing checkout passed"
      }
    ],
    ...input
  };
}

test("commercial readiness report renders a GO decision for passed readiness", () => {
  const report = buildCommercialReadinessReport(sampleReadiness());

  assert.match(report, /Decision: GO/);
  assert.match(report, /Runtime status/);
  assert.match(report, /Billing checkout/);
  assert.match(report, /Manual Approval Gates/);
  assert.match(report, /npm run test:commercial-readiness/);
});

test("commercial readiness report renders failed check details", () => {
  const report = buildCommercialReadinessReport(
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
          durationMs: 1200,
          summary: "Runtime failed",
          detail: "Runtime status returned warnings."
        },
        {
          id: "billing_checkout",
          label: "Billing checkout",
          command: "npm run test:billing-checkout",
          status: "passed",
          durationMs: 2500,
          summary: "Billing checkout passed"
        }
      ]
    })
  );

  assert.match(report, /Decision: NO-GO/);
  assert.match(report, /Runtime status: failed. Runtime status returned warnings./);
});

test("commercial readiness report writes markdown from JSON input", async () => {
  const dir = await mkdtemp(join(tmpdir(), "basevora-readiness-report-"));
  const inputPath = join(dir, "commercial-readiness.json");
  const outputPath = join(dir, "commercial-readiness-report.md");
  await writeFile(inputPath, `${JSON.stringify(sampleReadiness(), null, 2)}\n`, "utf8");

  const result = await writeCommercialReadinessReport({
    cwd: dir,
    inputPath: "commercial-readiness.json",
    outputPath: "commercial-readiness-report.md"
  });
  const content = await readFile(outputPath, "utf8");

  assert.equal(result.ok, true);
  assert.equal(result.status, "passed");
  assert.match(content, /Basevora Commercial Readiness Report/);
  assert.match(content, /Decision: GO/);

  await rm(dir, { recursive: true, force: true });
});
