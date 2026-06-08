import { randomUUID } from "node:crypto";
import type {
  ForgeFilePlan,
  ForgePatchDraft,
  ForgeRun,
  ForgeRunCapability,
  ForgeConversationContext,
  ForgeConversationMessage,
  ForgeRunRepositoryKind,
  ForgeSandboxPlan,
  ForgeVerificationStep,
  CreateForgeRunInput
} from "@lingbase/shared";

const capabilityLabels: Record<ForgeRunCapability, string> = {
  auth: "用户认证",
  database: "业务数据表",
  storage: "文件上传",
  ai: "AI 中转",
  billing: "账单支付"
};

const repositoryLabels: Record<ForgeRunRepositoryKind, string> = {
  "react-vite": "React + Vite 前端",
  nextjs: "Next.js 全栈应用",
  "node-api": "Node.js API 服务",
  fullstack: "全栈应用"
};

const defaultCommandsByRepository: Record<ForgeRunRepositoryKind, string[]> = {
  "react-vite": ["npm run typecheck", "npm run build"],
  nextjs: ["npm run lint", "npm run build"],
  "node-api": ["npm run typecheck", "npm test"],
  fullstack: ["npm run typecheck", "npm test", "npm run build"]
};

function isForgeRunCapability(value: unknown): value is ForgeRunCapability {
  return typeof value === "string" && value in capabilityLabels;
}

function normalizeCapabilities(input: CreateForgeRunInput): ForgeRunCapability[] {
  const candidates = Array.isArray(input.capabilities) && input.capabilities.length ? input.capabilities : ["database"];
  const unique = new Set<ForgeRunCapability>();

  for (const capability of candidates) {
    if (isForgeRunCapability(capability)) {
      unique.add(capability);
    }
  }

  return unique.size > 0 ? [...unique] : ["database"];
}

function normalizeFiles(input: CreateForgeRunInput, capabilities: ForgeRunCapability[], repositoryKind: ForgeRunRepositoryKind) {
  const provided = (Array.isArray(input.files) ? input.files : [])
    .map((file) => (typeof file === "string" ? file.trim() : ""))
    .filter(Boolean);

  if (provided?.length) {
    return provided;
  }

  const files = new Set<string>();
  if (repositoryKind === "react-vite") {
    files.add("src/pages/BasevoraFeature.tsx");
    files.add("src/styles/basevora-feature.css");
  } else if (repositoryKind === "nextjs") {
    files.add("app/basevora-feature/page.tsx");
    files.add("app/api/basevora/route.ts");
  } else if (repositoryKind === "node-api") {
    files.add("src/routes/basevora.ts");
    files.add("src/services/basevora.ts");
  } else {
    files.add("src/pages/BasevoraFeature.tsx");
    files.add("src/server/basevora.ts");
  }

  if (capabilities.includes("auth")) files.add("src/server/auth.ts");
  if (capabilities.includes("database")) files.add("src/server/basevora-db.ts");
  if (capabilities.includes("storage")) files.add("src/server/storage.ts");
  if (capabilities.includes("ai")) files.add("src/server/ai-relay.ts");
  if (capabilities.includes("billing")) files.add("src/server/billing.ts");
  return [...files];
}

function normalizeForgePatchPath(value: unknown) {
  if (typeof value !== "string") {
    return undefined;
  }

  const normalized = value.trim().replace(/\\/g, "/").replace(/^\/+/, "");
  if (
    !normalized ||
    normalized.includes("..") ||
    normalized.startsWith(".") ||
    /^[a-zA-Z]:/.test(normalized) ||
    /(^|\/)(node_modules|dist|build|coverage|\.git|\.env|\.ssh|secrets)(\/|$)/i.test(normalized)
  ) {
    return undefined;
  }

  return normalized.slice(0, 240);
}

