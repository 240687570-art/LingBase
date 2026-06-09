import { createClient } from "@lingbase/sdk-js";
import { TeamsPanel } from "./components/TeamsPanel";
import "./components/ui.css";
import "./styles-enhanced.css";
import "./styles-dashboard-enhanced.css";
import "./styles-auth-enhanced.css";
import "./styles-forge-enhanced.css";
import type {
  AiRelayUsageSummary,
  AuthSession,
  AuthAuditLog,
  AutomationStatusResponse,
  AuthUser,
  AppTable,
  BillingCheckout,
  BillingOrder,
  BillingPackage,
  BillingPaymentProvider,
  CreateForgeDirectPatchInput,
  ForgePatchRisk,
  ForgeRepositoryFileResponse,
  ForgeRepositoryTreeResponse,
  ForgeRun,
  ForgeRunCapability,
  ForgeSandboxApplyResult,
  ForgeSandboxRun,
  CreateAppTableInput,
  CreatedProjectApiKey,
  LingBaseProject,
  PilotLead,
  PilotLeadStatus,
  PlatformSession,
  ProjectApiKey,
  ProjectAuthConfig,
  RuntimeStatusResponse,
  StorageBucket,
  StorageObject
} from "@lingbase/shared";
import {
  Activity,
  ArrowRight,
  BarChart3,
  BookOpen,
  Bot,
  Braces,
  CheckCircle2,
  Copy,
  CreditCard,
  Database,
  ExternalLink,
  FileCode2,
  FolderPlus,
  Inbox,
  KeyRound,
  Layers,
  ListChecks,
  MessageSquarePlus,
  PlayCircle,
  RefreshCcw,
  Settings,
  Shield,
  TerminalSquare,
  UploadCloud,
  Users
} from "lucide-react";
import { FormEvent, useEffect, useMemo, useState } from "react";

