import test from "node:test";
import assert from "node:assert/strict";
import { buildAutomationStatus } from "./automation-status.js";

test("builds automation status for the AI control console", () => {
  const status = buildAutomationStatus();

  assert.equal(status.ok, true);
  assert.equal(status.mode, "heartbeat");
  assert.equal(status.manualCommand, "continue-lingbase-work");
  assert.match(status.lastCompletedCommit, /^8729a7f/);
  assert.match(status.nextRecommendedAction, /deployment profiles/);
  assert.equal(status.staff.some((member) => member.status === "active"), true);
  assert.equal(status.queue.some((item) => item.status === "running"), true);
  assert.equal(status.queue.some((item) => item.status === "blocked"), true);
  assert.equal(status.recentRuns.length > 0, true);
  assert.match(status.recentRuns[0]?.commit ?? "", /^8729a7f/);
  assert.equal(status.approvalRequests.some((request) => request.priority === "high"), true);
  assert.equal(status.capabilities.some((capability) => capability.status === "available"), true);
  assert.equal(status.capabilities.some((capability) => capability.status === "blocked"), true);
  assert.equal(status.health.availableCapabilities, 3);
  assert.equal(status.health.approvalRequests, 3);
  assert.equal(status.health.blockedItems, 3);
  assert.equal(status.health.recentRuns, status.recentRuns.length);
  assert.equal(status.serviceChecks.some((check) => check.status === "ok"), true);
  assert.equal(status.serviceChecks.some((check) => check.status === "blocked"), true);
  assert.equal(status.serviceChecks.every((check) => check.nextAction.length > 0), true);
  assert.equal(status.playbooks.some((playbook) => playbook.status === "ready"), true);
  assert.equal(status.playbooks.some((playbook) => playbook.status === "blocked"), true);
  assert.equal(status.playbooks.every((playbook) => playbook.steps.length > 0), true);
  assert.equal(status.launchReadiness.some((item) => item.status === "ready"), true);
  assert.equal(status.launchReadiness.some((item) => item.status === "needs-approval"), true);
  assert.equal(status.launchReadiness.every((item) => item.nextAction.length > 0), true);
  assert.equal(status.deploymentProfiles.some((profile) => profile.status === "ready"), true);
  assert.equal(status.deploymentProfiles.some((profile) => profile.status === "blocked"), true);
  assert.equal(status.deploymentProfiles.every((profile) => profile.requirements.length > 0), true);
  assert.equal(status.approvalGates.length > 0, true);
});