function normalizeDirectPatch(input: CreateForgeRunInput): ForgePatchDraft | undefined {
  const path = normalizeForgePatchPath(input.directPatch?.path);
  if (!path || typeof input.directPatch?.unifiedDiff !== "string") {
    return undefined;
  }

  const unifiedDiff = input.directPatch.unifiedDiff.trim();
  if (
    !unifiedDiff ||
    unifiedDiff.length > 80_000 ||
    !unifiedDiff.includes(`diff --git a/${path} b/${path}`) ||
    !unifiedDiff.includes(`--- a/${path}`) ||
    !unifiedDiff.includes(`+++ b/${path}`)
  ) {
    throw new Error("Direct patch must be a unified diff for the target file.");
  }

  return {
    path,
    summary: normalizeSuggestedString(input.directPatch.summary) ?? "Direct code draft patch from Basevora editor.",
    risk: normalizeSuggestedRisk(input.directPatch.risk) ?? "medium",
    unifiedDiff
  };
}

function purposeForFile(path: string, capabilities: ForgeRunCapability[]) {
  if (/style|css/i.test(path)) {
    return "承载页面布局、状态样式和移动端适配，保持项目现有视觉规范。";
  }

  if (/auth/i.test(path) || capabilities.includes("auth") && /server/i.test(path)) {
    return "封装登录、会话或用户上下文，避免把服务端凭证暴露给浏览器。";
  }

  if (/storage|upload/i.test(path) || capabilities.includes("storage") && /server/i.test(path)) {
    return "封装签名上传、下载链接和文件状态处理。";
  }

  if (/ai/i.test(path) || capabilities.includes("ai") && /server/i.test(path)) {
    return "通过服务端代理调用 Basevora AI Relay，前端只消费业务接口。";
  }

  if (/billing|payment/i.test(path) || capabilities.includes("billing") && /server/i.test(path)) {
    return "封装套餐、付款链接和订单状态读取。";
  }

  if (/server|route|api/i.test(path)) {
    return "提供服务端代理，使用 @lingbase/sdk-js 调用 Basevora 数据和能力接口。";
  }

  return "实现用户可见页面，包含加载、空状态、错误状态和可恢复操作。";
}

function patchDraftForFile(path: string, objective: string, tableName: string) {
  if (/style|css/i.test(path)) {
    return "新增紧凑、响应式、可扫描的业务界面样式，不使用营销化大首屏。";
  }

  if (/server|route|api/i.test(path)) {
    return `创建服务端代理：读取 LINGBASE_API_KEY 和 LINGBASE_PROJECT_ID，优先查询 ${tableName}，并把错误转换为前端可理解的 JSON。`;
  }

  return `创建或更新页面组件：围绕“${objective}”展示真实业务数据，并提供刷新、重试和下一步动作。`;
}

function safeSymbolName(path: string) {
  const baseName = path.split(/[\\/]/).pop()?.replace(/\.[^.]+$/, "") || "BasevoraFeature";
  const words = baseName
    .replace(/[^a-zA-Z0-9]+/g, " ")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  const symbol = words.map((word) => `${word[0]?.toUpperCase() ?? ""}${word.slice(1)}`).join("");
  return symbol || "BasevoraFeature";
}

