import test from "node:test";
import assert from "node:assert/strict";
import { buildAutomationStatus } from "./automation-status.js";

test("builds automation status for the AI control console", () => {
  const status = buildAutomationStatus();

  assert.equal(status.ok, true);
  assert.equal(status.mode, "heartbeat");
  assert.equal(status.manualCommand, "继续推进工作");
  assert.equal(status.staff.some((member) => member.status === "active"), true);
  assert.equal(status.queue.some((item) => item.status === "blocked"), true);
  assert.equal(status.approvalGates.length > 0, true);
});
