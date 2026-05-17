import assert from "node:assert/strict";
import test from "node:test";
import { createClient } from "./index.js";

test("table query builder creates select URLs", async () => {
  const requested: string[] = [];
  const originalFetch = globalThis.fetch;

  globalThis.fetch = async (input) => {
    requested.push(String(input));
    return new Response(JSON.stringify({ data: [] }), {
      status: 200,
      headers: { "content-type": "application/json" }
    });
  };

  try {
    const client = createClient({ baseUrl: "http://localhost:4300", apiKey: "lb_secret_test" });
    await client.from("proj_123", "todos").select({
      where: { done: false },
      orderBy: "created_at.desc",
      limit: 10
    });

    assert.match(requested[0]!, /\/v0\/projects\/proj_123\/db\/tables\/todos\/rows/);
    assert.match(requested[0]!, /where.done=false/);
    assert.match(requested[0]!, /orderBy=created_at.desc/);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("runtime status reads operational warnings", async () => {
  const originalFetch = globalThis.fetch;

  globalThis.fetch = async () =>
    new Response(
      JSON.stringify({
        data: {
          ok: true,
          service: "lingbase-api",
          version: "0.1.0",
          auth: {
            returnTestTokens: true,
            deliveryProvider: "dev-log",
            deliveryWebhookConfigured: false,
            deliveryWebhookMaxAttempts: 3,
            deliveryWebhookRetryDelayMs: 250
          },
          rateLimit: {
            provider: "memory",
            authEmailMax: 8,
            authEmailWindowMs: 60000,
            authRefreshMax: 30,
            authRefreshWindowMs: 60000
          },
          warnings: ["Auth is in local development mode."]
        }
      }),
      {
        status: 200,
        headers: { "content-type": "application/json" }
      }
    );

  try {
    const client = createClient({ baseUrl: "http://localhost:4300" });
    const status = await client.runtimeStatus();

    assert.equal(status.auth.deliveryProvider, "dev-log");
    assert.deepEqual(status.warnings, ["Auth is in local development mode."]);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("automation status reads AI control console state", async () => {
  const originalFetch = globalThis.fetch;

  globalThis.fetch = async () =>
    new Response(
      JSON.stringify({
        data: {
          ok: true,
          mode: "heartbeat",
          cadence: "Every 30 minutes",
          manualCommand: "continue-lingbase-work",
          lastCompletedCommit: "78c4ed8 feat: add deployment package checksums",
          nextRecommendedAction: "Add Redis-backed Auth rate limiting",
          staff: [
            {
              role: "Engineering Lead",
              owner: "Codex",
              status: "active",
              focus: "Implementation"
            }
          ],
          queue: [
            {
              label: "Build console",
              status: "running",
              detail: "In progress"
            }
          ],
          recentRuns: [
            {
              id: "run_test",
              completedAt: "2026-05-14T07:22:23.408Z",
              summary: "Test run",
              commit: "50a9094 feat: add automation status api",
              verification: "passed"
            }
          ],
          approvalRequests: [
            {
              id: "approval_test",
              title: "Choose provider",
              priority: "high",
              reason: "Credentials are needed.",
              blockedAction: "Connect provider."
            }
          ],
          capabilities: [
            {
              id: "cap_test",
              label: "Local implementation",
              status: "available",
              detail: "Can run locally"
            }
          ],
          health: {
            availableCapabilities: 1,
            approvalRequests: 1,
            blockedItems: 0,
            recentRuns: 1
          },
          serviceChecks: [
            {
              id: "service_api",
              label: "API service",
              status: "ok",
              detail: "Available",
              nextAction: "Keep building"
            }
          ],
          playbooks: [
            {
              id: "playbook_test",
              title: "Local Development Loop",
              trigger: "Use for local work",
              steps: ["Check git status", "Run verification"],
              owner: "Engineering Lead",
              status: "ready"
            }
          ],
          launchReadiness: [
            {
              id: "launch_test",
              area: "Local product loop",
              status: "ready",
              owner: "Engineering Lead",
              detail: "Implemented",
              nextAction: "Keep improving"
            }
          ],
          deploymentProfiles: [
            {
              id: "deploy_test",
              name: "Local founder demo",
              fit: "Early demos",
              status: "ready",
              requirements: ["Node.js"],
              nextAction: "Keep improving"
            }
          ],
          customerSegments: [
            {
              id: "segment_test",
              name: "AI app builders",
              pain: "Need backend",
              promise: "Ship faster",
              status: "ready",
              nextAction: "Keep improving"
            }
          ],
          offerPackages: [
            {
              id: "offer_test",
              name: "Builder Starter",
              targetSegment: "AI app builders",
              status: "draft-ready",
              deliverables: ["Quickstart"],
              pricingNote: "Needs approval",
              nextAction: "Draft demo"
            }
          ],
          goToMarketActions: [
            {
              id: "gtm_test",
              channel: "Builder demo",
              objective: "Show a quick demo",
              owner: "Growth Operator",
              status: "ready",
              nextAction: "Draft script"
            }
          ],
          salesAssets: [
            {
              id: "asset_test",
              title: "Builder demo script",
              linkedAction: "Builder demo",
              format: "demo-script",
              owner: "Growth Operator",
              status: "ready-to-draft",
              nextAction: "Draft script"
            }
          ],
          smokeChecks: [
            {
              id: "smoke_runtime",
              title: "Runtime status smoke",
              command: "npm run test:runtime-status",
              status: "ready",
              purpose: "Verify runtime status",
              passCriteria: ["Runtime is visible"],
              manualSteps: ["Open AI Control"],
              docPath: "docs/operations/runtime-status-smoke.md",
              lastResult: {
                status: "passed",
                checkedAt: "2026-05-17T01:00:00.000Z",
                summary: "Runtime ok",
                detail: "Runtime status smoke passed."
              },
              history: [
                {
                  status: "passed",
                  checkedAt: "2026-05-17T01:00:00.000Z",
                  summary: "Runtime ok",
                  detail: "Runtime status smoke passed."
                }
              ]
            },
            {
              id: "smoke_test",
              title: "Template row preview smoke",
              command: "npm run test:template-preview",
              status: "ready",
              purpose: "Verify template rows",
              passCriteria: ["Rows are visible"],
              manualSteps: ["Open AI Control"],
              docPath: "docs/operations/template-row-preview-smoke.md",
              lastResult: {
                status: "skipped",
                checkedAt: "2026-05-17T01:00:00.000Z",
                summary: "Postgres is unavailable",
                detail: "Template row preview smoke skipped."
              },
              history: [
                {
                  status: "skipped",
                  checkedAt: "2026-05-17T01:00:00.000Z",
                  summary: "Postgres is unavailable",
                  detail: "Template row preview smoke skipped."
                }
              ]
            }
          ],
          approvalGates: ["Cloud provider account"]
        }
      }),
      {
        status: 200,
        headers: { "content-type": "application/json" }
      }
    );

  try {
    const client = createClient({ baseUrl: "http://localhost:4300" });
    const status = await client.automationStatus();

    assert.equal(status.mode, "heartbeat");
    assert.equal(status.manualCommand, "continue-lingbase-work");
    assert.match(status.lastCompletedCommit, /^78c4ed8/);
    assert.equal(status.staff[0]?.status, "active");
    assert.equal(status.queue[0]?.status, "running");
    assert.equal(status.recentRuns[0]?.verification, "passed");
    assert.equal(status.approvalRequests[0]?.priority, "high");
    assert.equal(status.capabilities[0]?.status, "available");
    assert.equal(status.health.availableCapabilities, 1);
    assert.equal(status.serviceChecks[0]?.status, "ok");
    assert.equal(status.serviceChecks[0]?.nextAction, "Keep building");
    assert.equal(status.playbooks[0]?.status, "ready");
    assert.equal(status.playbooks[0]?.steps.length, 2);
    assert.equal(status.launchReadiness[0]?.status, "ready");
    assert.equal(status.launchReadiness[0]?.nextAction, "Keep improving");
    assert.equal(status.deploymentProfiles[0]?.status, "ready");
    assert.equal(status.deploymentProfiles[0]?.requirements[0], "Node.js");
    assert.equal(status.customerSegments[0]?.status, "ready");
    assert.equal(status.customerSegments[0]?.promise, "Ship faster");
    assert.equal(status.offerPackages[0]?.status, "draft-ready");
    assert.equal(status.offerPackages[0]?.deliverables[0], "Quickstart");
    assert.equal(status.goToMarketActions[0]?.status, "ready");
    assert.equal(status.goToMarketActions[0]?.channel, "Builder demo");
    assert.equal(status.salesAssets[0]?.status, "ready-to-draft");
    assert.equal(status.salesAssets[0]?.format, "demo-script");
    assert.equal(status.smokeChecks[0]?.command, "npm run test:runtime-status");
    assert.equal(status.smokeChecks[0]?.lastResult.status, "passed");
    assert.equal(status.smokeChecks[0]?.history.length, 1);
    assert.equal(status.smokeChecks[1]?.command, "npm run test:template-preview");
    assert.equal(status.smokeChecks[1]?.passCriteria[0], "Rows are visible");
    assert.equal(status.smokeChecks[1]?.lastResult.status, "skipped");
  } finally {
    globalThis.fetch = originalFetch;
  }
});