function unifiedDiffForFile(file: ForgeFilePlan, objective: string, tableName: string, capabilities: ForgeRunCapability[]) {
  if (/style|css/i.test(file.path)) {
    return [
      `diff --git a/${file.path} b/${file.path}`,
      "new file mode 100644",
      "index 0000000..1111111",
      "--- /dev/null",
      `+++ b/${file.path}`,
      "@@",
      "+.basevora-generated-page {",
      "+  display: grid;",
      "+  gap: 16px;",
      "+  min-height: 100%;",
      "+}",
      "+",
      "+.basevora-generated-page [data-state] {",
      "+  border: 1px solid var(--line);",
      "+  background: var(--surface-raised);",
      "+  border-radius: 8px;",
      "+  padding: 12px;",
      "+}"
    ].join("\n");
  }

  if (/server|route|api/i.test(file.path)) {
    const capabilityRoutes = capabilities.map((capability) => `// ${capabilityLabels[capability]}: keep secrets on the server.`).join("\n+");
    return [
      `diff --git a/${file.path} b/${file.path}`,
      "new file mode 100644",
      "index 0000000..1111111",
      "--- /dev/null",
      `+++ b/${file.path}`,
      "@@",
      "+import { createClient } from \"@lingbase/sdk-js\";",
      "+",
      "+const lingbase = createClient({",
      "+  baseUrl: process.env.BASEVORA_API_URL ?? \"https://basevora.tokenaicloud.com/api\",",
      "+  apiKey: process.env.LINGBASE_API_KEY",
      "+});",
      "+",
      `+const projectId = process.env.LINGBASE_PROJECT_ID ?? \"your-project-id\";`,
      `+const tableName = \"${tableName}\";`,
      "+",
      `+${capabilityRoutes}`,
      "+export async function loadBasevoraRows() {",
      "+  return lingbase.from(projectId, tableName).select({ limit: 20 });",
      "+}"
    ].join("\n");
  }

  const componentName = safeSymbolName(file.path);
  return [
    `diff --git a/${file.path} b/${file.path}`,
    "new file mode 100644",
    "index 0000000..1111111",
    "--- /dev/null",
    `+++ b/${file.path}`,
    "@@",
    "+import { useEffect, useState } from \"react\";",
    "+",
    `+export function ${componentName}() {`,
    "+  const [status, setStatus] = useState(\"正在连接 Basevora...\");",
    "+",
    "+  useEffect(() => {",
    "+    fetch(\"/api/basevora\")",
    "+      .then((response) => response.ok ? response.json() : Promise.reject(response))",
    "+      .then(() => setStatus(\"已连接 Basevora\"))",
    "+      .catch(() => setStatus(\"连接失败，请检查服务端代理和环境变量。\"));",
    "+  }, []);",
    "+",
    "+  return (",
    "+    <main className=\"basevora-generated-page\">",
    `+      <h1>${objective}</h1>`,
    "+      <p data-state>{status}</p>",
    "+    </main>",
    "+  );",
    "+}"
  ].join("\n");
}

function riskForPatch(file: ForgeFilePlan, capabilities: ForgeRunCapability[]) {
  if (/billing|payment/i.test(file.path) || capabilities.includes("billing")) return "high";
  if (/auth|server|route|api/i.test(file.path) || capabilities.includes("auth") || capabilities.includes("ai")) return "medium";
  return "low";
}

function buildPatchDrafts(files: ForgeFilePlan[], objective: string, tableName: string, capabilities: ForgeRunCapability[]): ForgePatchDraft[] {
  return files.map((file) => ({
    path: file.path,
    summary: file.patchDraft,
    risk: riskForPatch(file, capabilities),
    unifiedDiff: unifiedDiffForFile(file, objective, tableName, capabilities)
  }));
}

function verificationPurpose(command: string) {
  if (command.includes("typecheck") || command.includes("tsc")) return "确认 TypeScript 类型、导入和组件 props 没有破损。";
  if (command.includes("build")) return "确认生产构建可完成，前端包不泄露服务端密钥。";
  if (command.includes("test")) return "确认关键单元、集成或商业化烟测仍然通过。";
  if (command.includes("playwright") || command.includes("browser")) return "确认浏览器流程、空状态和错误状态可用。";
  return "确认项目约定的验收命令通过。";
}

