import assert from "node:assert/strict";
import test from "node:test";
import { createForgeAgentRun, createForgeAgentRunWithAi, mergeAiSuggestion } from "./forge-agent.js";

test("creates a Forge agent run with phases, files, and verification", () => {
  const run = createForgeAgentRun(
    {
      objective: "做一个会员资料上传页",
      repositoryKind: "react-vite",
      projectId: "proj_test",
      tableName: "app_members",
      capabilities: ["auth", "database", "storage"],
      files: ["src/pages/MemberPortal.tsx", "src/server/basevora.ts"],
      verificationCommands: ["npm run typecheck", "npm run build"]
    },
    new Date("2026-05-29T00:00:00.000Z")
  );

  assert.match(run.id, /^forge_run_/);
  assert.equal(run.objective, "做一个会员资料上传页");
  assert.equal(run.createdAt, "2026-05-29T00:00:00.000Z");
  assert.deepEqual(run.capabilities, ["auth", "database", "storage"]);
  assert.equal(run.files.length, 2);
  assert.equal(run.files[0]?.changeType, "create");
  assert.equal(run.patches.length, 2);
  assert.match(run.patches[0]?.unifiedDiff ?? "", /diff --git/);
  assert.equal(run.sandbox.mode, "local-sandbox");
  assert.equal(run.sandbox.commands.length, 2);
  assert.equal(run.verification.length, 2);
  assert.match(run.taskPack, /Basevora Forge Run/);
  assert.match(run.taskPack, /Patch\/Diff 草案/);
  assert.match(run.taskPack, /沙箱验证计划/);
  assert.match(run.taskPack, /做一个会员资料上传页/);
  assert.match(run.taskPack, /src\/pages\/MemberPortal\.tsx/);
});

test("adds focused recovery steps from failure logs", () => {
  const run = createForgeAgentRun({
    objective: "修复运营台构建失败",
    failureLog: "tsc failed: Type error. Playwright locator timeout. Failed to fetch /api/basevora/orders."
  });

  assert.ok(run.recovery.some((step) => step.includes("类型失败")));
  assert.ok(run.recovery.some((step) => step.includes("浏览器失败")));
  assert.ok(run.recovery.some((step) => step.includes("网络失败")));
  assert.equal(run.phases.find((phase) => phase.id === "repair")?.status, "ready");
});

