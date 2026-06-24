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
          platform: {
            publicSignupEnabled: false
          },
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
            templateIdConfigured: false,
            webhookConfigured: false,
            webhookMaxAttempts: 3,
            webhookRetryDelayMs: 250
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
          forgeRunner: {
            enabled: true,
            workspaceRootConfigured: false,
            maxCommandTimeoutSeconds: 180,
            writebackPolicy: {
              allowedPathPrefixes: ["apps/", "packages/", "src/", "docs/", "scripts/"],
              requiredCommands: ["npm run typecheck", "npm run build"]
            },
            capabilityBenchmark: {
              target: "codex-class-ai-coding-loop",
              publicLabel: "Forge AI 编码闭环",
              level: "sandboxed",
              score: 79,
              summary: "当前已进入隔离运行阶段，写回仍需补齐策略和审批。",
              nextMilestone: "补齐写回分支策略和审批边界。",
              items: [
                {
                  id: "model-patch-generation",
                  label: "AI 补丁生成",
                  status: "blocked",
                  current: "AI 中转未配置，暂不能承诺真实模型写代码。",
                  target: "根据代码库上下文生成可应用 patch，并保留人工审查口径。",
                  nextAction: "先配置 AI Relay，再接入 Forge patch 生成。"
                }
              ]
            }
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

test("client creates Forge runs", async () => {
  const requests: Array<{ url: string; method?: string; body?: BodyInit | null; headers: Headers }> = [];
  const originalFetch = globalThis.fetch;

  globalThis.fetch = async (input, init) => {
    requests.push({
      url: String(input),
      method: init?.method,
      body: init?.body,
      headers: new Headers(init?.headers)
    });
    return new Response(
      JSON.stringify({
        data: {
          id: "forge_run_test",
          objective: "做一个运营台",
          repositoryKind: "react-vite",
          projectId: "proj_test",
          tableName: "app_orders",
          capabilities: ["database"],
          phases: [],
          files: [],
          verification: [],
          patches: [
            {
              path: "src/pages/OperationsConsole.tsx",
              summary: "新增运营台页面",
              risk: "low",
              unifiedDiff: "diff --git a/src/pages/OperationsConsole.tsx b/src/pages/OperationsConsole.tsx"
            }
          ],
          sandbox: {
            id: "sandbox_test",
            mode: "local-sandbox",
            workspaceStrategy: "Use temporary worktree",
            safetyChecks: ["Check git status"],
            commands: [],
            reportTemplate: "Forge Sandbox Report"
          },
          recovery: [],
          taskPack: "# Basevora Forge Run",
          createdAt: "2026-05-29T00:00:00.000Z"
        }
      }),
      {
        status: 200,
        headers: { "content-type": "application/json" }
      }
    );
  };

  try {
    const client = createClient({ baseUrl: "http://localhost:4300" });
    const run = await client.createForgeRun({
      objective: "做一个运营台",
      repositoryKind: "react-vite",
      tableName: "app_orders",
      capabilities: ["database"]
    });

    assert.equal(requests[0]?.url, "http://localhost:4300/v0/forge/runs");
    assert.equal(requests[0]?.method, "POST");
    assert.equal(requests[0]?.headers.get("content-type"), "application/json");
    assert.deepEqual(JSON.parse(String(requests[0]?.body)), {
      objective: "做一个运营台",
      repositoryKind: "react-vite",
      tableName: "app_orders",
      capabilities: ["database"]
    });
    assert.equal(run.id, "forge_run_test");
    assert.equal(run.taskPack, "# Basevora Forge Run");
    assert.match(run.patches[0]?.unifiedDiff ?? "", /diff --git/);
    assert.equal(run.sandbox.mode, "local-sandbox");
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("client lists Forge run history", async () => {
  const requests: string[] = [];
  const originalFetch = globalThis.fetch;

  globalThis.fetch = async (input) => {
    requests.push(String(input));
    return new Response(
      JSON.stringify({
        data: [
          {
            id: "forge_run_test",
            objective: "做一个运营台",
            repositoryKind: "react-vite",
            projectId: "proj_test",
            tableName: "app_orders",
            capabilities: ["database"],
            patchCount: 2,
            verificationCount: 3,
            repairStatus: "manual",
            createdAt: "2026-05-29T00:00:00.000Z"
          }
        ]
      }),
      {
        status: 200,
        headers: { "content-type": "application/json" }
      }
    );
  };

  try {
    const client = createClient({ baseUrl: "http://localhost:4300" });
    const runs = await client.listForgeRuns(5);

    assert.equal(requests[0], "http://localhost:4300/v0/forge/runs?limit=5");
    assert.equal(runs[0]?.id, "forge_run_test");
    assert.equal(runs[0]?.patchCount, 2);
    assert.equal(runs[0]?.repairStatus, "manual");
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("client reads one Forge run", async () => {
  const requests: string[] = [];
  const originalFetch = globalThis.fetch;

  globalThis.fetch = async (input) => {
    requests.push(String(input));
    return new Response(
      JSON.stringify({
        data: {
          id: "forge_run_test",
          objective: "Build an operations console",
          repositoryKind: "react-vite",
          projectId: "proj_test",
          tableName: "app_orders",
          capabilities: ["database"],
          phases: [],
          files: [],
          verification: [],
          patches: [],
          sandbox: {
            id: "sandbox_test",
            mode: "local-sandbox",
            workspaceStrategy: "Use temporary worktree",
            safetyChecks: [],
            commands: [],
            reportTemplate: "Forge Sandbox Report"
          },
          recovery: [],
          taskPack: "# Basevora Forge Run",
          createdAt: "2026-05-29T00:00:00.000Z"
        }
      }),
      {
        status: 200,
        headers: { "content-type": "application/json" }
      }
    );
  };

  try {
    const client = createClient({ baseUrl: "http://localhost:4300" });
    const run = await client.getForgeRun("forge_run_test");

    assert.equal(requests[0], "http://localhost:4300/v0/forge/runs/forge_run_test");
    assert.equal(run.id, "forge_run_test");
    assert.equal(run.taskPack, "# Basevora Forge Run");
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("client creates and lists Forge sandbox runs", async () => {
  const requests: Array<{ url: string; method?: string }> = [];
  const originalFetch = globalThis.fetch;
  const sandboxRun = {
    id: "forge_sandbox_test",
    forgeRunId: "forge_run_test",
    codexRunId: "forge_run_test",
    mode: "virtual-patch",
    status: "passed",
    patchStatus: "passed",
    commandStatus: "queued",
    summary: "Virtual patch apply passed.",
    workspaceStrategy: "Use virtual workspace",
    patchResults: [],
    commandResults: [],
    changeSet: [
      {
        path: "src/pages/OperationsConsole.tsx",
        changeType: "create",
        status: "ready",
        risk: "low",
        summary: "新增运营台页面",
        detail: "Patch is ready for a human writeback decision after sandbox verification.",
        appliedLines: 12,
        diffPreview: "diff --git a/src/pages/OperationsConsole.tsx b/src/pages/OperationsConsole.tsx"
      }
    ],
    report: "# Forge Sandbox Run",
    createdAt: "2026-05-29T00:01:00.000Z"
  };
  const applyResult = {
    id: "forge_apply_test",
    forgeRunId: "forge_run_test",
    codexRunId: "forge_run_test",
    sandboxRunId: "forge_sandbox_test",
    status: "applied",
    summary: "Applied 1 file change(s) to the target repository.",
    repositoryRoot: "/repo",
    actor: {
      type: "platform-account",
      id: "acct_admin",
      email: "admin@example.com"
    },
    changeSet: sandboxRun.changeSet,
    checks: [
      {
        id: "apply",
        label: "写入仓库",
        status: "passed",
        detail: "Patch bundle was applied to the target repository."
      }
    ],
    patchBundlePath: "/tmp/patch-bundle.diff",
    rollbackCommand: "git apply --reverse /tmp/patch-bundle.diff",
    releasePackage: {
      title: "发布前变更包",
      commitMessage: "feat: 新增运营台页面",
      pullRequestTitle: "Forge: 新增运营台页面",
      pullRequestBody: "## 摘要\n- 新增运营台页面\n\n## 验证\n- [ ] npm test",
      riskSummary: ["低风险：src/pages/OperationsConsole.tsx，新增，新增运营台页面"],
      verificationCommands: ["npm test"],
      gitCommands: [
        {
          label: "重新验证",
          command: "npm test",
          purpose: "在真实仓库重新运行隔离执行器已通过的验证命令。"
        },
        {
          label: "提交变更",
          command: "git commit -m \"feat: 新增运营台页面\"",
          purpose: "使用发布包建议的提交信息创建 Git 提交。"
        }
      ],
      releaseChecklist: [
        {
          label: "验证命令通过",
          detail: "已重新运行 npm test。"
        }
      ],
      rollbackCommand: "git apply --reverse /tmp/patch-bundle.diff",
      rollbackPlan: ["若尚未提交，先运行发布包里的回滚命令撤销写回 patch。"],
      changedFiles: sandboxRun.changeSet,
      nextSteps: ["复核 git diff，确认写回内容符合产品意图。"],
      userNextSteps: ["点击复制发布包，把内容发给负责合并代码的人。"],
      generatedAt: "2026-05-29T00:02:00.000Z"
    },
    appliedAt: "2026-05-29T00:02:00.000Z",
    createdAt: "2026-05-29T00:02:00.000Z"
  };

  globalThis.fetch = async (input, init) => {
    requests.push({ url: String(input), method: init?.method });
    const isList = String(input).includes("?limit=");
    const isApply = String(input).endsWith("/apply");
    const isApplyList = String(input).includes("/apply-runs?");
    return new Response(JSON.stringify({ data: isApply ? applyResult : isApplyList ? [applyResult] : isList ? [sandboxRun] : sandboxRun }), {
      status: 200,
      headers: { "content-type": "application/json" }
    });
  };

  try {
    const client = createClient({ baseUrl: "http://localhost:4300" });
    const created = await client.createForgeSandboxRun("forge_run_test");
    const runner = await client.createForgeSandboxRunnerRun("forge_run_test");
    const applied = await client.applyForgeSandboxRun("forge_run_test", "forge_sandbox_test");
    const applyHistory = await client.listForgeSandboxApplyRuns("forge_run_test", "forge_sandbox_test", 5);
    const listed = await client.listForgeSandboxRuns("forge_run_test", 5);

    assert.equal(requests[0]?.url, "http://localhost:4300/v0/forge/runs/forge_run_test/sandbox-runs");
    assert.equal(requests[0]?.method, "POST");
    assert.equal(requests[1]?.url, "http://localhost:4300/v0/forge/runs/forge_run_test/sandbox-runs/runner");
    assert.equal(requests[1]?.method, "POST");
    assert.equal(requests[2]?.url, "http://localhost:4300/v0/forge/runs/forge_run_test/sandbox-runs/forge_sandbox_test/apply");
    assert.equal(requests[2]?.method, "POST");
    assert.equal(requests[3]?.url, "http://localhost:4300/v0/forge/runs/forge_run_test/sandbox-runs/forge_sandbox_test/apply-runs?limit=5");
    assert.equal(requests[4]?.url, "http://localhost:4300/v0/forge/runs/forge_run_test/sandbox-runs?limit=5");
    assert.equal(created.id, "forge_sandbox_test");
    assert.equal(runner.id, "forge_sandbox_test");
    assert.equal(applied.status, "applied");
    assert.equal(applied.releasePackage?.commitMessage, "feat: 新增运营台页面");
    assert.equal(applied.releasePackage?.gitCommands?.[0]?.command, "npm test");
    assert.equal(applyHistory[0]?.actor?.email, "admin@example.com");
    assert.equal(applyHistory[0]?.releasePackage?.verificationCommands[0], "npm test");
    assert.equal(applyHistory[0]?.releasePackage?.releaseChecklist?.[0]?.label, "验证命令通过");
    assert.equal(listed[0]?.commandStatus, "queued");
    assert.equal(created.changeSet[0]?.status, "ready");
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

test("client submits public platform signup without admin headers", async () => {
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
          id: "acct_public",
          email: "public@example.com",
          role: "user",
          status: "active",
          plan: "free",
          createdAt: "2026-05-24T00:00:00.000Z"
        }
      }),
      {
        status: 201,
        headers: { "content-type": "application/json" }
      }
    );
  };

  try {
    const client = createClient({ baseUrl: "http://localhost:4300" });
    const account = await client.signUpPlatformAccount({
      email: "public@example.com",
      password: "password123"
    });

    assert.match(requests[0]!.url, /\/v0\/platform\/signup$/);
    assert.equal(requests[0]?.method, "POST");
    assert.equal(requests[0]?.headers.get("x-lingbase-control-plane-token"), null);
    assert.equal(requests[0]?.headers.get("x-basevora-platform-token"), null);
    assert.equal(account.plan, "free");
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
            packageId: "team_trial_30d",
            provider: "alipay",
            outTradeNo: "bv_test",
            amountCents: 29900,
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
      packageId: "team_trial_30d"
    });

    assert.match(requests[0]!.url, /\/v0\/billing\/checkout$/);
    assert.equal(requests[0]?.method, "POST");
    assert.equal(requests[0]?.headers.get("x-basevora-platform-token"), "platform-secret");
    assert.equal(checkout.order.amountCents, 29900);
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
              owner: "Forge",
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

test("client lists user sessions", async () => {
  const requested = [];
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async (input) => {
    requested.push(String(input));
    return new Response(JSON.stringify({ data: [{ id: "sess_001", userId: "user_001", createdAt: "2026-01-01T00:00:00Z", expiresAt: "2026-01-08T00:00:00Z", isCurrent: true }] }), {
      status: 200,
      headers: { "content-type": "application/json" }
    });
  };

  try {
    const client = createClient({ baseUrl: "http://api.test" });
    const sessions = await client.listMySessions("proj_test");
    assert.equal(sessions.length, 1);
    assert.equal(sessions[0].id, "sess_001");
    assert.ok(requested[0].includes("/auth/sessions"));
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("client revokes a user session", async () => {
  const requested = [];
  const methods = [];
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async (input, init) => {
    requested.push(String(input));
    methods.push(init?.method);
    return new Response(null, { status: 204 });
  };

  try {
    const client = createClient({ baseUrl: "http://api.test" });
    await client.revokeMySession("proj_test", "sess_001");
    assert.ok(requested[0].includes("/auth/sessions/sess_001"));
    assert.equal(methods[0], "DELETE");
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("client revokes all user sessions", async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () => {
    return new Response(JSON.stringify({ data: { revokedCount: 3 } }), {
      status: 200,
      headers: { "content-type": "application/json" }
    });
  };

  try {
    const client = createClient({ baseUrl: "http://api.test" });
    const result = await client.revokeAllMySessions("proj_test");
    assert.equal(result.revokedCount, 3);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