function buildSandboxPlan(runId: string, verification: ForgeVerificationStep[]): ForgeSandboxPlan {
  return {
    id: `sandbox_${runId.replace(/^(forge|codex)_run_/, "")}`,
    mode: "local-sandbox",
    workspaceStrategy: "从干净分支或临时 worktree 应用 Patch Bundle，先跑最小失败命令，再跑完整验收命令。",
    safetyChecks: [
      "应用 patch 前确认 git status，不覆盖用户未提交改动。",
      "服务端密钥只放在本地环境变量或部署平台 Secret，不写进前端包和 diff。",
      "先验证类型和构建，再做浏览器流程和商业化烟测。",
      "如果任一命令失败，停止上线动作，把失败日志带回 Forge Run。"
    ],
    commands: verification.map((step) => ({
      command: step.command,
      purpose: step.purpose,
      timeoutSeconds: step.command.includes("commercial-readiness") ? 180 : step.command.includes("build") ? 120 : 90,
      successSignal: step.expected
    })),
    reportTemplate: [
      "Forge Sandbox Report",
      "",
      "- Patch bundle: applied / skipped",
      "- Commands passed:",
      "- Commands failed:",
      "- Browser check:",
      "- Secrets exposure check:",
      "- Next repair log:"
    ].join("\n")
  };
}

function buildRecoverySteps(failureLog?: string) {
  const normalized = failureLog?.toLowerCase() ?? "";
  const steps = [
    "先只处理第一个失败点，修完后重新运行同一条验证命令。",
    "如果失败来自 Basevora 接口，先确认 API URL、Project ID、服务端 Key 和后端代理路由。"
  ];

  if (normalized.includes("tsc") || normalized.includes("typescript") || normalized.includes("type")) {
    steps.push("类型失败时优先修正共享类型、导入路径和组件 props，不用 any 掩盖真实契约。");
  }

  if (normalized.includes("locator") || normalized.includes("playwright") || normalized.includes("timeout")) {
    steps.push("浏览器失败时重新检查选择器、加载状态和移动端布局，必要时补稳定的 aria-label。");
  }

  if (normalized.includes("failed to fetch") || normalized.includes("500") || normalized.includes("network")) {
    steps.push("网络失败时先用 curl 或浏览器 network 面板确认代理接口响应，再回到前端状态处理。");
  }

  if (failureLog?.trim()) {
    steps.push("把失败日志保留在交付说明里，记录已修复原因和最终通过的命令。");
  } else {
    steps.push("如果下一轮出现失败，把完整错误日志贴回 Forge Run，再生成修复计划。");
  }

  return steps;
}

function normalizeConversation(input: CreateForgeRunInput, objective: string, createdAt: string): ForgeConversationContext {
  const provided = Array.isArray(input.conversation) ? input.conversation : [];
  const messages: ForgeConversationMessage[] = provided
    .map((message, index) => {
      const role = message?.role === "assistant" || message?.role === "system" || message?.role === "user"
        ? message.role
        : "user";
      const content = typeof message?.content === "string" ? message.content.trim() : "";
      return content
        ? {
            id: `forge_msg_${index + 1}`,
            role,
            content: content.slice(0, 2000),
            createdAt
          }
        : undefined;
    })
    .filter((message): message is ForgeConversationMessage => Boolean(message));

  if (messages.length === 0) {
    messages.push({
      id: "forge_msg_1",
      role: "user",
      content: objective,
      createdAt
    });
  }

  const combined = messages.map((message) => `${message.role}: ${message.content}`).join("\n");
  const normalized = combined.toLowerCase();
  const clarificationQuestions = [
    !/(登录|认证|账号|会员|用户)/.test(combined) ? "这个页面是否需要登录后才能访问？" : undefined,
    !/(数据|订单|会员|工单|表|列表|看板|上传|支付|收款|ai|客服)/i.test(combined) ? "页面最核心要展示或处理哪类业务数据？" : undefined,
    !/(上线|部署|验收|测试|交付|客户)/.test(combined) ? "上线验收时，客户最需要确认哪一个成功结果？" : undefined,
    !/(移动|手机|小程序|桌面|后台|管理端)/.test(combined) ? "页面主要给手机用户、小程序用户，还是后台运营人员使用？" : undefined
  ].filter((question): question is string => Boolean(question));
  const assumptions = [
    normalized.includes("payment") || combined.includes("收款") || combined.includes("支付") || combined.includes("付款")
      ? "涉及收款能力，生成方案必须包含订单状态、失败提示和人工复核点。"
      : undefined,
    combined.includes("上传") || normalized.includes("upload")
      ? "涉及文件上传，服务端必须签发上传/下载链接，前端不能接触对象存储密钥。"
      : undefined,
    combined.includes("AI") || combined.includes("客服") || normalized.includes("chat")
      ? "涉及 AI 对话，前端只调用业务接口，模型密钥必须留在 Basevora 服务端。"
      : undefined,
    "默认按一条可运行竖切交付：页面、服务端代理、状态处理、验证命令和交付说明一起完成。"
  ].filter((assumption): assumption is string => Boolean(assumption));

  return {
    messages,
    summary: messages.slice(-4).map((message) => `${message.role}: ${message.content}`).join("\n"),
    clarificationQuestions,
    assumptions
  };
}