export function ForgePanel(props: {
  selectedProject: LingBaseProject | undefined;
  hasRuntimeKey: boolean;
  defaultTableName: string;
  defaultTable: AppTable | undefined;
  authUserCount: number;
  bucketCount: number;
  aiRelayReady: boolean;
  alipayReady: boolean;
  selectedStarterId: string;
  setSelectedStarterId: (value: string) => void;
  featureBrief: string;
  setFeatureBrief: (value: string) => void;
  chatDraft: string;
  setChatDraft: (value: string) => void;
  chatMessages: ForgeChatMessage[];
  appendUserMessage: (value: string) => void;
  failureLog: string;
  setFailureLog: (value: string) => void;
  latestRun: ForgeRun | null;
  latestSandboxRun: ForgeSandboxRun | null;
  latestApplyResult: ForgeSandboxApplyResult | null;
  applyHistory: ForgeSandboxApplyResult[];
  runHistory: ForgeRunHistoryEntry[];
  repositoryTree: ForgeRepositoryTreeResponse | null;
  repositoryFile: ForgeRepositoryFileResponse | null;
  repositoryBrowserStatus: string;
  runtimeStatus: RuntimeStatusResponse | null;
  canRunForgeRunner: boolean;
  handleCreateForgeRun: () => Promise<void>;
  handleCreateForgeRunFromDirectPatch: (directPatch: CreateForgeDirectPatchInput, objective: string) => Promise<void>;
  handleRunForgeSandbox: () => Promise<void>;
  handleRunForgeSandboxRunner: () => Promise<void>;
  handleRepairForgeSandboxRun: () => Promise<void>;
  handleApplyForgeSandboxRun: () => Promise<void>;
  handleRefreshForgeApplyHistory: () => Promise<void>;
  handleSelectForgeRun: (entry: ForgeRunHistoryEntry) => void;
  handleReplayForgeRunWithFailure: (entry: ForgeRunHistoryEntry) => void;
  handleClearForgeRunHistory: () => void;
  handleLoadRepositoryTree: (path?: string) => Promise<void>;
  handleOpenRepositoryFile: (path: string) => Promise<void>;
  setActivePanel: (panel: Panel) => void;
  copyText: (value: string) => Promise<void>;
  disabled: boolean;
}) {
  const starter = forgeStarters.find((item) => item.id === props.selectedStarterId) ?? forgeStarters[0]!;
  const projectId = props.selectedProject?.id ?? "your-project-id";
  const tableName = props.defaultTableName || "app_todos";
  const componentName = `${componentNameFromStarter(starter.id)}Page`;
  const columns = props.defaultTable?.columns.slice(0, 8) ?? [];
  const rowType = columns.length > 0
    ? [
      `type ${componentName}Row = {`,
      ...columns.map((column) => `  ${typePropertyName(column.name)}${column.nullable ? "?" : ""}: ${typeScriptTypeForColumn(column.type)};`),
      "};"
    ].join("\n")
    : `type ${componentName}Row = Record<string, unknown>;`;
  const capabilityStatus = [
    {
      label: "项目",
      value: props.selectedProject?.name ?? "待创建",
      ready: Boolean(props.selectedProject),
      panel: "quickstart" as Panel
    },
    {
      label: "服务端凭证",
      value: props.hasRuntimeKey ? "已验证或已粘贴" : "待验证",
      ready: props.hasRuntimeKey,
      panel: "keys" as Panel
    },
    {
      label: "数据表",
      value: props.defaultTable ? tableName : "待生成",
      ready: Boolean(props.defaultTable),
      panel: "dataGoal" as Panel
    },
    {
      label: "认证",
      value: props.authUserCount > 0 ? `${props.authUserCount} 个用户` : "可接入",
      ready: props.authUserCount > 0,
      panel: "authGoal" as Panel
    },
    {
      label: "文件",
      value: props.bucketCount > 0 ? `${props.bucketCount} 个文件桶` : "可接入",
      ready: props.bucketCount > 0,
      panel: "storageGoal" as Panel
    },
    {
      label: "AI / 支付",
      value: `${props.aiRelayReady ? "AI 可用" : "AI 待配置"}，${props.alipayReady ? "支付可用" : "支付待配置"}`,
      ready: props.aiRelayReady || props.alipayReady,
      panel: props.aiRelayReady ? "aiGoal" as Panel : "billingGoal" as Panel
    }
  ];
  const writebackPolicy = props.runtimeStatus?.forgeRunner.writebackPolicy;
  const allowedPathPrefixes = writebackPolicy?.allowedPathPrefixes ?? [];
  const requiredCommands = writebackPolicy?.requiredCommands ?? [];
  const requiredBranch = writebackPolicy?.requiredBranch;
  const capabilityBenchmark = props.runtimeStatus?.forgeRunner.capabilityBenchmark;
  const benchmarkItems = capabilityBenchmark?.items ?? [];
  const writebackPolicyItems = [
    {
      label: "可写路径",
      value: allowedPathPrefixes.length > 0 ? allowedPathPrefixes.join(" / ") : "未配置",
      ready: allowedPathPrefixes.length > 0
    },
    {
      label: "必过命令",
      value: requiredCommands.length > 0 ? requiredCommands.join(" / ") : "未配置",
      ready: requiredCommands.length > 0
    },
    {
      label: "目标分支",
      value: requiredBranch ?? "未限制",
      ready: Boolean(requiredBranch)
    }
  ];
  const serverSnippet = [
    "import { Router } from \"express\";",
    "import { createClient } from \"@lingbase/sdk-js\";",
    "",
    "export const basevoraRouter = Router();",
    "",
    "const lingbase = createClient({",
    "  baseUrl: process.env.BASEVORA_API_URL ?? \"https://basevora.tokenaicloud.com/api\",",
    "  apiKey: process.env.LINGBASE_API_KEY",
    "});",
    "",
    `const projectId = process.env.LINGBASE_PROJECT_ID ?? \"${projectId}\";`,
    "",
    `basevoraRouter.get(\"/basevora/${tableName}\", async (_req, res, next) => {`,
    "  try {",
    `    const rows = await lingbase.from(projectId, \"${tableName}\").select({ limit: 20 });`,
    "    res.json({ data: rows });",
    "  } catch (error) {",
    "    next(error);",
    "  }",
    "});",
    "",
    "basevoraRouter.post(\"/basevora/ai\", async (req, res, next) => {",
    "  try {",
    "    const completion = await lingbase.createChatCompletion(projectId, {",
    "      model: \"deepseek-chat\",",
    "      messages: [{ role: \"user\", content: String(req.body?.prompt ?? \"\") }]",
    "    });",
    "    res.json({ data: completion });",
    "  } catch (error) {",
    "    next(error);",
    "  }",
    "});"
  ].join("\n");
  const clientSnippet = [
    "import { useEffect, useState } from \"react\";",
    "",
    rowType,
    "",
    `export function ${componentName}() {`,
    `  const [rows, setRows] = useState<${componentName}Row[]>([]);`,
    "  const [status, setStatus] = useState(\"正在加载...\");",
    "",
    "  useEffect(() => {",
    "    let active = true;",
    `    fetch(\"/api/basevora/${tableName}\")`,
    "      .then((response) => response.json())",
    "      .then((payload) => {",
    "        if (!active) return;",
    "        setRows(payload.data ?? []);",
    "        setStatus(\"已连接 Basevora 后端\");",
    "      })",
    "      .catch(() => {",
    "        if (active) setStatus(\"连接失败，请检查服务端代理和环境变量。\");",
    "      });",
    "",
    "    return () => {",
    "      active = false;",
    "    };",
    "  }, []);",
    "",
    "  return (",
    "    <main className=\"basevora-generated-page\">",
    "      <header>",
    `        <span>${starter.scene}</span>`,
    `        <h1>${starter.title}</h1>`,
    "        <p>{status}</p>",
    "      </header>",
    "      <section>",
    "        {rows.length === 0 ? <p>还没有业务数据。</p> : null}",
    "        {rows.map((row, index) => (",
    "          <article key={String((row as { id?: string }).id ?? index)}>",
    "            <pre>{JSON.stringify(row, null, 2)}</pre>",
    "          </article>",
    "        ))}",
    "      </section>",
    "    </main>",
    "  );",
    "}"
  ].join("\n");
  const [directCodePath, setDirectCodePath] = useState(() =>
    localStorage.getItem(forgeCodePathStorageKey) ?? starter.files[0] ?? "apps/dashboard/src/pages/NewPage.tsx"
  );
  const [directCodeDraft, setDirectCodeDraft] = useState(() =>
    localStorage.getItem(forgeCodeDraftStorageKey) ?? clientSnippet
  );
  const directCodeLines = directCodeDraft ? directCodeDraft.split("\n").length : 0;
  const directCodeDiff = useMemo(
    () => props.repositoryFile ? buildForgeInlineDiff(props.repositoryFile.content, directCodeDraft) : null,
    [directCodeDraft, props.repositoryFile]
  );
  const directCodeHasChanges = Boolean(directCodeDiff?.changed);
  const directCodePatch = useMemo(
    () => props.repositoryFile && directCodeHasChanges
      ? buildForgeDraftPatch(directCodePath, props.repositoryFile.content, directCodeDraft)
      : "",
    [directCodeDraft, directCodeHasChanges, directCodePath, props.repositoryFile]
  );
  const directCodeReviewPrompt = [
    "请像资深产品工程师一样审阅下面这段代码，并生成可执行的修改方案。",
    "",
    `目标文件：${directCodePath || "未填写"}`,
    `当前项目：${props.selectedProject?.name ?? "未选择项目"}`,
    `业务目标：${props.featureBrief || starter.defaultBrief}`,
    "",
    "要求：",
    "1. 先判断代码能否直接进入项目。",
    "2. 指出缺少的依赖、接口、样式、错误状态和安全风险。",
    "3. 生成补丁预览和验证命令。",
    "4. 不要直接写回生产，先进入沙箱验证。",
    "",
    "代码：",
    "```tsx",
    directCodeDraft,
    "```",
    directCodePatch ? ["", "unified diff：", "```diff", directCodePatch, "```"].join("\n") : ""
  ].join("\n");
  function saveDirectCodeDraft() {
    localStorage.setItem(forgeCodePathStorageKey, directCodePath);
    localStorage.setItem(forgeCodeDraftStorageKey, directCodeDraft);
  }
  useEffect(() => {
    if (!props.repositoryFile) return;
    setDirectCodePath(props.repositoryFile.path);
    setDirectCodeDraft(props.repositoryFile.content);
  }, [props.repositoryFile?.path, props.repositoryFile?.content]);
  const testPlan = [
    "验收清单",
    "",
    "1. 服务端环境变量包含 BASEVORA_API_URL、LINGBASE_PROJECT_ID、LINGBASE_API_KEY。",
    "2. 浏览器里不出现 LINGBASE_API_KEY，也不把上游模型密钥写入前端包。",
    `3. 打开页面后能请求 /api/basevora/${tableName} 并显示业务数据或清晰空状态。`,
    "4. API 失败时页面显示可理解错误，不让用户停在空白页。",
    "5. 跑项目现有 typecheck、build 和关键浏览器 smoke。",
    "6. 如果涉及登录、上传、AI 或支付，分别跑 Basevora 对应任务向导确认链路可用。"
  ].join("\n");
  const taskPack = [
    "# Basevora 开发工坊任务包",
    "",
    `目标：${props.featureBrief || starter.defaultBrief}`,
    `推荐起点：${starter.title}`,
    `当前项目：${props.selectedProject?.name ?? "待创建项目"} (${projectId})`,
    `优先数据表：${tableName}`,
    `要创建或修改的文件：${starter.files.join("、")}`,
    "",
    "## 开发工坊执行规则",
    "- 先读现有项目结构、路由、样式和组件约定，再动手改代码。",
    "- 保持改动小而完整，优先做一条可运行的竖切。",
    "- Basevora API Key 只能放在服务端环境变量，浏览器前端只调用自己的后端代理。",
    "- UI 要有加载、空状态、错误状态和可恢复动作。",
    "- 代码完成后跑类型检查、构建和浏览器验证。",
    "",
    "## 实现步骤",
    "1. 新增服务端代理路由，使用 @lingbase/sdk-js 调用 Basevora。",
    "2. 新增前端页面，读取代理接口并展示业务数据。",
    "3. 按场景补登录、上传、AI 或支付按钮，未配置时给出明确提示。",
    "4. 复用项目现有设计系统，不新增无必要依赖。",
    "5. 把验收结果写进交付说明。",
    "",
    "## 服务端代理代码",
    "```ts",
    serverSnippet,
    "```",
    "",
    "## 前端页面骨架",
    "```tsx",
    clientSnippet,
    "```",
    "",
    "## 验收",
    testPlan
  ].join("\n");
  const activeTaskPack = displayForgeCopy(props.latestRun?.taskPack ?? taskPack);
  const agentRunJson = props.latestRun ? displayForgeCopy(JSON.stringify(props.latestRun, null, 2)) : "";
  const patchBundle = props.latestRun
    ? props.latestRun.patches.map((patch) => `# ${patch.path}\n风险：${patch.risk}\n${patch.summary}\n\n\`\`\`diff\n${patch.unifiedDiff}\n\`\`\``).join("\n\n")
    : "";
  const sandboxPlan = props.latestRun
    ? [
      "# Forge 沙箱验证计划",
      "",
      `策略：${props.latestRun.sandbox.workspaceStrategy}`,
      "",
      "## 安全检查",
      ...props.latestRun.sandbox.safetyChecks.map((check) => `- ${check}`),
      "",
      "## 命令",
      ...props.latestRun.sandbox.commands.map((command) => `- \`${command.command}\`：${command.purpose}`),
      "",
      "## 报告模板",
      displayForgeCopy(props.latestRun.sandbox.reportTemplate)
    ].join("\n")
    : "";
  const sandboxChangeSet = props.latestSandboxRun?.changeSet ?? [];
  const changeReviewText = sandboxChangeSet.length > 0
    ? [
      "# 写入前确认清单",
      "",
      `沙箱运行：${props.latestSandboxRun?.id ?? ""}`,
      `总体状态：${props.latestSandboxRun?.status ?? ""}`,
      "",
      ...sandboxChangeSet.map((change, index) => [
        `${index + 1}. ${change.path}`,
        `类型：${forgeChangeTypeLabel(change.changeType)}`,
        `状态：${forgeChangeStatusLabel(change.status)}`,
        `风险：${forgeRiskLabel(change.risk)}`,
        `新增行数：${change.appliedLines}`,
        `说明：${change.summary}`,
        `沙箱细节：${change.detail}`,
        change.diffPreview ? "```diff\n" + change.diffPreview + "\n```" : ""
      ].filter(Boolean).join("\n"))
    ].join("\n\n")
    : "";
  const canApplyForgeSandbox = Boolean(
    props.latestSandboxRun &&
    props.latestSandboxRun.mode === "isolated-runner" &&
    props.latestSandboxRun.status === "passed" &&
    props.latestSandboxRun.patchStatus === "passed" &&
    props.latestSandboxRun.commandStatus === "passed" &&
    props.canRunForgeRunner &&
    props.latestApplyResult?.status !== "applied"
  );
  const isolatedSandboxPassed = Boolean(
    props.latestSandboxRun &&
    props.latestSandboxRun.mode === "isolated-runner" &&
    props.latestSandboxRun.status === "passed" &&
    props.latestSandboxRun.patchStatus === "passed" &&
    props.latestSandboxRun.commandStatus === "passed"
  );
  const sandboxNeedsAttention = Boolean(
    props.latestSandboxRun &&
    (props.latestSandboxRun.status === "failed" || props.latestSandboxRun.status === "blocked")
  );
  const sandboxFailedPatches = props.latestSandboxRun?.patchResults.filter((result) => result.status === "rejected") ?? [];
  const sandboxFailedCommands = props.latestSandboxRun?.commandResults.filter((result) => result.status === "failed" || result.status === "blocked") ?? [];
  const sandboxCanRepair = Boolean(
    props.latestSandboxRun &&
    (sandboxFailedPatches.length > 0 ||
      sandboxFailedCommands.length > 0 ||
      props.latestSandboxRun.status === "failed" ||
      props.latestSandboxRun.status === "blocked")
  );
  const sandboxNextActions = props.latestSandboxRun
    ? [
      sandboxFailedPatches.length > 0
        ? `点击“让 AI 修复”，先处理 ${sandboxFailedPatches.length} 个补丁路径或 diff 格式问题。`
        : "补丁检查已通过，可以继续看命令验证结果。",
      sandboxFailedCommands.length > 0
        ? `点击“让 AI 修复”，系统会带上 ${sandboxFailedCommands.length} 条失败命令和输出生成下一轮方案。`
        : "命令验证没有失败项，下一步确认写入清单和发布检查。",
      props.latestSandboxRun.mode === "virtual-patch"
        ? "当前是预检沙箱，如需真实写回，请开启隔离执行器并配置允许路径。"
        : canApplyForgeSandbox
          ? "隔离执行已通过，可由 Admin 确认后写入真实仓库。"
          : "写入真实仓库前仍需 Admin 权限、分支策略和必过命令全部满足。"
    ]
    : [];
  const sandboxReviewText = props.latestSandboxRun
    ? [
      "# 沙箱验证审阅",
      "",
      `运行：${props.latestSandboxRun.id}`,
      `模式：${forgeSandboxModeLabel(props.latestSandboxRun.mode)}`,
      `总体：${forgeSandboxRunStatusLabel(props.latestSandboxRun.status)} - ${props.latestSandboxRun.summary}`,
      `文件：${forgeSandboxRunStatusLabel(props.latestSandboxRun.patchStatus)} / ${props.latestSandboxRun.patchResults.length} 个`,
      `命令：${forgeSandboxRunStatusLabel(props.latestSandboxRun.commandStatus)} / ${props.latestSandboxRun.commandResults.length} 条`,
      "",
      "## 下一步",
      ...sandboxNextActions.map((action) => `- ${action}`),
      "",
      "## 文件结果",
      ...props.latestSandboxRun.patchResults.map((result) =>
        `- ${result.path}：${forgeSandboxPatchResultLabel(result.status)}，${result.appliedLines} 行，${result.detail}`
      ),
      "",
      "## 命令结果",
      ...props.latestSandboxRun.commandResults.map((result) =>
        `- ${result.command}：${forgeSandboxCommandResultLabel(result.status)}${result.exitCode !== undefined ? `，exit ${result.exitCode}` : ""}，${result.detail}`
      )
    ].join("\n")
    : "";
  const applyApplied = props.latestApplyResult?.status === "applied";
  const releasePackage = props.latestApplyResult?.releasePackage;
  const releaseGitCommands = releasePackage?.gitCommands ?? [];
  const releaseChecklist = releasePackage?.releaseChecklist ?? [];
  const releaseRollbackPlan = releasePackage?.rollbackPlan ?? [];
  const releaseUserNextSteps = releasePackage?.userNextSteps ?? releasePackage?.nextSteps ?? [];
  const releaseGitCommandText = releaseGitCommands.map((item) => item.command).join("\n");
  const releaseDeliverySteps = releasePackage
    ? [
      {
        label: "1",
        title: "负责人复核变更",
        detail: `${releasePackage.changedFiles.length} 个文件已写入，先确认这些变更就是本次要上线的内容。`,
        owner: "项目负责人"
      },
      {
        label: "2",
        title: "开发者重新验证",
        detail: releasePackage.verificationCommands.length > 0
          ? `重新运行 ${releasePackage.verificationCommands.length} 条验证命令，全部通过后再提交。`
          : "至少人工复核 diff，并按项目现有方式完成构建或页面检查。",
        owner: "开发者"
      },
      {
        label: "3",
        title: "创建提交和 PR",
        detail: "使用发布包里的提交信息、PR 标题和描述，保留 Forge 审计编号。",
        owner: "开发者"
      },
      {
        label: "4",
        title: "确认回滚方式",
        detail: releasePackage.rollbackCommand
          ? "上线验证完成前保留回滚命令，出现问题可以快速撤销。"
          : "没有自动回滚命令，发布前先保存 patch bundle 或人工回退方式。",
        owner: "负责人"
      }
    ]
    : [];
  const releaseReadinessCards = releasePackage
    ? [
      {
        label: "变更文件",
        value: `${releasePackage.changedFiles.length} 个`,
        detail: releasePackage.changedFiles.slice(0, 3).map((change) => change.path).join("、") || "无文件变更"
      },
      {
        label: "验证命令",
        value: `${releasePackage.verificationCommands.length} 条`,
        detail: releasePackage.verificationCommands.length > 0 ? "发布前需要重新运行" : "需要人工复核"
      },
      {
        label: "发布风险",
        value: `${releasePackage.riskSummary.length} 项`,
        detail: releasePackage.riskSummary[0] ?? "未生成风险摘要"
      },
      {
        label: "回滚",
        value: releasePackage.rollbackCommand ? "已生成" : "需人工确认",
        detail: releasePackage.rollbackCommand ? "发布前保留命令" : "先保存 patch 或 diff"
      }
    ]
    : [];
  const releasePackageText = releasePackage
    ? [
      "# 发布前变更包",
      "",
      "## Commit",
      releasePackage.commitMessage,
      "",
      "## PR 标题",
      releasePackage.pullRequestTitle,
      "",
      "## PR 描述",
      releasePackage.pullRequestBody,
      "",
      "## 风险",
      ...releasePackage.riskSummary.map((risk) => `- ${risk}`),
      "",
      "## 验证命令",
      ...(releasePackage.verificationCommands.length > 0
        ? releasePackage.verificationCommands.map((command) => `- ${command}`)
        : ["- 人工复核 git diff"]),
      "",
      "## Git 命令",
      ...(releaseGitCommands.length > 0
        ? releaseGitCommands.map((item) => `- ${item.label}：${item.command}`)
        : ["- 请先人工复核 git diff 后再提交"]),
      "",
      "## 发布检查",
      ...(releaseChecklist.length > 0
        ? releaseChecklist.map((item) => `- [ ] ${item.label}：${item.detail}`)
        : ["- [ ] 已复核 diff、验证命令、PR 描述和回滚方案"]),
      "",
      "## 回滚",
      releasePackage.rollbackCommand ?? "未生成回滚命令，请先保留 patch bundle。",
      ...releaseRollbackPlan.map((step) => `- ${step}`),
      "",
      "## 普通用户下一步",
      ...releaseUserNextSteps.map((step) => `- ${step}`)
    ].join("\n")
    : "";
  const forgeUserSteps = [
    {
      index: "1",
      title: "选功能",
      detail: `${starter.title}，${starter.scene}`,
      status: props.latestRun ? "done" : "current"
    },
    {
      index: "2",
      title: "生成任务",
      detail: props.latestRun ? `${props.latestRun.patches.length} 个补丁，${props.latestRun.sandbox.commands.length} 条验证命令` : "生成代码计划和验收清单",
      status: props.latestRun ? "done" : "locked"
    },
    {
      index: "3",
      title: "隔离验证",
      detail: isolatedSandboxPassed ? "补丁和验证命令已通过" : sandboxNeedsAttention ? "沙箱结果需要处理" : "在临时工作区跑补丁和命令",
      status: isolatedSandboxPassed ? "done" : sandboxNeedsAttention ? "attention" : props.latestRun ? "current" : "locked"
    },
    {
      index: "4",
      title: "写入仓库",
      detail: applyApplied ? "真实仓库已写入" : canApplyForgeSandbox ? "确认后写入真实仓库" : "等待隔离验证通过",
      status: applyApplied ? "done" : canApplyForgeSandbox ? "current" : props.latestApplyResult?.status === "blocked" || props.latestApplyResult?.status === "failed" ? "attention" : "locked"
    },
    {
      index: "5",
      title: "准备发布",
      detail: releasePackage ? "发布包、PR 描述和回滚方案已生成" : "写入成功后自动生成",
      status: releasePackage ? "done" : applyApplied ? "current" : "locked"
    }
  ];
  const applyResultText = props.latestApplyResult
    ? [
      "# 真实仓库写入结果",
      "",
      `状态：${forgeApplyStatusLabel(props.latestApplyResult.status)}`,
      `操作者：${forgeApplyActorLabel(props.latestApplyResult.actor)}`,
      `摘要：${props.latestApplyResult.summary}`,
      `目标仓库：${props.latestApplyResult.repositoryRoot}`,
      props.latestApplyResult.patchBundlePath ? `Patch bundle：${props.latestApplyResult.patchBundlePath}` : undefined,
      props.latestApplyResult.rollbackCommand ? `回滚提示：${props.latestApplyResult.rollbackCommand}` : undefined,
      "",
      "## 安全检查",
      ...props.latestApplyResult.checks.map(
        (check) => `- ${check.label}：${forgeApplyCheckLabel(check.status)}，${check.detail}`
      )
    ].filter((line): line is string => line !== undefined).join("\n")
    : "";
  const forgeNextGuide = releasePackage
    ? {
      badge: "可以发布",
      title: "复制发布包，交给合并和发布流程",
      detail: "发布包包含 Git 命令、PR 描述、发布检查和回滚方案。",
      actionLabel: "复制发布包",
      onAction: () => void props.copyText(releasePackageText),
      actionDisabled: !releasePackageText
    }
    : props.latestApplyResult?.status === "applied"
      ? {
        badge: "已写入",
        title: "复制写入结果，确认审计记录",
        detail: "这条历史数据较早，先复制写回结果，后续新写回会自动生成发布包。",
        actionLabel: "复制结果",
        onAction: () => void props.copyText(applyResultText),
        actionDisabled: !applyResultText
      }
      : props.latestApplyResult?.status === "blocked" || props.latestApplyResult?.status === "failed"
        ? {
          badge: "需要处理",
          title: "先处理写入拦截原因",
          detail: "复制写回结果给开发或管理员，修复目标文件、策略或验证命令后再重试。",
          actionLabel: "复制结果",
          onAction: () => void props.copyText(applyResultText),
          actionDisabled: !applyResultText
        }
        : canApplyForgeSandbox
          ? {
            badge: "等待确认",
            title: "确认文件清单，然后写入真实仓库",
            detail: "系统会先检查目标文件、路径策略、必过命令和 git apply 预检。",
            actionLabel: "写入真实仓库",
            onAction: () => void props.handleApplyForgeSandboxRun(),
            actionDisabled: false
          }
          : isolatedSandboxPassed
            ? {
              badge: props.canRunForgeRunner ? "已验证" : "需要 Admin",
              title: props.canRunForgeRunner ? "隔离验证已通过，准备写入" : "隔离验证已通过，请管理员写入",
              detail: props.canRunForgeRunner ? "检查写入前确认清单，再执行真实仓库写入。" : "当前账号不能写入真实仓库，可以先复制清单交给管理员。",
              actionLabel: "复制清单",
              onAction: () => void props.copyText(changeReviewText),
              actionDisabled: !changeReviewText
            }
            : sandboxNeedsAttention
              ? {
                badge: "沙箱未通过",
                title: "先查看沙箱报告，修复后重新生成",
                detail: "沙箱失败通常来自补丁冲突、命令失败或策略拦截。",
                actionLabel: "复制报告",
                onAction: () => void props.copyText(displayForgeCopy(props.latestSandboxRun?.report ?? "")),
                actionDisabled: !props.latestSandboxRun?.report
              }
              : props.latestRun
                ? {
                  badge: "下一步",
                  title: props.canRunForgeRunner ? "运行隔离执行器" : "先做预检沙箱",
                  detail: props.canRunForgeRunner ? "隔离执行器会复制仓库、应用补丁并跑验证命令。" : "当前账号不能运行隔离执行器，可以先做预检并复制任务包。",
                  actionLabel: props.canRunForgeRunner ? "运行隔离执行器" : "预检沙箱",
                  onAction: () => void (props.canRunForgeRunner ? props.handleRunForgeSandboxRunner() : props.handleRunForgeSandbox()),
                  actionDisabled: false
                }
                : {
                  badge: "从这里开始",
                  title: "选好功能后生成开发任务",
                  detail: "任务包会包含文件计划、补丁草案、验证命令和验收清单。",
                  actionLabel: "生成开发任务",
                  onAction: () => void props.handleCreateForgeRun(),
                  actionDisabled: false
                };
  const applyHistoryText = props.applyHistory.length > 0
    ? [
      "# 写回审计记录",
      "",
      ...props.applyHistory.map((item, index) => [
        `${index + 1}. ${forgeApplyStatusLabel(item.status)} / ${item.createdAt}`,
        `操作者：${forgeApplyActorLabel(item.actor)}`,
        `摘要：${item.summary}`,
        item.rollbackCommand ? `回滚提示：${item.rollbackCommand}` : undefined,
        ...item.checks.map((check) => `- ${check.label}：${forgeApplyCheckLabel(check.status)}，${check.detail}`)
      ].filter((line): line is string => line !== undefined).join("\n"))
    ].join("\n\n")
    : "";
  const artifactCards = [
    { title: props.latestRun ? "开发任务包" : "完整任务包", label: "Task pack", body: activeTaskPack },
    ...(props.latestRun ? [{ title: "开发任务 JSON", label: "Runtime", body: agentRunJson }] : []),
    ...(props.latestRun ? [{ title: "Patch diff", label: "Diff", body: patchBundle }] : []),
    ...(props.latestRun ? [{ title: "沙箱验证", label: "Sandbox", body: sandboxPlan }] : []),
    ...(changeReviewText ? [{ title: "写入确认清单", label: "Review", body: changeReviewText }] : []),
    ...(applyResultText ? [{ title: "真实仓库写入结果", label: "Apply", body: applyResultText }] : []),
    ...(releasePackageText ? [{ title: "发布前变更包", label: "Release", body: releasePackageText }] : []),
    ...(applyHistoryText ? [{ title: "写回审计记录", label: "Audit", body: applyHistoryText }] : []),
    ...(props.latestSandboxRun ? [{ title: "沙箱报告", label: "Report", body: displayForgeCopy(props.latestSandboxRun.report) }] : []),
    { title: "服务端代理", label: "Server", body: serverSnippet },
    { title: "前端页面", label: "React", body: clientSnippet },
    { title: "验收清单", label: "QA", body: testPlan }
  ];
  const patchRiskCounts = (props.latestRun?.patches ?? []).reduce(
    (counts, patch) => ({
      ...counts,
      [patch.risk]: counts[patch.risk] + 1
    }),
    { low: 0, medium: 0, high: 0 } satisfies Record<ForgePatchRisk, number>
  );
  const repositoryContextFileCount = props.latestRun?.repositoryContext?.files.length ?? 0;
  const reviewBoardItems = props.latestRun
    ? [
      {
        label: "文件变更",
        value: `${props.latestRun.patches.length}`,
        detail: props.latestRun.patches.map((patch) => patch.path).slice(0, 3).join(" / ") || "暂无 diff"
      },
      {
        label: "风险",
        value: patchRiskCounts.high > 0 ? `${patchRiskCounts.high} 高` : patchRiskCounts.medium > 0 ? `${patchRiskCounts.medium} 中` : `${patchRiskCounts.low} 低`,
        detail: "写回前需要先跑沙箱和人工确认。"
      },
      {
        label: "验证",
        value: `${props.latestRun.sandbox.commands.length}`,
        detail: props.latestRun.sandbox.commands.map((command) => command.command).slice(0, 2).join(" / ")
      },
      {
        label: "上下文",
        value: repositoryContextFileCount > 0 ? `${repositoryContextFileCount} 文件` : "未读取",
        detail: props.latestRun.repositoryContext?.rootLabel ?? "生成任务时会读取安全仓库上下文。"
      }
    ]
    : [];
  const forgeSuggestedPrompts = [
    "帮我做一个小程序会员后台，能看会员、积分和最近订单。",
    "我要一个 AI 客服页面，用户输入问题后能调用 Basevora AI 中转。",
    "做一个客户资料上传页面，支持合同、图片和附件上传。",
    "做一个商用收款页，能生成付款链接并显示订单状态。"
  ];
  const forgeConversationMessages = [
    ...props.chatMessages.map((message) => ({
      role: message.role,
      title: message.role === "assistant" ? "Basevora AI 开发助手" : message.role === "system" ? "系统上下文" : "你的需求",
      body: message.content
    })),
    {
      role: "assistant",
      title: props.latestRun ? "已生成开发任务" : "我会先确认这些信息",
      body: props.latestRun
        ? `已生成 ${props.latestRun.patches.length} 个补丁建议和 ${props.latestRun.sandbox.commands.length} 条验证命令。下一步可以运行沙箱验证。`
        : `页面类型：${starter.title}。我会结合当前项目、${tableName} 数据表、登录、文件、AI 和收款配置，给出一条可交付的页面开发路径。`
    }
  ];
  const forgeConversationChecks = [
    ["项目", props.selectedProject ? props.selectedProject.name : "先创建项目", Boolean(props.selectedProject)],
    ["项目密钥", props.hasRuntimeKey ? "已具备服务端凭证" : "待验证", props.hasRuntimeKey],
    ["业务数据", props.defaultTable ? tableName : "可先用数据模板生成", Boolean(props.defaultTable)],
    [
      "上线验证",
      props.latestSandboxRun
        ? props.latestSandboxRun.status === "passed"
          ? "沙箱已通过"
          : props.latestSandboxRun.status === "failed"
            ? "沙箱未通过"
            : "沙箱需复核"
        : "生成后可跑沙箱",
      Boolean(props.latestSandboxRun)
    ],
    [
      "仓库上下文",
      props.latestRun?.repositoryContext
        ? `已读取 ${props.latestRun.repositoryContext.files.length} 个文件`
        : "生成后自动读取",
      Boolean(props.latestRun?.repositoryContext)
    ]
  ] satisfies Array<[string, string, boolean]>;
  const forgeCapabilityPlainCards = [
    {
      label: "现在能做",
      title: "生成页面方案和补丁预览",
      detail: "会按你的中文需求生成任务包、文件计划、代码草案、验证命令和上线下一步。"
    },
    {
      label: "正在建设",
      title: "从补丁到真实写入",
      detail: "真实改仓库前必须经过沙箱、权限、路径、命令和管理员确认，不会直接乱改项目。"
    },
    {
      label: "还不能承诺",
      title: "一句话自动上线",
      detail: "目前不能说已经达到完全自动写代码、测试、提交、发布的水平。"
    }
  ];
  const repositoryEntries = props.repositoryTree?.entries ?? [];
  const repositoryPath = props.repositoryTree?.path ?? "";
  const repositoryParentPath = repositoryPath.includes("/")
    ? repositoryPath.split("/").slice(0, -1).join("/")
    : "";
  const repositoryFileLoaded = props.repositoryFile?.path === directCodePath;
  const forgeUserObjective = props.featureBrief || props.chatDraft || starter.defaultBrief;
  const forgePreviewCards = [
    {
      label: "你要做什么",
      title: starter.title,
      detail: forgeUserObjective
    },
    {
      label: "页面预览",
      title: props.latestRun ? "已有代码方案" : "等待生成预览",
      detail: props.latestRun
        ? props.latestRun.patches.map((patch) => patch.path).slice(0, 3).join(" / ") || "已生成任务包"
        : "先把需求说清楚，系统会生成页面结构、接口、代码改动和验证步骤。"
    },
    {
      label: "验证结果",
      title: props.latestSandboxRun ? forgeSandboxRunStatusLabel(props.latestSandboxRun.status) : "还没验证",
      detail: props.latestSandboxRun
        ? props.latestSandboxRun.summary
        : "生成方案后可以一键检查，有问题会告诉你下一步怎么改。"
    }
  ];
  const forgeIssueCards = [
    {
      tone: props.selectedProject ? "ready" : "attention",
      title: props.selectedProject ? "项目已选择" : "缺少项目",
      detail: props.selectedProject ? props.selectedProject.name : "先创建或选择一个项目，代码、数据和密钥才有归属。"
    },
    {
      tone: props.hasRuntimeKey ? "ready" : "attention",
      title: props.hasRuntimeKey ? "服务端凭证可用" : "缺少项目密钥",
      detail: props.hasRuntimeKey ? "可以读取项目能力并生成接入方案。" : "创建或验证项目密钥后，才能安全访问数据、文件和 AI。"
    },
    {
      tone: props.latestSandboxRun?.status === "passed" ? "ready" : props.latestSandboxRun ? "attention" : "idle",
      title: props.latestSandboxRun ? "已有验证记录" : "还未检查问题",
      detail: props.latestSandboxRun
        ? props.latestSandboxRun.summary
        : "点击“检查有什么问题”，系统会按项目、代码、依赖和上线风险给你结论。"
    }
  ];

  return (
    <section className="forge-workbench">
      <section className="forge-coding-command panel" aria-label="对话式 AI 编程工作台">
        <div className="forge-coding-command-main">
          <div className="forge-coding-command-heading">
            <p>对话式 AI 编程</p>
            <h2>像聊天一样说需求，Basevora 给你预览、问题和下一步</h2>
            <span>
              不用先懂文件、diff、沙箱。先说你要做什么，系统会把结果拆成页面预览、代码改动、问题清单和验证动作。
            </span>
          </div>
          <label className="forge-command-input">
            <span>告诉 AI 你要开发什么</span>
            <textarea
              value={props.featureBrief}
              onChange={(event) => props.setFeatureBrief(event.target.value)}
              placeholder="例如：做一个客户管理页面，可以新增客户、查看跟进记录，并用 AI 生成下一步沟通建议。"
            />
          </label>
          <div className="forge-command-actions">
            <button type="button" disabled={props.disabled} onClick={() => void props.handleCreateForgeRun()}>
              <PlayCircle size={15} />
              生成页面预览
            </button>
            <button
              type="button"
              className="secondary"
              disabled={props.disabled}
              onClick={() => props.appendUserMessage("请用普通用户能看懂的话，指出当前方案有什么问题、缺什么配置、下一步应该点哪里。")}
            >
              <MessageSquarePlus size={15} />
              检查有什么问题
            </button>
            <button
              type="button"
              className="secondary"
              disabled={props.disabled || !props.latestRun}
              onClick={() => void (props.canRunForgeRunner ? props.handleRunForgeSandboxRunner() : props.handleRunForgeSandbox())}
            >
              <ListChecks size={15} />
              验证当前方案
            </button>
          </div>
          <div className="forge-command-examples" aria-label="常用开发需求">
            {forgeSuggestedPrompts.map((prompt) => (
              <button key={prompt} type="button" onClick={() => props.setFeatureBrief(prompt)}>
                {prompt}
              </button>
            ))}
          </div>
        </div>
        <aside className="forge-command-preview" aria-label="页面预览和问题清单">
          <div className="forge-command-preview-heading">
            <span>实时预览</span>
            <strong>{props.latestRun ? "已有可验证方案" : "先生成页面方案"}</strong>
          </div>
          <div className="forge-command-preview-grid">
            {forgePreviewCards.map((item) => (
              <article key={item.label} className="forge-command-card">
                <span>{item.label}</span>
                <strong>{item.title}</strong>
                <p>{item.detail}</p>
              </article>
            ))}
          </div>
          <div className="forge-command-issues">
            <span>当前问题</span>
            {forgeIssueCards.map((item) => (
              <article key={item.title} className={item.tone}>
                <strong>{item.title}</strong>
                <p>{item.detail}</p>
              </article>
            ))}
          </div>
        </aside>
      </section>

      <div className="forge-hero panel">
        <div>
          <p>AI 页面开发</p>
          <h2>说清楚需求，Basevora 帮你准备代码方案</h2>
          <span>
            这不是“直接替你无审查上线”的黑盒。当前能力会先生成页面方案、补丁预览和验证步骤，再通过沙箱、修复、写回和发布包逐步推进。
          </span>
        </div>
        <div className="forge-hero-actions">
          <button type="button" disabled={props.disabled} onClick={() => void props.handleCreateForgeRun()}>
            <PlayCircle size={15} />
            生成页面方案
          </button>
          <button type="button" className="secondary" disabled={props.disabled} onClick={() => void props.copyText(activeTaskPack)}>
            <Copy size={15} />
            复制给开发
          </button>
          <button type="button" className="secondary" disabled={props.disabled} onClick={() => props.setActivePanel("apiDocs")}>
            查看接入代码
          </button>
        </div>
      </div>

      <section className="forge-capability-plain panel" aria-label="AI 写页面能力说明">
        <div className="forge-capability-plain-heading">
          <div>
            <p>能力说明</p>
            <h2>现在是可审阅的 AI 编码流程，不是完全自动上线</h2>
          </div>
          <span>普通用户只要看左边的结论；开发者需要时再展开补丁、命令和发布包。</span>
        </div>
        <div className="forge-capability-plain-grid">
          {forgeCapabilityPlainCards.map((item) => (
            <article key={item.label}>
              <span>{item.label}</span>
              <strong>{item.title}</strong>
              <p>{item.detail}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="forge-copilot-shell panel">
        <div className="forge-chat-pane">
          <div className="panel-heading">
            <div>
              <p>对话式开发</p>
              <h2>告诉我你要上线的页面</h2>
            </div>
            <Bot size={20} />
          </div>
          <div className="forge-chat-thread" aria-label="AI 写页面对话">
            {forgeConversationMessages.map((message) => (
              <article key={`${message.role}-${message.title}`} className={`forge-chat-message ${message.role}`}>
                <span>{message.title}</span>
                <p>{message.body}</p>
              </article>
            ))}
          </div>
          <div className="forge-prompt-chips" aria-label="常用需求示例">
            {forgeSuggestedPrompts.map((prompt) => (
              <button
                key={prompt}
                type="button"
                disabled={props.disabled}
                onClick={() => props.appendUserMessage(prompt)}
              >
                {prompt}
              </button>
            ))}
          </div>
          <label className="forge-chat-compose">
            <span>输入你的需求</span>
            <textarea value={props.chatDraft} onChange={(event) => props.setChatDraft(event.target.value)} />
          </label>
          <div className="forge-chat-actions">
            <button type="button" className="secondary" disabled={props.disabled || !props.chatDraft.trim()} onClick={() => props.appendUserMessage(props.chatDraft)}>
              <MessageSquarePlus size={15} />
              继续对话
            </button>
            <button type="button" disabled={props.disabled} onClick={() => void props.handleCreateForgeRun()}>
              <PlayCircle size={15} />
              让 AI 生成方案
            </button>
            <button type="button" className="secondary" disabled={props.disabled} onClick={() => void props.copyText(activeTaskPack)}>
              <Copy size={15} />
              复制当前方案
            </button>
          </div>
        </div>
        <aside className="forge-copilot-side" aria-label="AI 开发上下文">
          <div>
            <span>能力目标</span>
            <strong>对话生成、代码方案、沙箱验证、写回审计</strong>
            <p>先让用户像聊天一样表达需求，再把复杂工程动作收进后续步骤。</p>
          </div>
          <div className="forge-copilot-checks">
            {forgeConversationChecks.map(([label, value, ready]) => (
              <article key={label} className={ready ? "ready" : ""}>
                <span>{label}</span>
                <strong>{value}</strong>
              </article>
            ))}
          </div>
        </aside>
      </section>

      <section className="forge-repository-browser panel" aria-label="项目文件">
        <div className="forge-repository-heading">
          <div>
            <p>项目文件</p>
            <h2>先读真实代码，再让 AI 改</h2>
            <span>文件读取只开放允许路径，`.env`、密钥、构建产物和依赖目录会被拦截。点开文件后会自动载入下面的代码编辑区。</span>
          </div>
          <div className="forge-repository-actions">
            {repositoryPath ? (
              <button type="button" className="secondary" disabled={props.disabled} onClick={() => void props.handleLoadRepositoryTree(repositoryParentPath)}>
                返回上级
              </button>
            ) : null}
            <button type="button" className="secondary" disabled={props.disabled} onClick={() => void props.handleLoadRepositoryTree(repositoryPath)}>
              <RefreshCcw size={15} />
              刷新文件
            </button>
          </div>
        </div>
        <div className="forge-repository-meta">
          <span>{props.repositoryTree ? `当前目录：${repositoryPath || "允许路径根目录"}` : "尚未读取文件树"}</span>
          <strong>{props.repositoryBrowserStatus}</strong>
        </div>
        <div className="forge-repository-grid">
          {repositoryEntries.length > 0 ? repositoryEntries.map((entry) => (
            <button
              key={entry.path}
              type="button"
              className={entry.type === "directory" ? "directory" : props.repositoryFile?.path === entry.path ? "file active" : "file"}
              disabled={props.disabled}
              onClick={() => void (entry.type === "directory" ? props.handleLoadRepositoryTree(entry.path) : props.handleOpenRepositoryFile(entry.path))}
            >
              {entry.type === "directory" ? <FolderPlus size={15} /> : <FileCode2 size={15} />}
              <span>{entry.name}</span>
              <small>{entry.type === "directory" ? "目录" : entry.size ? `${Math.ceil(entry.size / 1024)} KB` : "文件"}</small>
            </button>
          )) : (
            <article className="forge-repository-empty">
              <strong>还没有读取到文件</strong>
              <p>点击“刷新文件”读取允许路径下的项目文件。登录账号后才能使用。</p>
            </article>
          )}
        </div>
        {props.repositoryTree?.skipped.length ? (
          <p className="forge-repository-skipped">已安全跳过 {props.repositoryTree.skipped.length} 个不可读路径。</p>
        ) : null}
      </section>

      <section className={repositoryFileLoaded ? "forge-direct-code panel loaded" : "forge-direct-code panel"} aria-label="直接写代码">
        <div className="forge-direct-code-heading">
          <div>
            <p>直接写代码</p>
            <h2>在 Basevora 里写代码，再交给 AI 审阅和验证</h2>
            <span>这里可以先写页面或组件代码。保存的是浏览器草稿，真正写入仓库前仍会经过补丁预览、沙箱验证和管理员确认。</span>
          </div>
          <div className="forge-direct-code-stats">
            <span>{directCodeLines} 行</span>
            <strong>{directCodePath || "未填写文件路径"}</strong>
          </div>
        </div>
        <div className="forge-direct-code-grid">
          <label className="forge-direct-code-path">
            <span>目标文件</span>
            <input
              value={directCodePath}
              onChange={(event) => setDirectCodePath(event.target.value)}
              placeholder="apps/dashboard/src/pages/MemberPortal.tsx"
            />
          </label>
          <label className="forge-direct-code-editor">
            <span>代码草稿</span>
            <textarea
              value={directCodeDraft}
              onChange={(event) => setDirectCodeDraft(event.target.value)}
              spellCheck={false}
              placeholder="在这里直接写 React、TypeScript、CSS 或服务端代码..."
            />
          </label>
          <aside className="forge-direct-code-side">
            <article>
              <span>当前边界</span>
              <strong>能写代码，但不跳过审阅</strong>
              <p>平台会把你的代码草稿带入 AI 写页面流程，先生成补丁和验证计划，再决定是否沙箱运行。</p>
            </article>
            <article>
              <span>适合现在做</span>
              <strong>页面组件、接口草稿、样式调整</strong>
              <p>普通用户可以写中文需求，懂代码的人可以直接写草稿，两条路径会汇合到同一个审阅流程。</p>
            </article>
          </aside>
        </div>
        {directCodeDiff ? (
          <section className="forge-inline-diff" aria-label="在线 diff">
            <div className="forge-inline-diff-heading">
              <div>
                <span>在线 diff</span>
                <strong>{directCodeHasChanges ? "当前代码已有改动" : "当前文件没有改动"}</strong>
                <p>对比真实文件和编辑区草稿，写回前先看清楚变化。</p>
              </div>
              <div className="forge-inline-diff-counts">
                <span className="add">+{directCodeDiff.added}</span>
                <span className="remove">-{directCodeDiff.removed}</span>
              </div>
            </div>
            <div className="forge-inline-diff-list">
              {directCodeDiff.lines.map((line, index) => (
                <div
                  key={`${line.kind}-${index}-${line.oldLine ?? ""}-${line.newLine ?? ""}`}
                  className={line.kind}
                >
                  <span>{line.oldLine ?? ""}</span>
                  <span>{line.newLine ?? ""}</span>
                  <code>{line.kind === "add" ? "+" : line.kind === "remove" ? "-" : " "}{line.text || " "}</code>
                </div>
              ))}
            </div>
            {directCodeDiff.truncated ? (
              <p className="forge-inline-diff-note">diff 较长，只显示前 260 行。</p>
            ) : null}
          </section>
        ) : (
          <section className="forge-inline-diff empty" aria-label="在线 diff">
            <strong>先从项目文件里打开一个真实文件</strong>
            <p>打开文件后，编辑区会显示它的原始内容，修改后这里会显示在线 diff。</p>
          </section>
        )}
        {directCodePatch ? (
          <section className="forge-draft-patch" aria-label="补丁草案">
            <div className="forge-draft-patch-heading">
              <div>
                <span>补丁草案</span>
                <strong>已生成可审阅 unified diff</strong>
                <p>这份补丁只来自当前编辑区草稿，不会自动写回仓库。下一步可交给 AI 审阅或沙箱验证。</p>
              </div>
              <div className="forge-draft-patch-actions">
                <button type="button" className="secondary" disabled={props.disabled} onClick={() => void props.copyText(directCodePatch)}>
                  <Copy size={15} />
                  复制补丁
                </button>
                <button
                  type="button"
                  disabled={props.disabled}
                  onClick={() => void props.handleCreateForgeRunFromDirectPatch(
                    {
                      path: directCodePath,
                      unifiedDiff: directCodePatch,
                      summary: "Direct editor draft patch",
                      risk: "medium"
                    },
                    `审阅并验证 ${directCodePath} 的代码草稿`
                  )}
                >
                  <PlayCircle size={15} />
                  生成并验证
                </button>
              </div>
            </div>
            <pre>{directCodePatch}</pre>
          </section>
        ) : null}
        <div className="forge-direct-code-actions">
          <button type="button" className="secondary" disabled={props.disabled} onClick={saveDirectCodeDraft}>
            <FileCode2 size={15} />
            保存草稿
          </button>
          <button type="button" className="secondary" disabled={props.disabled || !directCodeDraft.trim()} onClick={() => void props.copyText(directCodeDraft)}>
            <Copy size={15} />
            复制代码
          </button>
          <button
            type="button"
            disabled={props.disabled || !directCodeDraft.trim()}
            onClick={() => {
              saveDirectCodeDraft();
              props.setChatDraft(directCodeReviewPrompt);
              props.appendUserMessage(directCodeReviewPrompt);
            }}
          >
            <Bot size={15} />
            让 AI 审阅这段代码
          </button>
        </div>
      </section>

      {props.latestRun ? (
        <section className="forge-review-board panel" aria-label="代码变更预览">
          <div className="forge-review-heading">
            <div>
              <p>代码变更预览</p>
              <h2>先看清楚 AI 准备改什么</h2>
              <span>按文件、风险、验证命令和仓库上下文复核后，再运行沙箱。真实写回仍需要隔离验证和策略检查。</span>
            </div>
            <div className="forge-review-actions">
              <button type="button" disabled={props.disabled} onClick={() => void props.handleRunForgeSandbox()}>
                <PlayCircle size={15} />
                运行沙箱
              </button>
              <button type="button" className="secondary" disabled={props.disabled} onClick={() => void props.copyText(patchBundle || activeTaskPack)}>
                <Copy size={15} />
                复制 diff
              </button>
            </div>
          </div>
          <div className="forge-review-metrics">
            {reviewBoardItems.map((item) => (
              <article key={item.label}>
                <span>{item.label}</span>
                <strong>{item.value}</strong>
                <p>{item.detail}</p>
              </article>
            ))}
          </div>
          <div className="forge-review-files">
            {props.latestRun.patches.slice(0, 4).map((patch) => (
              <article key={patch.path} className={patch.risk}>
                <div>
                  <span>{patch.risk === "high" ? "高风险" : patch.risk === "medium" ? "中风险" : "低风险"}</span>
                  <strong>{patch.path}</strong>
                </div>
                <p>{patch.summary}</p>
                <button type="button" disabled={props.disabled} onClick={() => void props.copyText(patch.unifiedDiff)}>
                  复制此文件 diff
                </button>
              </article>
            ))}
          </div>
        </section>
      ) : null}

      <section className="panel forge-user-path">
        <div className="forge-user-current">
          <div>
            <span>{forgeNextGuide.badge}</span>
            <strong>{forgeNextGuide.title}</strong>
            <p>{forgeNextGuide.detail}</p>
          </div>
          <button
            type="button"
            disabled={props.disabled || forgeNextGuide.actionDisabled}
            onClick={forgeNextGuide.onAction}
          >
            <ArrowRight size={15} />
            {forgeNextGuide.actionLabel}
          </button>
        </div>
        <div className="forge-user-steps">
          {forgeUserSteps.map((step) => (
            <article key={step.index} className={step.status}>
              <span>{step.index}</span>
              <div>
                <strong>{step.title}</strong>
                <p>{step.detail}</p>
              </div>
            </article>
          ))}
        </div>
      </section>

      <div className="forge-grid">
        <section className="panel forge-builder">
          <div className="panel-heading">
            <div>
              <p>先选功能</p>
              <h2>你想让 AI 写哪种页面？</h2>
            </div>
            <TerminalSquare size={20} />
          </div>
          <div className="forge-template-list">
            {forgeStarters.map((item) => (
              <button
                key={item.id}
                type="button"
                className={item.id === starter.id ? "forge-template-button active" : "forge-template-button"}
                disabled={props.disabled}
                onClick={() => {
                  props.setSelectedStarterId(item.id);
                  props.setFeatureBrief(item.defaultBrief);
                  props.setChatDraft(item.defaultBrief);
                  props.appendUserMessage(`我想从「${item.title}」开始：${item.defaultBrief}`);
                }}
              >
                <strong>{item.title}</strong>
                <span>{item.scene}</span>
                <em>{item.outcome}</em>
                <small>{item.capabilityLabels.join(" / ")}</small>
              </button>
            ))}
          </div>
          <label className="forge-brief-form">
            <span>用自己的话补充需求</span>
            <textarea
              value={props.featureBrief}
              onChange={(event) => {
                props.setFeatureBrief(event.target.value);
                props.setChatDraft(event.target.value);
              }}
            />
          </label>
          <label className="forge-brief-form">
            <span>已有报错或测试输出（可选）</span>
            <textarea
              value={props.failureLog}
              placeholder="如果你已经有代码报错，可以粘贴在这里；没有就留空。"
              onChange={(event) => props.setFailureLog(event.target.value)}
            />
          </label>
        </section>

        <section className="panel forge-output">
          <div className="panel-heading">
            <div>
              <p>交付材料</p>
              <h2>生成后复制给开发或 AI</h2>
            </div>
            <FileCode2 size={20} />
          </div>
          <div className="forge-output-actions">
            {artifactCards.map((artifact) => (
              <button key={artifact.title} type="button" disabled={props.disabled} onClick={() => void props.copyText(artifact.body)}>
                {artifact.title}
              </button>
            ))}
          </div>
          <pre>{activeTaskPack}</pre>
        </section>
      </div>

      {props.latestRun ? (
        <section className="panel forge-runtime-panel">
          <div className="panel-heading">
            <div>
              <p>Forge runtime</p>
              <h2>平台已生成 Forge 执行链路</h2>
            </div>
            <div className="forge-runtime-actions">
              <button type="button" disabled={props.disabled} onClick={() => void props.handleRunForgeSandbox()}>
                <PlayCircle size={15} />
                预检沙箱
              </button>
              <button
                type="button"
                className="secondary"
                disabled={props.disabled || !props.canRunForgeRunner}
                title={props.canRunForgeRunner ? "在隔离工作区运行 patch 和命令" : "需要 Admin 权限"}
                onClick={() => void props.handleRunForgeSandboxRunner()}
              >
                <Shield size={15} />
                隔离执行器
              </button>
            </div>
          </div>
          <div className="forge-runtime-summary">
            <article>
              <span>运行 ID</span>
              <strong>{props.latestRun.id}</strong>
            </article>
            <article>
              <span>优先数据表</span>
              <strong>{props.latestRun.tableName}</strong>
            </article>
            <article>
              <span>能力范围</span>
              <strong>{starter.capabilityLabels.join(" / ")}</strong>
            </article>
          </div>
          <div className="forge-writeback-policy">
            <div className="template-sdk-heading">
              <div>
                <strong>写回策略</strong>
                <span>真实仓库写入会同时检查路径、必过命令和分支策略。</span>
              </div>
              <button
                type="button"
                disabled={props.disabled}
                onClick={() => props.setActivePanel("settings")}
              >
                <Settings size={14} />
                查看配置
              </button>
            </div>
            <div className="forge-policy-grid">
              {writebackPolicyItems.map((item) => (
                <article key={item.label} className={item.ready ? "ready" : "manual"}>
                  <span>{item.label}</span>
                  <strong>{item.value}</strong>
                </article>
              ))}
            </div>
          </div>
          {capabilityBenchmark ? (
            <div className="forge-capability-benchmark">
              <div className="template-sdk-heading">
                <div>
                  <strong>AI 编码对标</strong>
                  <span>{capabilityBenchmark.summary}</span>
                </div>
                <div className="forge-benchmark-score">
                  <span>{forgeBenchmarkLevelLabel(capabilityBenchmark.level)}</span>
                  <strong>{capabilityBenchmark.score}</strong>
                </div>
              </div>
              <div className="forge-benchmark-next">
                <span>下一里程碑</span>
                <strong>{capabilityBenchmark.nextMilestone}</strong>
              </div>
              <div className="forge-benchmark-grid">
                {benchmarkItems.map((item) => (
                  <article key={item.id} className={item.status}>
                    <div>
                      <span>{forgeCapabilityStatusLabel(item.status)}</span>
                      <strong>{item.label}</strong>
                    </div>
                    <p>{item.current}</p>
                    <small>{item.nextAction}</small>
                  </article>
                ))}
              </div>
            </div>
          ) : null}
          <div className="forge-runtime-grid">
            {props.latestRun.phases.map((phase) => (
              <article key={phase.id} className={`forge-runtime-step ${phase.status}`}>
                <div>
                  <span>{phase.status === "ready" ? "Ready" : phase.status === "manual" ? "Manual" : "Blocked"}</span>
                  <strong>{phase.title}</strong>
                </div>
                <p>{phase.detail}</p>
                <small>{phase.expectedOutput}</small>
              </article>
            ))}
          </div>
          <div className="forge-file-plan-grid">
            {props.latestRun.files.map((file) => (
              <article key={file.path}>
                <span>{file.changeType === "create" ? "新增" : "修改"}</span>
                <strong>{file.path}</strong>
                <p>{file.purpose}</p>
                <small>{file.patchDraft}</small>
              </article>
            ))}
          </div>
          <div className="forge-patch-grid">
            {props.latestRun.patches.map((patch) => (
              <article key={patch.path}>
                <div className="forge-patch-heading">
                  <div>
                    <span>{patch.risk === "high" ? "High risk" : patch.risk === "medium" ? "Medium risk" : "Low risk"}</span>
                    <strong>{patch.path}</strong>
                  </div>
                  <button type="button" disabled={props.disabled} onClick={() => void props.copyText(patch.unifiedDiff)}>
                    <Copy size={14} />
                    复制 diff
                  </button>
                </div>
                <p>{patch.summary}</p>
                <pre>{patch.unifiedDiff}</pre>
              </article>
            ))}
          </div>
          <div className="forge-sandbox-box">
            <div>
              <span>Sandbox</span>
              <strong>{props.latestRun.sandbox.workspaceStrategy}</strong>
            </div>
            <ul>
              {props.latestRun.sandbox.safetyChecks.map((check) => (
                <li key={check}>{check}</li>
              ))}
            </ul>
          </div>
          <div className="forge-verification-list">
            {props.latestRun.sandbox.commands.map((step) => (
              <button key={step.command} type="button" disabled={props.disabled} onClick={() => void props.copyText(step.command)}>
                <code>{step.command}</code>
                <span>{step.purpose}</span>
                <small>{step.timeoutSeconds}s</small>
              </button>
            ))}
          </div>
          {props.latestSandboxRun ? (
            <div className="forge-sandbox-run">
              <div className="forge-sandbox-review">
                <div className="forge-sandbox-review-header">
                  <div>
                    <span>沙箱验证审阅</span>
                    <strong>检查结果和下一步修复</strong>
                    <p>{props.latestSandboxRun.summary}</p>
                  </div>
                  <div className="forge-sandbox-review-actions">
                    <button
                      type="button"
                      disabled={props.disabled || !sandboxCanRepair}
                      title={sandboxCanRepair ? "把失败项带回对话，并生成下一轮修复任务" : "当前没有失败项"}
                      onClick={() => void props.handleRepairForgeSandboxRun()}
                    >
                      <MessageSquarePlus size={14} />
                      让 AI 修复
                    </button>
                    <button type="button" disabled={props.disabled} onClick={() => void props.copyText(sandboxReviewText)}>
                      <Copy size={14} />
                      复制审阅
                    </button>
                    <button type="button" disabled={props.disabled || !props.latestRun} onClick={() => void props.handleRunForgeSandbox()}>
                      <PlayCircle size={14} />
                      重新验证
                    </button>
                  </div>
                </div>
                <div className="forge-sandbox-run-summary">
                  <article className={props.latestSandboxRun.status}>
                    <span>总体</span>
                    <strong>{forgeSandboxRunStatusLabel(props.latestSandboxRun.status)}</strong>
                    <small>{forgeSandboxModeLabel(props.latestSandboxRun.mode)}</small>
                  </article>
                  <article className={props.latestSandboxRun.patchStatus}>
                    <span>文件补丁</span>
                    <strong>{forgeSandboxRunStatusLabel(props.latestSandboxRun.patchStatus)}</strong>
                    <small>{props.latestSandboxRun.patchResults.length} 个文件，{sandboxFailedPatches.length} 个需处理</small>
                  </article>
                  <article className={props.latestSandboxRun.commandStatus}>
                    <span>验证命令</span>
                    <strong>{forgeSandboxRunStatusLabel(props.latestSandboxRun.commandStatus)}</strong>
                    <small>{props.latestSandboxRun.commandResults.length} 条命令，{sandboxFailedCommands.length} 条需处理</small>
                  </article>
                </div>
                <div className="forge-sandbox-next-actions">
                  {sandboxNextActions.map((action, index) => (
                    <article key={action}>
                      <span>{index + 1}</span>
                      <strong>{action}</strong>
                    </article>
                  ))}
                </div>
              </div>
              <div className="forge-sandbox-result-sections">
                <section className="forge-sandbox-result-section" aria-label="文件结果">
                  <div className="forge-sandbox-result-section-header">
                    <strong>文件结果</strong>
                    <span>{props.latestSandboxRun.patchResults.length} 个文件补丁</span>
                  </div>
                  <div className="forge-sandbox-file-review">
                    {props.latestSandboxRun.patchResults.map((result) => (
                      <article key={result.path} className={result.status}>
                        <div>
                          <span>{forgeSandboxPatchResultLabel(result.status)}</span>
                          <strong>{result.path}</strong>
                        </div>
                        <p>{result.detail}</p>
                        <small>{result.appliedLines} 行变更{result.logPath ? ` / 日志：${result.logPath}` : ""}</small>
                      </article>
                    ))}
                  </div>
                </section>
                <section className="forge-sandbox-result-section" aria-label="命令结果">
                  <div className="forge-sandbox-result-section-header">
                    <strong>命令结果</strong>
                    <span>{props.latestSandboxRun.commandResults.length} 条验证命令</span>
                  </div>
                  <div className="forge-sandbox-command-review">
                    {props.latestSandboxRun.commandResults.map((result) => (
                      <article key={result.command} className={result.status}>
                        <div className="forge-sandbox-command-heading">
                          <div>
                            <span>{forgeSandboxCommandResultLabel(result.status)}{result.exitCode !== undefined ? ` / exit ${result.exitCode}` : ""}</span>
                            <strong>{result.command}</strong>
                          </div>
                          <button type="button" disabled={props.disabled} onClick={() => void props.copyText(result.command)}>
                            <Copy size={14} />
                            复制命令
                          </button>
                        </div>
                        <p>{result.detail}</p>
                        {result.logPath ? <small>日志：{result.logPath}</small> : null}
                        {result.outputPreview ? <pre className="forge-command-preview">{result.outputPreview}</pre> : null}
                      </article>
                    ))}
                  </div>
                </section>
              </div>
              {sandboxChangeSet.length > 0 ? (
                <div className="forge-change-review">
                  <div className="template-sdk-heading">
                    <div>
                      <strong>写入前确认清单</strong>
                      <span>隔离执行通过后，再确认哪些文件允许写回真实仓库。</span>
                    </div>
                    <div className="forge-change-actions">
                      <button type="button" disabled={props.disabled} onClick={() => void props.copyText(changeReviewText)}>
                        <Copy size={14} />
                        复制清单
                      </button>
                      <button
                        type="button"
                        className="danger"
                        disabled={props.disabled || !canApplyForgeSandbox}
                        title={
                          canApplyForgeSandbox
                            ? "执行目标文件冲突检查和 git apply --check 后写入真实仓库"
                            : props.latestApplyResult?.status === "applied"
                              ? "这次沙箱结果已经写入"
                              : "需要 Admin 权限，并先让隔离执行器完整通过"
                        }
                        onClick={() => void props.handleApplyForgeSandboxRun()}
                      >
                        <Shield size={14} />
                        写入真实仓库
                      </button>
                    </div>
                  </div>
                  <div className="forge-change-review-grid">
                    {sandboxChangeSet.map((change) => (
                      <article key={change.path} className={change.status}>
                        <div>
                          <span>{forgeChangeTypeLabel(change.changeType)} / {forgeChangeStatusLabel(change.status)}</span>
                          <strong>{change.path}</strong>
                        </div>
                        <p>{change.summary}</p>
                        <div className="forge-change-meta">
                          <span>{forgeRiskLabel(change.risk)}</span>
                          <span>{change.appliedLines} 行</span>
                          {change.logPath ? <span>日志已生成</span> : null}
                        </div>
                        <small>{change.detail}</small>
                        {change.diffPreview ? <pre>{change.diffPreview}</pre> : null}
                      </article>
                    ))}
                  </div>
                  {props.latestApplyResult ? (
                    <div className={`forge-apply-result ${props.latestApplyResult.status}`}>
                      <div className="template-sdk-heading">
                        <div>
                          <strong>{forgeApplyStatusLabel(props.latestApplyResult.status)}</strong>
                          <span>{props.latestApplyResult.summary}</span>
                        </div>
                        <button type="button" disabled={props.disabled} onClick={() => void props.copyText(applyResultText)}>
                          <Copy size={14} />
                          复制结果
                        </button>
                      </div>
                      <div className="forge-apply-check-grid">
                        {props.latestApplyResult.checks.map((check) => (
                          <article key={check.id} className={check.status}>
                            <span>{forgeApplyCheckLabel(check.status)}</span>
                            <strong>{check.label}</strong>
                            <p>{check.detail}</p>
                          </article>
                        ))}
                      </div>
                      {props.latestApplyResult.rollbackCommand ? (
                        <div className="forge-rollback-note">
                          <span>回滚提示</span>
                          <code>{props.latestApplyResult.rollbackCommand}</code>
                        </div>
                      ) : null}
                      {releasePackage ? (
                        <div className="forge-release-package">
                          <div className="template-sdk-heading">
                            <div>
                              <strong>{releasePackage.title}</strong>
                              <span>写回成功后，先按普通用户能看懂的交付步骤确认，再交给开发者执行命令。</span>
                            </div>
                            <div className="forge-release-actions">
                              <button type="button" disabled={props.disabled} onClick={() => void props.copyText(releasePackageText)}>
                                <Copy size={14} />
                                复制发布包
                              </button>
                              {releaseGitCommandText ? (
                                <button type="button" disabled={props.disabled} onClick={() => void props.copyText(releaseGitCommandText)}>
                                  <TerminalSquare size={14} />
                                  复制 Git 命令
                                </button>
                              ) : null}
                            </div>
                          </div>
                          <div className="forge-release-delivery">
                            <div className="forge-release-delivery-heading">
                              <div>
                                <span>发布交付步骤</span>
                                <strong>从写入代码到准备上线</strong>
                              </div>
                              <small>生成时间：{new Date(releasePackage.generatedAt).toLocaleString("zh-CN")}</small>
                            </div>
                            <div className="forge-release-readiness">
                              {releaseReadinessCards.map((item) => (
                                <article key={item.label}>
                                  <span>{item.label}</span>
                                  <strong>{item.value}</strong>
                                  <small>{item.detail}</small>
                                </article>
                              ))}
                            </div>
                            <div className="forge-release-step-list">
                              {releaseDeliverySteps.map((step) => (
                                <article key={step.label}>
                                  <span>{step.label}</span>
                                  <div>
                                    <strong>{step.title}</strong>
                                    <p>{step.detail}</p>
                                  </div>
                                  <small>{step.owner}</small>
                                </article>
                              ))}
                            </div>
                          </div>
                          <div className="forge-release-fields">
                            <div>
                              <span>提交信息</span>
                              <code>{releasePackage.commitMessage}</code>
                            </div>
                            <div>
                              <span>PR 标题</span>
                              <strong>{releasePackage.pullRequestTitle}</strong>
                            </div>
                          </div>
                          {releaseGitCommands.length > 0 ? (
                            <div className="forge-release-command-list">
                              <div>
                                <strong>Git 命令</strong>
                                <span>从上到下执行，先检查和验证，再暂存提交。</span>
                              </div>
                              {releaseGitCommands.map((item) => (
                                <article key={`${item.label}-${item.command}`}>
                                  <span>{item.label}</span>
                                  <code>{item.command}</code>
                                  <small>{item.purpose}</small>
                                </article>
                              ))}
                            </div>
                          ) : null}
                          <div className="forge-release-columns">
                            <div>
                              <strong>风险</strong>
                              <ul>
                                {releasePackage.riskSummary.map((risk) => (
                                  <li key={risk}>{risk}</li>
                                ))}
                              </ul>
                            </div>
                            <div>
                              <strong>验证</strong>
                              <ul>
                                {releasePackage.verificationCommands.length > 0 ? (
                                  releasePackage.verificationCommands.map((command) => (
                                    <li key={command}><code>{command}</code></li>
                                  ))
                                ) : (
                                  <li>人工复核 git diff</li>
                                )}
                              </ul>
                            </div>
                          </div>
                          {(releaseChecklist.length > 0 || releaseUserNextSteps.length > 0) ? (
                            <div className="forge-release-checklist-grid">
                              {releaseChecklist.length > 0 ? (
                                <div>
                                  <strong>发布检查</strong>
                                  <ul>
                                    {releaseChecklist.map((item) => (
                                      <li key={item.label}>
                                        <span>{item.label}</span>
                                        {item.detail}
                                      </li>
                                    ))}
                                  </ul>
                                </div>
                              ) : null}
                              {releaseUserNextSteps.length > 0 ? (
                                <div>
                                  <strong>普通用户下一步</strong>
                                  <ol>
                                    {releaseUserNextSteps.map((step) => (
                                      <li key={step}>{step}</li>
                                    ))}
                                  </ol>
                                </div>
                              ) : null}
                            </div>
                          ) : null}
                          {releaseRollbackPlan.length > 0 ? (
                            <div className="forge-release-rollback">
                              <strong>回滚方案</strong>
                              <ol>
                                {releaseRollbackPlan.map((step) => (
                                  <li key={step}>{step}</li>
                                ))}
                              </ol>
                            </div>
                          ) : null}
                          <div className="forge-release-pr">
                            <span>PR 描述</span>
                            <pre>{releasePackage.pullRequestBody}</pre>
                          </div>
                        </div>
                      ) : null}
                    </div>
                  ) : null}
                  <div className="forge-apply-history">
                    <div className="template-sdk-heading">
                      <div>
                        <strong>写回审计记录</strong>
                        <span>
                          {props.canRunForgeRunner
                            ? "保留每次写入尝试、操作者、状态、检查项和回滚命令。"
                            : "需要 Admin 权限查看真实仓库写回审计。"}
                        </span>
                      </div>
                      <button
                        type="button"
                        disabled={props.disabled || !props.canRunForgeRunner}
                        onClick={() => void props.handleRefreshForgeApplyHistory()}
                      >
                        <RefreshCcw size={14} />
                        刷新审计
                      </button>
                    </div>
                    {props.applyHistory.length > 0 ? (
                      <div className="forge-apply-history-list">
                        {props.applyHistory.map((item) => (
                          <article key={item.id} className={item.status}>
                            <div>
                              <span>{forgeApplyStatusLabel(item.status)}</span>
                              <strong>{forgeApplyActorLabel(item.actor)}</strong>
                              <small>{item.createdAt}</small>
                            </div>
                            <p>{item.summary}</p>
                            <div className="forge-apply-history-checks">
                              {item.checks.slice(0, 4).map((check) => (
                                <span key={check.id} className={check.status}>
                                  {check.label}：{forgeApplyCheckLabel(check.status)}
                                </span>
                              ))}
                            </div>
                            {item.rollbackCommand ? <code>{item.rollbackCommand}</code> : null}
                          </article>
                        ))}
                      </div>
                    ) : (
                      <p className="forge-apply-history-empty">
                        {props.canRunForgeRunner ? "还没有写回尝试。执行写入或刷新后会显示审计记录。" : "当前账号不能查看审计。"}
                      </p>
                    )}
                  </div>
                </div>
              ) : null}
              <div className="forge-sandbox-report">
                <div className="template-sdk-heading">
                  <strong>沙箱报告</strong>
                  <button type="button" disabled={props.disabled} onClick={() => void props.copyText(displayForgeCopy(props.latestSandboxRun!.report))}>
                    <Copy size={14} />
                    复制报告
                  </button>
                </div>
                <pre>{displayForgeCopy(props.latestSandboxRun.report)}</pre>
              </div>
            </div>
          ) : null}
        </section>
      ) : null}

      {props.runHistory.length > 0 ? (
        <section className="panel forge-history-panel">
          <div className="panel-heading">
            <div>
              <p>Forge history</p>
              <h2>最近开发任务记录</h2>
            </div>
            <button type="button" className="text-button" disabled={props.disabled} onClick={props.handleClearForgeRunHistory}>
              清空本地记录
            </button>
          </div>
          <div className="forge-history-list">
            {props.runHistory.map((entry) => {
              const repairPhase = entry.run.phases.find((phase) => phase.id === "repair");
              const savedAt = new Date(entry.savedAt || entry.run.createdAt).toLocaleString("zh-CN", {
                month: "2-digit",
                day: "2-digit",
                hour: "2-digit",
                minute: "2-digit"
              });
              return (
                <article key={entry.run.id} className={props.latestRun?.id === entry.run.id ? "active" : ""}>
                  <div>
                    <span>{savedAt} / {entry.starterTitle}</span>
                    <strong>{displayForgeCopy(entry.run.objective)}</strong>
                    <small>
                      {entry.run.tableName} / {entry.run.patches.length} 个 diff / 修复阶段 {repairPhase?.status ?? "manual"}
                    </small>
                  </div>
                  <div className="forge-history-actions">
                    <button type="button" disabled={props.disabled} onClick={() => props.handleSelectForgeRun(entry)}>
                      查看
                    </button>
                    <button type="button" disabled={props.disabled} onClick={() => props.handleReplayForgeRunWithFailure(entry)}>
                      回填失败日志
                    </button>
                    <button type="button" disabled={props.disabled} onClick={() => void props.copyText(displayForgeCopy(entry.run.taskPack))}>
                      复制任务包
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      ) : null}

      <section className="panel forge-context-panel">
        <div className="panel-heading">
          <div>
            <p>Project context</p>
            <h2>Forge 会带上的 Basevora 上下文</h2>
          </div>
          <ListChecks size={20} />
        </div>
        <div className="forge-context-grid">
          {capabilityStatus.map((item) => (
            <article key={item.label} className={item.ready ? "ready" : ""}>
              <div>
                <strong>{item.label}</strong>
                <span>{item.value}</span>
              </div>
              <button type="button" disabled={props.disabled} onClick={() => props.setActivePanel(item.panel)}>
                {item.ready ? "查看" : "补齐"}
              </button>
            </article>
          ))}
        </div>
        <div className="forge-artifact-grid">
          {artifactCards.slice(1).map((artifact) => (
            <article key={artifact.title} className="forge-artifact">
              <div className="template-sdk-heading">
                <div>
                  <span>{artifact.label}</span>
                  <strong>{artifact.title}</strong>
                </div>
                <button type="button" disabled={props.disabled} onClick={() => void props.copyText(artifact.body)}>
                  <Copy size={14} />
                  复制
                </button>
              </div>
              <pre>{artifact.body}</pre>
            </article>
          ))}
        </div>
      </section>
    </section>
  );
}

function buildLaunchChecks(runtimeStatus: RuntimeStatusResponse): LaunchCheck[] {
  const authDeliveryReady =
    runtimeStatus.auth.deliveryProvider === "webhook"
      ? runtimeStatus.auth.deliveryWebhookConfigured
      : runtimeStatus.auth.deliveryProvider === "smtp"
        ? runtimeStatus.auth.smtpConfigured
        : false;

  const authDeliveryStatus: LaunchCheckStatus =
    runtimeStatus.auth.deliveryProvider === "dev-log"
      ? "blocked"
      : runtimeStatus.auth.deliveryProvider === "none"
        ? "warning"
        : authDeliveryReady
          ? "ready"
          : "blocked";
  const smsStatus: LaunchCheckStatus =
    runtimeStatus.sms.provider === "none"
      ? "warning"
      : runtimeStatus.sms.configured
        ? "ready"
        : "blocked";
  const aiRelayStatus: LaunchCheckStatus =
    runtimeStatus.aiRelay.configured
      ? "ready"
      : runtimeStatus.aiRelay.requiredForHosted
        ? "blocked"
        : "warning";
  const billingReady = runtimeStatus.billing.alipayConfigured || runtimeStatus.billing.wechatPayConfigured;
  const forgePolicy = runtimeStatus.forgeRunner.writebackPolicy;
  const forgeBenchmark = runtimeStatus.forgeRunner.capabilityBenchmark;
  const forgePolicyHasPaths = forgePolicy.allowedPathPrefixes.length > 0;
  const forgePolicyHasCommands = forgePolicy.requiredCommands.length > 0;
  const forgePolicyStatus: LaunchCheckStatus =
    !runtimeStatus.forgeRunner.enabled
      ? "warning"
      : !forgePolicyHasPaths || !forgePolicyHasCommands
        ? "blocked"
        : forgePolicy.requiredBranch
          ? "ready"
          : "warning";
  const forgeBenchmarkStatus: LaunchCheckStatus =
    forgeBenchmark.level === "writeback-ready" ? "ready" : "warning";

  return [
    {
      id: "control-plane",
      label: "控制面保护",
      status: runtimeStatus.controlPlane.tokenConfigured ? "ready" : "blocked",
      scope: "权限",
      summary: runtimeStatus.controlPlane.tokenConfigured ? "管理入口已要求 token" : "管理入口仍处于本地开放模式",
      detail: runtimeStatus.controlPlane.tokenConfigured
        ? "项目和 API Key 管理不会被匿名请求直接访问。"
        : "上线前必须配置 LINGBASE_CONTROL_PLANE_TOKEN，否则项目和密钥管理路由缺少控制面保护。",
      nextAction: runtimeStatus.controlPlane.tokenConfigured
        ? "保留生产密钥轮换记录。"
        : "配置 LINGBASE_CONTROL_PLANE_TOKEN，并重启 API。",
      envKeys: ["LINGBASE_CONTROL_PLANE_TOKEN"],
      verifyCommand: "npm run test:runtime-status",
      actionPanel: "settings",
      actionLabel: "打开配置"
    },
    {
      id: "auth-test-tokens",
      label: "认证测试令牌",
      status: runtimeStatus.auth.returnTestTokens ? "blocked" : "ready",
      scope: "认证",
      summary: runtimeStatus.auth.returnTestTokens ? "测试 token 仍会返回给请求方" : "测试 token 已关闭",
      detail: runtimeStatus.auth.returnTestTokens
        ? "密码重置和邮箱验证接口会把测试 token 返回给调用方，只能用于本地调试。"
        : "恢复和验证 token 不会直接暴露在接口响应中。",
      nextAction: runtimeStatus.auth.returnTestTokens
        ? "将 AUTH_RETURN_TEST_TOKENS 设为 false。"
        : "继续检查邮件或 webhook 投递链路。",
      envKeys: ["AUTH_RETURN_TEST_TOKENS"],
      verifyCommand: "npm run test:runtime-status",
      actionPanel: "auth",
      actionLabel: "打开认证"
    },
    {
      id: "auth-delivery",
      label: "认证通知投递",
      status: authDeliveryStatus,
      scope: "认证",
      summary:
        runtimeStatus.auth.deliveryProvider === "dev-log"
          ? "验证码和恢复 token 写入 API 日志"
          : runtimeStatus.auth.deliveryProvider === "none"
            ? "未启用认证通知投递"
            : authDeliveryReady
              ? `${runtimeStatus.auth.deliveryProvider} 已配置`
              : `${runtimeStatus.auth.deliveryProvider} 配置不完整`,
      detail:
        runtimeStatus.auth.deliveryProvider === "webhook"
          ? `Webhook ${runtimeStatus.auth.deliveryWebhookConfigured ? "URL 已配置" : "URL 未配置"}，最多重试 ${runtimeStatus.auth.deliveryWebhookMaxAttempts} 次。`
          : runtimeStatus.auth.deliveryProvider === "smtp"
            ? runtimeStatus.auth.smtpConfigured
              ? "SMTP 主机、账号、密码和发件人已配置。"
              : "SMTP 投递需要主机、账号、密码和发件人全部就绪。"
            : runtimeStatus.auth.deliveryProvider === "dev-log"
              ? "日志投递方便开发，但不适合真实用户找回密码或邮箱验证。"
              : "受控商用可以先关闭，账号开通前需要补齐邮件或 webhook。",
      nextAction:
        authDeliveryStatus === "ready"
          ? "跑一次密码重置和邮箱验证验收。"
          : runtimeStatus.auth.deliveryProvider === "smtp"
            ? "补齐 AUTH_SMTP_HOST、AUTH_SMTP_USER、AUTH_SMTP_PASSWORD、AUTH_EMAIL_FROM。"
            : runtimeStatus.auth.deliveryProvider === "webhook"
              ? "配置 AUTH_DELIVERY_WEBHOOK_URL。"
              : "切到 smtp 或 webhook，避免继续使用 dev-log。",
      envKeys:
        runtimeStatus.auth.deliveryProvider === "smtp"
          ? ["AUTH_DELIVERY_PROVIDER", "AUTH_SMTP_HOST", "AUTH_SMTP_USER", "AUTH_SMTP_PASSWORD", "AUTH_EMAIL_FROM"]
          : ["AUTH_DELIVERY_PROVIDER", "AUTH_DELIVERY_WEBHOOK_URL", "AUTH_DELIVERY_WEBHOOK_SECRET"],
      verifyCommand:
        runtimeStatus.auth.deliveryProvider === "smtp" ? "npm run test:commercial-readiness" : "npm run test:auth-webhook",
      actionPanel: "auth",
      actionLabel: "打开认证"
    },
    {
      id: "rate-limit",
      label: "限流后端",
      status: runtimeStatus.rateLimit.provider === "redis" ? "ready" : "warning",
      scope: "可靠性",
      summary: runtimeStatus.rateLimit.provider === "redis" ? "Redis 限流已启用" : "仍使用内存限流",
      detail: `认证请求限制为 ${runtimeStatus.rateLimit.authEmailMax}/${Math.round(
        runtimeStatus.rateLimit.authEmailWindowMs / 1000
      )}s，会话刷新限制为 ${runtimeStatus.rateLimit.authRefreshMax}/${Math.round(
        runtimeStatus.rateLimit.authRefreshWindowMs / 1000
      )}s。`,
      nextAction:
        runtimeStatus.rateLimit.provider === "redis"
          ? "确认 Redis 有监控和持久运行策略。"
          : "多实例或公网部署前配置 REDIS_URL。",
      envKeys: ["REDIS_URL"],
      verifyCommand: "npm run test:redis-rate-limit",
      actionPanel: "settings",
      actionLabel: "打开配置"
    },
    {
      id: "public-signup",
      label: "账号开通策略",
      status: "ready",
      scope: "商用开通",
      summary: runtimeStatus.platform.publicSignupEnabled ? "开放注册已开启" : "当前为受控开通",
      detail: runtimeStatus.platform.publicSignupEnabled
        ? `用户可自行创建账号，项目上限为 ${runtimeStatus.aiRelay.freeProjectLimit} 个，AI 月额度为 ${runtimeStatus.aiRelay.freeMonthlyTokenLimit.toLocaleString()} tokens。`
        : "当前关闭公开账号创建，账号、邮件通知和付款链路由负责人确认。",
      nextAction: runtimeStatus.platform.publicSignupEnabled
        ? "持续观察账号创建、通知、额度和异常流量。"
        : "需要开放注册时，将 PUBLIC_SIGNUP_ENABLED 设置为 true。",
      envKeys: ["PUBLIC_SIGNUP_ENABLED"],
      verifyCommand: "npm run test:onboarding-browser",
      actionPanel: "auth",
      actionLabel: "查看账号"
    },
    {
      id: "forge-writeback-policy",
      label: "Forge 写回策略",
      status: forgePolicyStatus,
      scope: "代码",
      summary:
        !runtimeStatus.forgeRunner.enabled
          ? "隔离执行器未开启"
          : forgePolicyStatus === "ready"
            ? "写回路径、命令和分支策略已配置"
            : !forgePolicyHasPaths || !forgePolicyHasCommands
              ? "写回策略缺少路径或必过命令"
              : "写回分支未限制",
      detail: `允许路径 ${forgePolicyHasPaths ? forgePolicy.allowedPathPrefixes.join(" / ") : "未配置"
        }；必过命令 ${forgePolicyHasCommands ? forgePolicy.requiredCommands.join(" / ") : "未配置"
        }；分支 ${forgePolicy.requiredBranch ?? "未限制"}。`,
      nextAction:
        forgePolicyStatus === "ready"
          ? "保留策略变更记录，并只给 Admin 开写回权限。"
          : !runtimeStatus.forgeRunner.enabled
            ? "如要商用自动写代码，先开启 FORGE_RUNNER_ENABLED 并配置隔离工作区。"
            : !forgePolicyHasPaths
              ? "配置 FORGE_WRITEBACK_ALLOWED_PATH_PREFIXES。"
              : !forgePolicyHasCommands
                ? "配置 FORGE_WRITEBACK_REQUIRED_COMMANDS。"
                : "生产环境建议配置 FORGE_WRITEBACK_REQUIRED_BRANCH。",
      envKeys: [
        "FORGE_RUNNER_ENABLED",
        "FORGE_RUNNER_REPOSITORY_ROOT",
        "FORGE_RUNNER_WORKSPACE_ROOT",
        "FORGE_WRITEBACK_ALLOWED_PATH_PREFIXES",
        "FORGE_WRITEBACK_REQUIRED_COMMANDS",
        "FORGE_WRITEBACK_REQUIRED_BRANCH"
      ],
      verifyCommand: "npm run test --workspace @lingbase/api",
      actionPanel: "forge",
      actionLabel: "打开工坊"
    },
    {
      id: "forge-ai-coding-loop",
      label: "AI 编码闭环",
      status: forgeBenchmarkStatus,
      scope: "代码",
      summary: `${forgeBenchmark.publicLabel} ${forgeBenchmark.score} 分 / ${forgeBenchmarkLevelLabel(forgeBenchmark.level)}`,
      detail: forgeBenchmark.summary,
      nextAction: forgeBenchmark.nextMilestone,
      verifyCommand: "npm run test:runtime-status",
      actionPanel: "forge",
      actionLabel: "打开工坊"
    },
    {
      id: "sms",
      label: "短信通道",
      status: smsStatus,
      scope: "通知",
      summary:
        runtimeStatus.sms.provider === "none"
          ? "未启用短信"
          : runtimeStatus.sms.provider === "webhook"
            ? runtimeStatus.sms.configured
              ? "短信 webhook 已配置"
              : "短信 webhook 配置不完整"
            : runtimeStatus.sms.configured
              ? "腾讯云短信已配置"
              : "腾讯云短信配置不完整",
      detail:
        runtimeStatus.sms.provider === "tencent-cloud"
          ? `SDK App ID ${runtimeStatus.sms.sdkAppIdConfigured ? "已配置" : "缺失"}，签名 ${runtimeStatus.sms.signNameConfigured ? "已配置" : "缺失"
          }，模板 ${runtimeStatus.sms.templateIdConfigured ? "已配置" : "缺失"}。`
          : runtimeStatus.sms.provider === "webhook"
            ? `Webhook ${runtimeStatus.sms.webhookConfigured ? "URL 已配置" : "URL 缺失"}，最多重试 ${runtimeStatus.sms.webhookMaxAttempts} 次。`
            : "邮箱登录链路可先上线，手机号登录或短信验证码上线前需要补齐短信服务。",
      nextAction:
        smsStatus === "ready"
          ? "跑一次手机号验证码投递验收。"
          : runtimeStatus.sms.provider === "none"
            ? "如果首批不做手机号登录，可保持关闭并在范围说明里写清。"
            : runtimeStatus.sms.provider === "webhook"
              ? "配置 SMS_WEBHOOK_URL 和 SMS_WEBHOOK_SECRET。"
              : "补齐腾讯云 Secret、SDK App ID、签名和模板 ID。",
      envKeys:
        runtimeStatus.sms.provider === "tencent-cloud"
          ? [
            "SMS_PROVIDER",
            "TENCENT_CLOUD_SECRET_ID",
            "TENCENT_CLOUD_SECRET_KEY",
            "TENCENT_SMS_SDK_APP_ID",
            "TENCENT_SMS_SIGN_NAME",
            "TENCENT_SMS_TEMPLATE_ID"
          ]
          : ["SMS_PROVIDER", "SMS_WEBHOOK_URL", "SMS_WEBHOOK_SECRET"],
      verifyCommand: runtimeStatus.sms.provider === "webhook" ? "npm run test:sms-webhook" : "npm run test:commercial-readiness",
      actionPanel: "auth",
      actionLabel: "打开认证"
    },
    {
      id: "ai-relay",
      label: "AI 中转",
      status: aiRelayStatus,
      scope: "AI",
      summary: runtimeStatus.aiRelay.configured ? "AI 中转已配置" : "AI 中转未配置",
      detail: runtimeStatus.aiRelay.configured
        ? `${runtimeStatus.aiRelay.provider} 每 ${Math.round(runtimeStatus.aiRelay.rateLimitWindowMs / 1000)}s 最多 ${runtimeStatus.aiRelay.rateLimitMax
        } 次请求。`
        : runtimeStatus.aiRelay.requiredForHosted
          ? "托管版要求 AI 中转可用，缺失时不应开放 AI 调用能力。"
          : "非 AI 场景可以先不上，但 API 文档和销售口径要避免承诺可用。",
      nextAction:
        aiRelayStatus === "ready"
          ? "确认上游 key 只存在服务端环境变量。"
          : "配置 AI_RELAY_BASE_URL 和 AI_RELAY_API_KEY，或在首批范围里关闭 AI 能力。",
      envKeys: ["AI_RELAY_PROVIDER", "AI_RELAY_BASE_URL", "AI_RELAY_API_KEY"],
      verifyCommand: "npm run test:ai-relay",
      actionPanel: "ai",
      actionLabel: "打开 AI"
    },
    {
      id: "billing",
      label: "支付收款",
      status: billingReady ? "ready" : "warning",
      scope: "商业化",
      summary: billingReady ? "至少一个支付通道已配置" : "尚未配置正式支付通道",
      detail: `支付宝 ${runtimeStatus.billing.alipayConfigured ? "ready" : "off"}，微信支付 ${runtimeStatus.billing.wechatPayConfigured ? "ready" : "pending"
        }。`,
      nextAction: billingReady
        ? "跑一次下单、回调和对账验收。"
        : "商用验证可先上线，收费商用前至少配置一个支付通道。",
      envKeys: [
        "ALIPAY_APP_ID",
        "ALIPAY_PRIVATE_KEY",
        "ALIPAY_PUBLIC_KEY",
        "WECHAT_MCH_ID",
        "WECHAT_APP_ID",
        "WECHAT_API_V3_KEY",
        "WECHAT_MERCHANT_SERIAL_NO",
        "WECHAT_PAY_PRIVATE_KEY"
      ],
      verifyCommand: "npm run test:billing-checkout",
      actionPanel: "billing",
      actionLabel: "打开支付"
    }
  ];
}

function launchSummary(checks: LaunchCheck[]) {
  const blocked = checks.filter((check) => check.status === "blocked").length;
  const warning = checks.filter((check) => check.status === "warning").length;
  const ready = checks.filter((check) => check.status === "ready").length;
  const status: LaunchCheckStatus = blocked > 0 ? "blocked" : warning > 0 ? "warning" : "ready";

  return { blocked, warning, ready, status };
}

function pickLaunchPriorityCheck(checks: LaunchCheck[]) {
  return checks.find((check) => check.status === "blocked") ?? checks.find((check) => check.status === "warning") ?? checks[0];
}

function buildLaunchCheckCopy(check: LaunchCheck) {
  return [
    `[${launchCheckStatusLabel[check.status]}] ${check.label}`,
    `范围: ${check.scope}`,
    `当前状态: ${check.summary}`,
    `说明: ${check.detail}`,
    `下一步: ${check.nextAction}`,
    ...(check.envKeys?.length ? [`环境变量: ${check.envKeys.join(", ")}`] : []),
    ...(check.verifyCommand ? [`验证命令: ${check.verifyCommand}`] : [])
  ].join("\n");
}

function uniqueLaunchEnvKeys(checks: LaunchCheck[]) {
  return Array.from(new Set(checks.flatMap((check) => check.envKeys ?? [])));
}

function productionEnvPlaceholder(key: string) {
  if (key in productionEnvSafeDefaults) {
    return productionEnvSafeDefaults[key as keyof typeof productionEnvSafeDefaults];
  }

  if (productionEnvSecretKeys.has(key)) {
    return "REPLACE_IN_SECRET_MANAGER";
  }

  if (key.endsWith("_URL") || key.endsWith("_ENDPOINT")) {
    return "https://example.com";
  }

  if (key.includes("REGION")) {
    return "ap-guangzhou";
  }

  if (key.includes("BUCKET")) {
    return "basevora-production";
  }

  return "REPLACE_WITH_PRODUCTION_VALUE";
}

function buildProductionEnvTemplateText() {
  return [
    "# Basevora production env template",
    "# Paste only placeholders here. Put real secrets in the approved secret manager or deployment platform.",
    "",
    ...productionHandoffEnvGroups.flatMap((group) => [
      `# ${group.title} | ${group.ownerRole}`,
      ...group.envKeys.map((key) => `${key}=${productionEnvPlaceholder(key)}`),
      ""
    ])
  ].join("\n");
}

function summarizeProductionEnvGroups(checks: LaunchCheck[]): ProductionEnvGroupSummary[] {
  const currentEnvKeys = new Set(uniqueLaunchEnvKeys(checks));

  return productionHandoffEnvGroups.map((group) => ({
    ...group,
    currentCount: group.envKeys.filter((key) => currentEnvKeys.has(key)).length,
    secretCount: group.envKeys.filter((key) => productionEnvSecretKeys.has(key)).length
  }));
}

function buildProductionFinalCheckText() {
  return [
    "# Basevora production final check",
    "",
    "1. 把真实值填入批准的密钥管理系统或部署平台，不要填进聊天、Markdown 和仓库。",
    "2. 如果需要本地终检，只创建未提交的 `commercial-approval.env`。",
    "3. 按顺序运行以下命令，并把报告链接或截图填回审批材料。",
    "",
    ...productionFinalCheckCommands.map((command) => command)
  ].join("\n");
}

function buildProductionEnvGroupCopy(group: ProductionEnvGroupSummary) {
  return [
    `[生产变量] ${group.title}`,
    `负责人: ${group.ownerRole}`,
    `变量数量: ${group.envKeys.length}`,
    `密钥变量: ${group.secretCount}`,
    `当前阻塞或建议涉及: ${group.currentCount}`,
    `说明: ${group.note}`,
    `验证命令: ${group.verifyCommand}`,
    "",
    ...group.envKeys.map((key) => `${key}=${productionEnvPlaceholder(key)}`)
  ].join("\n");
}

function statusFromRelatedChecks(checks: LaunchCheck[], relatedCheckIds: string[]) {
  const relatedChecks = checks.filter((check) => relatedCheckIds.includes(check.id));
  if (relatedChecks.some((check) => check.status === "blocked")) {
    return "no-go" satisfies LaunchApprovalStatus;
  }

  if (relatedChecks.some((check) => check.status === "warning") || relatedChecks.length === 0) {
    return "review" satisfies LaunchApprovalStatus;
  }

  return "go" satisfies LaunchApprovalStatus;
}

function buildLaunchApprovalGates(checks: LaunchCheck[]): LaunchApprovalGate[] {
  const summary = launchSummary(checks);

  return [
    {
      id: "runtime-control-plane",
      title: "运行与控制面批准",
      status: statusFromRelatedChecks(checks, ["control-plane", "auth-test-tokens", "rate-limit"]),
      ownerRole: "运维 / 安全",
      evidence: "运行状态截图、密钥管理项名称、runtime status smoke 输出",
      nextAction:
        summary.blocked > 0
          ? "先清理控制面、测试令牌和限流相关阻塞项。"
          : "补齐密钥轮换记录和运维审批证据。",
      relatedCheckIds: ["control-plane", "auth-test-tokens", "rate-limit"]
    },
    {
      id: "user-notification",
      title: "用户通知链路批准",
      status: statusFromRelatedChecks(checks, ["auth-delivery", "sms", "public-signup"]),
      ownerRole: "产品 / 运维",
      evidence: "密码重置、邮箱验证、短信验证码或首批不启用说明",
      nextAction:
        checks.some((check) => ["auth-delivery", "sms"].includes(check.id) && check.status === "blocked")
          ? "先验证认证通知和短信投递链路。"
          : "确认账号开通范围、通知失败处理和客服兜底口径。",
      relatedCheckIds: ["auth-delivery", "sms", "public-signup"]
    },
    {
      id: "provider-commercial",
      title: "服务商与收款批准",
      status: statusFromRelatedChecks(checks, ["ai-relay", "billing"]),
      ownerRole: "服务商 / 财务",
      evidence: "AI 上游配置、支付通道配置、回调验收和对账负责人",
      nextAction:
        checks.some((check) => ["ai-relay", "billing"].includes(check.id) && check.status === "blocked")
          ? "先补齐 AI 或收款通道的必需配置。"
          : "确认首批收费范围、退款处理和服务商告警负责人。",
      relatedCheckIds: ["ai-relay", "billing"]
    },
    {
      id: "forge-writeback",
      title: "开发工坊写回批准",
      status: statusFromRelatedChecks(checks, ["forge-writeback-policy", "forge-ai-coding-loop"]),
      ownerRole: "工程负责人",
      evidence: "写回路径、必过命令、目标分支、AI 编码能力矩阵、最近一次发布包记录",
      nextAction:
        checks.find((check) => check.id === "forge-ai-coding-loop")?.status === "ready" &&
          checks.find((check) => check.id === "forge-writeback-policy")?.status === "ready"
          ? "保留能力矩阵和策略变更记录，只给管理员开启真实仓库写回。"
          : "保持写回关闭，或补齐 AI 编码闭环、路径、命令和分支策略后再审批。",
      relatedCheckIds: ["forge-writeback-policy", "forge-ai-coding-loop"]
    },
    {
      id: "founder-go-live",
      title: "最终上线批准",
      status: summary.blocked > 0 ? "no-go" : "review",
      ownerRole: "创始人 / 业务负责人",
      evidence: "商业价格、SLA、退款政策、支持负责人、最终 GO/NO-GO 记录",
      nextAction:
        summary.blocked > 0
          ? "阻塞项未清零前保持 NO-GO。"
          : "运行最终商业上线检查并记录负责人签字或审批链接。",
      relatedCheckIds: checks.map((check) => check.id)
    }
  ];
}

function launchApprovalSummary(gates: LaunchApprovalGate[]) {
  const noGo = gates.filter((gate) => gate.status === "no-go").length;
  const review = gates.filter((gate) => gate.status === "review").length;
  const go = gates.filter((gate) => gate.status === "go").length;
  const status: LaunchApprovalStatus = noGo > 0 ? "no-go" : review > 0 ? "review" : "go";

  return { noGo, review, go, status };
}

function buildLaunchApprovalGateCopy(gate: LaunchApprovalGate, checks: LaunchCheck[]) {
  const related = checks
    .filter((check) => gate.relatedCheckIds.includes(check.id))
    .map((check) => `${check.label}(${launchCheckStatusLabel[check.status]})`);

  return [
    `[${launchApprovalStatusLabel[gate.status]}] ${gate.title}`,
    `负责人: ${gate.ownerRole}`,
    `证据字段: ${gate.evidence}`,
    `下一步: ${gate.nextAction}`,
    `关联检查: ${related.length > 0 ? related.join(", ") : "无"}`,
    "证据链接: ",
    "审批人: ",
    "审批时间: "
  ].join("\n");
}

function buildLaunchHandoffText(checks: LaunchCheck[], runtimeStatus: RuntimeStatusResponse, generatedAt = new Date().toISOString()) {
  const summary = launchSummary(checks);
  const priorityCheck = pickLaunchPriorityCheck(checks);
  const currentEnvKeys = uniqueLaunchEnvKeys(checks);
  const approvalGates = buildLaunchApprovalGates(checks);
  const approval = launchApprovalSummary(approvalGates);
  const productionEnvTemplateText = buildProductionEnvTemplateText();

  return [
    "# Basevora 上线交接包",
    "",
    `生成时间: ${generatedAt}`,
    `结论: ${launchStatusLabel[summary.status]}`,
    `审批结论: ${launchApprovalStatusLabel[approval.status]}`,
    `运行服务: ${runtimeStatus.service} ${runtimeStatus.version}`,
    `阻塞: ${summary.blocked}，建议修复: ${summary.warning}，已就绪: ${summary.ready}`,
    priorityCheck ? `优先处理: ${priorityCheck.label}，${priorityCheck.nextAction}` : "优先处理: 暂无",
    "",
    "## 当前健康检查",
    "",
    ...checks.map((check) => `- ${launchCheckStatusLabel[check.status]} | ${check.label}: ${check.summary}。下一步: ${check.nextAction}`),
    "",
    "## 当前检查涉及变量",
    "",
    currentEnvKeys.length > 0 ? currentEnvKeys.map((key) => `- \`${key}\``).join("\n") : "- 暂无",
    "",
    "## 生产变量分组",
    "",
    ...productionHandoffEnvGroups.flatMap((group) => [
      `### ${group.title}`,
      `负责人: ${group.ownerRole}`,
      group.note,
      "",
      ...group.envKeys.map((key) => `- \`${key}\``),
      ""
    ]),
    "## 真实生产变量终检",
    "",
    "真实值只进入密钥管理系统或部署平台。需要本地终检时，创建未提交的 `commercial-approval.env`，跑完后记录报告和审批证据。",
    "",
    "### 变量占位模板",
    "",
    "```env",
    productionEnvTemplateText,
    "```",
    "",
    "### 终检命令流",
    "",
    ...productionFinalCheckCommands.map((command) => `- \`${command}\``),
    "",
    "## 验证命令",
    "",
    ...productionHandoffCommands.map((command) => `- \`${command}\``),
    "",
    "## 审批闭环",
    "",
    `审批状态: ${launchApprovalStatusLabel[approval.status]}`,
    `GO: ${approval.go}，待审批: ${approval.review}，NO-GO: ${approval.noGo}`,
    "",
    ...approvalGates.flatMap((gate) => [
      `### ${gate.title}`,
      `状态: ${launchApprovalStatusLabel[gate.status]}`,
      `负责人: ${gate.ownerRole}`,
      `证据字段: ${gate.evidence}`,
      `下一步: ${gate.nextAction}`,
      "证据链接: ",
      "审批人: ",
      "审批时间: ",
      ""
    ]),
    "## 交接流程",
    "",
    "1. 复制或打开这份交接包，发给运维、客户部署负责人和创始人审批人。",
    "2. 真实值只进入批准的密钥管理系统或部署平台，不写入 Markdown、聊天记录和仓库文件。",
    "3. 按上线范围运行验证命令，截图或链接记录到商用审批材料。",
    "4. 阻塞项清零后再运行最终 GO/NO-GO 检查。",
    "",
    "## 密钥边界",
    "",
    ...productionHandoffSecretRules.map((rule) => `- ${rule}`),
    ""
  ].join("\n");
}

function openLaunchHandoffDocument(markdown: string) {
  const blob = new Blob([markdown], { type: "text/markdown;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const opened = window.open(url, "_blank", "noopener,noreferrer");

  if (!opened) {
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = "basevora-production-handoff.md";
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
  }

  window.setTimeout(() => URL.revokeObjectURL(url), 30_000);
}
