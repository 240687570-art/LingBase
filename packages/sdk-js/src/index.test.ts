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
            deliveryWebhookRetryDelayMs: 250,
            smtpConfigured: false
          },
          sms: {
            provider: "none",
            configured: false,
            sdkAppIdConfigured: false,
            signNameConfigured: false,
            templateIdConfigured: false
          },
          aiRelay: {
            provider: "none",
            configured: false,
            requiredForHosted: false,
            rateLimitMax: 20,
            rateLimitWindowMs: 60000,
            freeMonthlyTokenLimit: 100000,
            freeProjectLimit: 2
          },
          billing: {
            wechatPayConfigured: false,
            alipayConfigured: false
          },
          rateLimit: {
            provider: "memory",
            authEmailMax: 8,
            authEmailWindowMs: 60000,
            authRefreshMax: 30,
            authRefreshWindowMs: 60000
          },
          controlPlane: {
            tokenConfigured: false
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
    assert.equal(status.controlPlane.tokenConfigured, false);
    assert.deepEqual(status.warnings, ["Auth is in local development mode."]);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("client sends chat completion through project AI relay endpoint", async () => {
  const requests: Array<{ url: string; method?: string; body?: BodyInit | null; headers: Headers }> = [];
  const originalFetch = globalThis.fetch;

  globalThis.fetch = async (input, init) => {
    requests.push({
      url: String(input),
      method: init?.method,
      body: init?.body,
      headers: new Headers(init?.headers)
    });
    return new Response(JSON.stringify({ id: "chatcmpl_test", choices: [] }), {
      status: 200,
      headers: { "content-type": "application/json" }
    });
  };

  try {
    const client = createClient({ baseUrl: "http://localhost:4300", apiKey: "lb_secret_test" });
    const response = await client.createChatCompletion("proj_123", {
      messages: [{ role: "user", content: "hello" }]
    });

    assert.match(requests[0]!.url, /\/v0\/projects\/proj_123\/ai\/chat\/completions$/);
    assert.equal(requests[0]?.method, "POST");
    assert.equal(requests[0]?.headers.get("authorization"), "Bearer lb_secret_test");
    assert.deepEqual(response, { id: "chatcmpl_test", choices: [] });
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("client reads AI relay usage ledger", async () => {
  const requested: string[] = [];
  const originalFetch = globalThis.fetch;

  globalThis.fetch = async (input) => {
    requested.push(String(input));
    return new Response(
      JSON.stringify({
        data: {
          summary: {
            projectId: "proj_123",
            requestCount: 1,
            successCount: 1,
            upstreamErrorCount: 0,
            promptTokensEstimate: 4,
            completionTokensEstimate: 3,
            totalTokensEstimate: 7
          },
          requests: [
            {
              id: "aireq_test",
              projectId: "proj_123",
              provider: "tokenai",
              status: "success",
              promptTokensEstimate: 4,
              completionTokensEstimate: 3,
              totalTokensEstimate: 7,
              latencyMs: 25,
              createdAt: "2026-05-21T00:00:00.000Z"
            }
          ]
        }
      }),
      {
        status: 200,
        headers: { "content-type": "application/json" }
      }
    );
  };

  try {
    const client = createClient({ baseUrl: "http://localhost:4300", apiKey: "lb_secret_test" });
    const usage = await client.getAiRelayUsage("proj_123", 10);

    assert.match(requested[0]!, /\/v0\/projects\/proj_123\/ai\/usage\?limit=10$/);
    assert.equal(usage.summary.totalTokensEstimate, 7);
    assert.equal(usage.requests[0]?.id, "aireq_test");
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("client sends control plane token header when configured", async () => {
  const headers: Headers[] = [];
  const originalFetch = globalThis.fetch;

  globalThis.fetch = async (_input, init) => {
    headers.push(new Headers(init?.headers));
    return new Response(JSON.stringify({ data: [] }), {
      status: 200,
      headers: { "content-type": "application/json" }
    });
  };

  try {
    const client = createClient({
      baseUrl: "http://localhost:4300",
      controlPlaneToken: "control-secret"
    });
    await client.listProjects();

    assert.equal(headers[0]?.get("x-lingbase-control-plane-token"), "control-secret");
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("client sends platform token header when configured", async () => {
  const headers: Headers[] = [];
  const originalFetch = globalThis.fetch;

  globalThis.fetch = async (_input, init) => {
    headers.push(new Headers(init?.headers));
    return new Response(JSON.stringify({ data: { id: "acct_test", email: "founder@example.com" } }), {
      status: 200,
      headers: { "content-type": "application/json" }
    });
  };

  try {
    const client = createClient({
      baseUrl: "http://localhost:4300",
      platformToken: "platform-secret"
    });
    await client.getPlatformAccount();

    assert.equal(headers[0]?.get("x-basevora-platform-token"), "platform-secret");
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("client creates billing checkout with platform token", async () => {
  const requests: Array<{ url: string; method?: string; headers: Headers; body?: BodyInit | null }> = [];
  const originalFetch = globalThis.fetch;

  globalThis.fetch = async (input, init) => {
    requests.push({
      url: String(input),
      method: init?.method,
      headers: new Headers(init?.headers),
      body: init?.body
    });
    return new Response(
      JSON.stringify({
        data: {
          order: {
            id: "bill_test",
            accountId: "acct_test",
            packageId: "pilot_30d_standard",
            provider: "alipay",
            outTradeNo: "bv_test",
            amountCents: 980000,
            currency: "CNY",
            status: "pending",
            paymentUrl: "https://openapi.alipay.com/gateway.do?sign=test",
            createdAt: "2026-05-22T00:00:00.000Z",
            updatedAt: "2026-05-22T00:00:00.000Z"
          },
          payment: {
            provider: "alipay",
            mode: "redirect",
            paymentUrl: "https://openapi.alipay.com/gateway.do?sign=test"
          }
        }
      }),
      {
        status: 200,
        headers: { "content-type": "application/json" }
      }
    );
  };

  try {
    const client = createClient({
      baseUrl: "http://localhost:4300",
      platformToken: "platform-secret"
    });
    const checkout = await client.createBillingCheckout({
      provider: "alipay",
      packageId: "pilot_30d_standard"
    });

    assert.match(requests[0]!.url, /\/v0\/billing\/checkout$/);
    assert.equal(requests[0]?.method, "POST");
    assert.equal(requests[0]?.headers.get("x-basevora-platform-token"), "platform-secret");
    assert.equal(checkout.order.amountCents, 980000);
    assert.equal(checkout.payment.mode, "redirect");
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("client submits public pilot leads and manages admin lead status", async () => {
  const requests: Array<{ url: string; method?: string; headers: Headers; body?: BodyInit | null }> = [];
  const originalFetch = globalThis.fetch;

  globalThis.fetch = async (input, init) => {
    requests.push({
      url: String(input),
      method: init?.method,
      headers: new Headers(init?.headers),
      body: init?.body
    });

    const lead = {
      id: "lead_test",
      contact: "founder@example.com",
      projectType: "AI app",
      currentStage: "Demo ready",
      mainPain: "Need China-ready backend",
      status: "new",
      createdAt: "2026-05-22T00:00:00.000Z",
      updatedAt: "2026-05-22T00:00:00.000Z"
    };

    return new Response(JSON.stringify({ data: String(input).includes("/v0/pilot-leads?") ? [lead] : lead }), {
      status: init?.method === "POST" ? 201 : 200,
      headers: { "content-type": "application/json" }
    });
  };

  try {
    const publicClient = createClient({ baseUrl: "http://localhost:4300" });
    const adminClient = createClient({
      baseUrl: "http://localhost:4300",
      controlPlaneToken: "control-secret"
    });

    await publicClient.createPilotLead({
      contact: "founder@example.com",
      projectType: "AI app",
      currentStage: "Demo ready",
      mainPain: "Need China-ready backend"
    });
    const leads = await adminClient.listPilotLeads(20);
    await adminClient.updatePilotLead("lead_test", { status: "contacted", score: 80 });

    assert.match(requests[0]!.url, /\/v0\/public\/pilot-leads$/);
    assert.equal(requests[0]?.method, "POST");
    assert.equal(requests[0]?.headers.has("x-lingbase-control-plane-token"), false);
    assert.match(requests[1]!.url, /\/v0\/pilot-leads\?limit=20$/);
    assert.equal(requests[1]?.headers.get("x-lingbase-control-plane-token"), "control-secret");
    assert.match(requests[2]!.url, /\/v0\/pilot-leads\/lead_test$/);
    assert.equal(requests[2]?.method, "PATCH");
    assert.equal(leads[0]?.id, "lead_test");
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("client only sends JSON content type when a request has a body", async () => {
  const requests: Array<{ method?: string; headers: Headers }> = [];
  const originalFetch = globalThis.fetch;

  globalThis.fetch = async (_input, init) => {
    requests.push({ method: init?.method, headers: new Headers(init?.headers) });
    return new Response(null, { status: 204 });
  };

  try {
    const client = createClient({ baseUrl: "http://localhost:4300", apiKey: "lb_secret_test" });
    await client.deleteObject("proj_123", "avatars", "users/u1/avatar.png");

    assert.equal(requests[0]?.method, "DELETE");
    assert.equal(requests[0]?.headers.has("content-type"), false);
    assert.equal(requests[0]?.headers.get("authorization"), "Bearer lb_secret_test");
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