function buildTaskPack(run: Omit<ForgeRun, "taskPack">) {
  const capabilityText = run.capabilities.map((capability) => capabilityLabels[capability]).join("、");
  const conversationText = run.conversation
    ? [
        "## 对话上下文",
        run.conversation.summary,
        "",
        "### 需要确认的问题",
        ...(run.conversation.clarificationQuestions.length
          ? run.conversation.clarificationQuestions.map((question) => `- ${question}`)
          : ["- 暂无明显缺口，可以先生成一条最小可运行竖切。"]),
        "",
        "### 当前假设",
        ...run.conversation.assumptions.map((assumption) => `- ${assumption}`),
        ""
      ].join("\n")
    : "";
  const phaseText = run.phases
    .map((phase, index) => `${index + 1}. ${phase.title}：${phase.detail}\n   产出：${phase.expectedOutput}`)
    .join("\n");
  const fileText = run.files
    .map((file) => `- ${file.path}（${file.changeType === "create" ? "新增" : "修改"}）：${file.purpose}\n  Patch 草案：${file.patchDraft}`)
    .join("\n");
  const verificationText = run.verification
    .map((step) => `- \`${step.command}\`：${step.purpose}\n  通过标准：${step.expected}`)
    .join("\n");
  const patchText = run.patches
    .map((patch) => `- ${patch.path}（风险：${patch.risk}）：${patch.summary}\n\`\`\`diff\n${patch.unifiedDiff}\n\`\`\``)
    .join("\n");
  const sandboxText = [
    `模式：${run.sandbox.mode}`,
    `策略：${run.sandbox.workspaceStrategy}`,
    "安全检查：",
    ...run.sandbox.safetyChecks.map((check) => `- ${check}`),
    "沙箱命令：",
    ...run.sandbox.commands.map((command) => `- \`${command.command}\`（${command.timeoutSeconds}s）：${command.purpose}`)
  ].join("\n");
  const recoveryText = run.recovery.map((step) => `- ${step}`).join("\n");

  return [
    "# Basevora Forge Run",
    "",
    `运行 ID：${run.id}`,
    `目标：${run.objective}`,
    `仓库类型：${repositoryLabels[run.repositoryKind]}`,
    `项目 ID：${run.projectId ?? "待选择"}`,
    `优先数据表：${run.tableName}`,
    `能力范围：${capabilityText}`,
    "",
    conversationText,
    ...(run.repositoryContext
      ? [
          "## 仓库上下文",
          `仓库：${run.repositoryContext.rootLabel}`,
          "",
          "### Package scripts",
          ...(Object.keys(run.repositoryContext.packageScripts).length
            ? Object.entries(run.repositoryContext.packageScripts).map(([name, command]) => `- ${name}: ${command}`)
            : ["- 未读取到 package scripts"]),
          "",
          "### 已读取文件",
          ...run.repositoryContext.files.map((file) => [
            `- ${file.path}${file.truncated ? "（已截断）" : ""}：${file.purpose}`,
            "```",
            file.contentPreview,
            "```"
          ].join("\n")),
          ...(run.repositoryContext.skipped.length
            ? ["", "### 已跳过", ...run.repositoryContext.skipped.map((item) => `- ${item}`)]
            : []),
          ""
        ]
      : []),
    "## 执行阶段",
    phaseText,
    "",
    "## 文件计划",
    fileText,
    "",
    "## 验证命令",
    verificationText,
    "",
    "## Patch/Diff 草案",
    patchText,
    "",
    "## 沙箱验证计划",
    sandboxText,
    "",
    "## 失败修复策略",
    recoveryText,
    "",
    "## Forge 执行边界",
    "- 先读现有路由、组件、样式、测试和脚本，再编辑文件。",
    "- Basevora API Key、模型 Key、支付密钥只允许放在服务端环境变量。",
    "- 优先交付一条可运行竖切：页面、代理、状态处理、验证命令一起完成。",
    "- 不重写无关模块，不回滚用户已有改动。",
    "- 每次修复后重新跑最小失败命令，再跑完整验收。"
  ].join("\n");
}