test("carries conversation context into Forge runs and task packs", () => {
  const run = createForgeAgentRun(
    {
      objective: "做一个商用收款页",
      conversation: [
        { role: "assistant", content: "你想做什么页面？" },
        { role: "user", content: "我要让客户自己打开链接付款，并看到订单状态。" }
      ],
      capabilities: ["billing", "database"]
    },
    new Date("2026-06-07T00:00:00.000Z")
  );

  assert.equal(run.conversation?.messages.length, 2);
  assert.match(run.conversation?.summary ?? "", /客户自己打开链接付款/);
  assert.ok(run.conversation?.assumptions.some((item) => item.includes("收款能力")));
  assert.match(run.taskPack, /## 对话上下文/);
  assert.match(run.taskPack, /需要确认的问题/);
  assert.match(run.taskPack, /当前假设/);
});

test("creates a Forge run from a direct editor patch", () => {
  const patch = [
    "diff --git a/apps/dashboard/src/main.tsx b/apps/dashboard/src/main.tsx",
    "index 0000000..1111111 100644",
    "--- a/apps/dashboard/src/main.tsx",
    "+++ b/apps/dashboard/src/main.tsx",
    "@@ -1,1 +1,2 @@",
    " import './styles.css';",
    "+console.log('basevora');"
  ].join("\n");
  const run = createForgeAgentRun(
    {
      objective: "Review and verify the editor draft patch",
      files: ["apps/dashboard/src/main.tsx"],
      directPatch: {
        path: "apps/dashboard/src/main.tsx",
        unifiedDiff: patch,
        summary: "Editor draft patch",
        risk: "low"
      }
    },
    new Date("2026-06-08T00:00:00.000Z")
  );

  assert.equal(run.files.length, 1);
  assert.equal(run.files[0]?.path, "apps/dashboard/src/main.tsx");
  assert.equal(run.files[0]?.changeType, "update");
  assert.equal(run.patches.length, 1);
  assert.equal(run.patches[0]?.unifiedDiff, patch);
  assert.equal(run.patches[0]?.risk, "low");
  assert.match(run.taskPack, /Editor draft patch/);
});

test("passes conversation context to AI Relay suggestions", async () => {
  let capturedPrompt = "";
  await createForgeAgentRunWithAi(
    {
      objective: "做一个 AI 客服页",
      conversation: [
        { role: "user", content: "要像聊天一样问答，模型密钥不能给前端。" }
      ],
      files: ["src/pages/AiSupportPage.tsx"]
    },
    {
      now: new Date("2026-06-07T00:00:00.000Z"),
      generateSuggestion: async (prompt) => {
        capturedPrompt = prompt;
        return undefined;
      }
    }
  );

  assert.match(capturedPrompt, /conversation/);
  assert.match(capturedPrompt, /模型密钥不能给前端/);
});

test("includes repository context in Forge task packs and AI prompts", async () => {
  let capturedPrompt = "";
  const run = await createForgeAgentRunWithAi(
    {
      objective: "做一个结算页",
      files: ["src/pages/Checkout.tsx"],
      repositoryContext: {
        rootLabel: "demo-repo",
        packageScripts: { build: "vite build" },
        files: [
          {
            path: "src/pages/Checkout.tsx",
            purpose: "现有结算页。",
            contentPreview: "export function Checkout() { return null; }",
            truncated: false
          }
        ],
        skipped: [".env"]
      }
    },
    {
      now: new Date("2026-06-07T00:00:00.000Z"),
      generateSuggestion: async (prompt) => {
        capturedPrompt = prompt;
        return undefined;
      }
    }
  );

  assert.match(run.taskPack, /## 仓库上下文/);
  assert.match(run.taskPack, /src\/pages\/Checkout\.tsx/);
  assert.match(run.taskPack, /build: vite build/);
  assert.match(capturedPrompt, /repositoryContext/);
  assert.match(capturedPrompt, /Checkout/);
});

test("merges AI Relay suggestions into an existing Forge run", async () => {
  const run = await createForgeAgentRunWithAi(
    {
      objective: "做一个订单看板",
      repositoryKind: "react-vite",
      files: ["src/pages/OrdersPage.tsx"],
      verificationCommands: ["npm run typecheck"]
    },
    {
      now: new Date("2026-06-06T00:00:00.000Z"),
      generateSuggestion: async () =>
        JSON.stringify({
          files: [
            {
              path: "src/pages/OrdersPage.tsx",
              purpose: "展示订单列表、空状态、加载状态和重试按钮。",
              patchDraft: "生成订单看板页面，并把接口失败转换为可恢复提示。"
            }
          ],
          patches: [
            {
              path: "src/pages/OrdersPage.tsx",
              summary: "AI 增强订单看板页面。",
              risk: "medium",
              unifiedDiff: [
                "diff --git a/src/pages/OrdersPage.tsx b/src/pages/OrdersPage.tsx",
                "new file mode 100644",
                "index 0000000..1111111",
                "--- /dev/null",
                "+++ b/src/pages/OrdersPage.tsx",
                "@@",
                "+export function OrdersPage() {",
                "+  return <main>订单看板</main>;",
                "+}"
              ].join("\n")
            }
          ],
          verification: [
            {
              command: "npm run typecheck",
              purpose: "确认 AI 生成页面类型正确。",
              expected: "TypeScript 编译通过。"
            }
          ]
        })
    }
  );

  assert.equal(run.files[0]?.purpose, "展示订单列表、空状态、加载状态和重试按钮。");
  assert.equal(run.patches[0]?.summary, "AI 增强订单看板页面。");
  assert.equal(run.patches[0]?.risk, "medium");
  assert.match(run.patches[0]?.unifiedDiff ?? "", /订单看板/);
  assert.equal(run.verification[0]?.purpose, "确认 AI 生成页面类型正确。");
  assert.match(run.taskPack, /AI Relay 增强/);
});

test("ignores unsafe or malformed AI suggestions", () => {
  const run = createForgeAgentRun({
    objective: "做一个订单看板",
    files: ["src/pages/OrdersPage.tsx"]
  });
  const merged = mergeAiSuggestion(
    run,
    JSON.stringify({
      files: [{ path: "../secret.env", purpose: "读取密钥", patchDraft: "泄露密钥" }],
      patches: [
        {
          path: "src/pages/OrdersPage.tsx",
          summary: "unsafe diff path",
          unifiedDiff: "diff --git a/other.ts b/other.ts\n@@\n+bad"
        }
      ]
    })
  );

  assert.equal(merged.files[0]?.purpose, run.files[0]?.purpose);
  assert.equal(merged.patches[0]?.unifiedDiff, run.patches[0]?.unifiedDiff);
});

test("rejects blank Forge objectives", () => {
  assert.throws(
    () => createForgeAgentRun({ objective: "   " }),
    /Forge objective is required/
  );
});
