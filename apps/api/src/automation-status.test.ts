import test from "node:test";
import assert from "node:assert/strict";
import { buildAutomationStatus } from "./automation-status.js";

test("builds automation status for the AI control console", () => {
  const status = buildAutomationStatus();

  assert.equal(status.ok, true);
  assert.equal(status.mode, "heartbeat");
  assert.equal(status.manualCommand, "continue-lingbase-work");
  assert.match(status.lastCompletedCommit, /^f03f6e6/);
  assert.match(status.nextRecommendedAction, /structured approval requests/);
  assert.equal(status.staff.some((member) => member.status === "active"), true);
  assert.equal(status.queue.some((item) => item.status === "running"), true);
  assert.equal(status.queue.some((item) => item.status === "blocked"), true);
  assert.equal(status.recentRuns.length > 0, true);
  assert.match(status.recentRuns[0]?.commit ?? "", /^f03f6e6/);
  assert.equal(status.approvalRequests.some((request) => request.priority === "high"), true);
  assert.equal(status.approvalGates.length > 0, true);
});