export function createForgeAgentRun(input: CreateForgeRunInput, now = new Date()): ForgeRun {
  const objective = typeof input.objective === "string" ? input.objective.trim() : "";
  if (!objective) {
    throw new Error("Forge objective is required.");
  }

  const repositoryKind =
    input.repositoryKind && input.repositoryKind in repositoryLabels ? input.repositoryKind : "react-vite";
  const tableName = typeof input.tableName === "string" && input.tableName.trim() ? input.tableName.trim() : "app_todos";
  const capabilities = normalizeCapabilities(input);
  const providedCommands = Array.isArray(input.verificationCommands) ? input.verificationCommands : [];
  const commands = providedCommands.filter(Boolean).length
    ? providedCommands.map((command) => (typeof command === "string" ? command.trim() : "")).filter(Boolean)
    : defaultCommandsByRepository[repositoryKind];
  const failureLog = typeof input.failureLog === "string" ? input.failureLog : undefined;
  const hasFailureLog = Boolean(failureLog?.trim());
  const createdAt = now.toISOString();
  const conversation = normalizeConversation(input, objective, createdAt);
  const directPatch = normalizeDirectPatch(input);
  const files: ForgeFilePlan[] = (directPatch ? [directPatch.path] : normalizeFiles(input, capabilities, repositoryKind)).map((path) => ({
    path,
    purpose: purposeForFile(path, capabilities),
    changeType: directPatch ? "update" : path.includes("src/") || path.includes("app/") ? "create" : "update",
    patchDraft: directPatch ? directPatch.summary : patchDraftForFile(path, objective, tableName)
  }));
  const verification: ForgeVerificationStep[] = commands.map((command) => ({
    command,
    purpose: verificationPurpose(command),
    expected: "命令退出码为 0；如涉及浏览器，关键按钮、空状态、错误状态都可见。"
  }));
  const id = `forge_run_${randomUUID()}`;
  const runBase: Omit<ForgeRun, "taskPack"> = {
    id,
    objective,
    repositoryKind,
    projectId: typeof input.projectId === "string" && input.projectId.trim() ? input.projectId.trim() : undefined,
    tableName,
    capabilities,
    conversation,
    repositoryContext: input.repositoryContext,
    phases: [
      {
        id: "read-repo",
        title: "读取仓库上下文",
        detail: "扫描 package scripts、路由、页面、样式和测试入口，确认现有工程约定。",
        status: "ready",
        expectedOutput: "列出要复用的组件、SDK 调用方式和验证脚本。"
      },
      {
        id: "plan-slice",
        title: "拆成可交付竖切",
        detail: "把需求压缩成页面、服务端代理、状态处理和验收四个面。",
        status: "ready",
        expectedOutput: "明确最小可上线范围，避免散开做大重构。"
      },
      {
        id: "edit-files",
        title: "编辑文件",
        detail: "按文件计划实现功能，并保持 Basevora 服务端凭证边界。",
        status: "ready",
        expectedOutput: "形成小而完整的 diff，普通用户能看懂并操作。"
      },
      {
        id: "verify",
        title: "运行验证",
        detail: "执行类型检查、构建、测试或浏览器 smoke，记录结果。",
        status: "ready",
        expectedOutput: "给出通过命令；失败时附上第一处失败日志。"
      },
      {
        id: "repair",
        title: "失败修复",
        detail: hasFailureLog ? "已收到失败日志，优先按日志生成修复路径。" : "如果下一轮失败，把日志带回本 Run 继续修。",
        status: hasFailureLog ? "ready" : "manual",
        expectedOutput: "修复后重新跑同一条失败命令，直到通过。"
      },
      {
        id: "ship",
        title: "交付说明",
        detail: "汇总改动、验证结果、环境变量和后续风险。",
        status: "manual",
        expectedOutput: "用户可以直接部署或交给开发继续接手。"
      }
    ],
    files,
    verification,
    patches: directPatch ? [directPatch] : buildPatchDrafts(files, objective, tableName, capabilities),
    sandbox: buildSandboxPlan(id, verification),
    recovery: buildRecoverySteps(failureLog),
    createdAt
  };

  return {
    ...runBase,
    taskPack: buildTaskPack(runBase)
  };
}

export interface ForgeAgentAiSuggestion {
  files?: Array<{
    path?: unknown;
    purpose?: unknown;
    patchDraft?: unknown;
  }>;
  patches?: Array<{
    path?: unknown;
    summary?: unknown;
    risk?: unknown;
    unifiedDiff?: unknown;
  }>;
  verification?: Array<{
    command?: unknown;
    purpose?: unknown;
    expected?: unknown;
  }>;
}

export async function createForgeAgentRunWithAi(
  input: CreateForgeRunInput,
  options: {
    generateSuggestion: (prompt: string) => Promise<string | undefined>;
    now?: Date;
  }
): Promise<ForgeRun> {
  const run = createForgeAgentRun(input, options.now);
  const suggestionText = await options.generateSuggestion(buildAiForgePrompt(run));
  return mergeAiSuggestion(run, suggestionText);
}

export function mergeAiSuggestion(run: ForgeRun, suggestionText?: string): ForgeRun {
  const suggestion = parseAiSuggestion(suggestionText);
  if (!suggestion) {
    return run;
  }

  const files = run.files.map((file) => {
    const suggested = suggestion.files?.find((item) => normalizeSuggestedString(item.path) === file.path);
    return {
      ...file,
      purpose: normalizeSuggestedString(suggested?.purpose) ?? file.purpose,
      patchDraft: normalizeSuggestedString(suggested?.patchDraft) ?? file.patchDraft
    };
  });
  const verification = run.verification.map((step) => {
    const suggested = suggestion.verification?.find((item) => normalizeSuggestedString(item.command) === step.command);
    return {
      ...step,
      purpose: normalizeSuggestedString(suggested?.purpose) ?? step.purpose,
      expected: normalizeSuggestedString(suggested?.expected) ?? step.expected
    };
  });
  const patches = run.patches.map((patch) => {
    const suggested = suggestion.patches?.find((item) => normalizeSuggestedString(item.path) === patch.path);
    const suggestedRisk = normalizeSuggestedRisk(suggested?.risk);
    return {
      ...patch,
      summary: normalizeSuggestedString(suggested?.summary) ?? patch.summary,
      risk: suggestedRisk ?? patch.risk,
      unifiedDiff: normalizeSuggestedDiff(suggested?.unifiedDiff, patch.path) ?? patch.unifiedDiff
    };
  });
  const runBase: Omit<ForgeRun, "taskPack"> = {
    ...run,
    phases: run.phases.map((phase) =>
      phase.id === "edit-files"
        ? {
            ...phase,
            detail: "AI Relay 已补强文件计划和 patch 草案；写回前仍需沙箱验证和人工审查。"
          }
        : phase
    ),
    files,
    verification,
    patches
  };

  return {
    ...runBase,
    taskPack: [
      "## AI Relay 增强",
      "本任务包已使用 AI Relay 补强文件计划、patch 草案和验收说明；真实仓库写回仍受沙箱与审批策略限制。",
      "",
      buildTaskPack(runBase)
    ].join("\n")
  };
}

function buildAiForgePrompt(run: ForgeRun) {
  return [
    "你是 Basevora Forge 的代码任务规划器。只输出 JSON，不要 Markdown。",
    "目标：补强文件计划、patch 草案和验收标准；不要编造密钥、不要写真实客户数据、不要要求自动写回仓库。",
    "JSON schema:",
    "{\"files\":[{\"path\":\"string\",\"purpose\":\"string\",\"patchDraft\":\"string\"}],\"patches\":[{\"path\":\"string\",\"summary\":\"string\",\"risk\":\"low|medium|high\",\"unifiedDiff\":\"string\"}],\"verification\":[{\"command\":\"string\",\"purpose\":\"string\",\"expected\":\"string\"}]}",
    "",
    JSON.stringify({
      objective: run.objective,
      repositoryKind: run.repositoryKind,
      projectId: run.projectId,
      tableName: run.tableName,
      capabilities: run.capabilities,
      conversation: run.conversation,
      repositoryContext: run.repositoryContext
        ? {
            rootLabel: run.repositoryContext.rootLabel,
            packageScripts: run.repositoryContext.packageScripts,
            files: run.repositoryContext.files.map((file) => ({
              path: file.path,
              purpose: file.purpose,
              contentPreview: file.contentPreview.slice(0, 2000),
              truncated: file.truncated
            })),
            skipped: run.repositoryContext.skipped
          }
        : undefined,
      files: run.files,
      verification: run.verification,
      patchPaths: run.patches.map((patch) => patch.path)
    })
  ].join("\n");
}

function parseAiSuggestion(text?: string): ForgeAgentAiSuggestion | undefined {
  const jsonText = extractJsonObject(text);
  if (!jsonText) {
    return undefined;
  }

  try {
    const parsed = JSON.parse(jsonText) as ForgeAgentAiSuggestion;
    if (!parsed || typeof parsed !== "object") {
      return undefined;
    }

    return parsed;
  } catch {
    return undefined;
  }
}

function extractJsonObject(text?: string) {
  if (!text) {
    return undefined;
  }

  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/i)?.[1]?.trim();
  if (fenced?.startsWith("{") && fenced.endsWith("}")) {
    return fenced;
  }

  const start = text.indexOf("{");
  const end = text.lastIndexOf("}");
  if (start === -1 || end <= start) {
    return undefined;
  }

  return text.slice(start, end + 1);
}

function normalizeSuggestedString(value: unknown) {
  if (typeof value !== "string") {
    return undefined;
  }

  const normalized = value.trim();
  return normalized ? normalized.slice(0, 4000) : undefined;
}

function normalizeSuggestedRisk(value: unknown): ForgePatchDraft["risk"] | undefined {
  return value === "low" || value === "medium" || value === "high" ? value : undefined;
}

function normalizeSuggestedDiff(value: unknown, path: string) {
  const normalized = normalizeSuggestedString(value);
  if (!normalized || !normalized.includes(`diff --git a/${path} b/${path}`)) {
    return undefined;
  }

  return normalized;
}
