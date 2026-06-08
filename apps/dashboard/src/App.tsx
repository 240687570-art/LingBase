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

const apiUrl = import.meta.env.VITE_LINGBASE_API_URL ?? "http://localhost:4300";
const platformSessionStorageKey = "basevora_platform_session";
const firstRunGuideStorageKey = "basevora_first_run_guide_dismissed";
const forgeRunHistoryStorageKey = "basevora_forge_run_history";
const legacyCodexRunHistoryStorageKey = "basevora_codex_run_history";
const forgeCodeDraftStorageKey = "basevora_forge_code_draft";
const forgeCodePathStorageKey = "basevora_forge_code_path";

type Panel =
  | "overview"
  | "guide"
  | "apiDocs"
  | "quickstart"
  | "forge"
  | "authGoal"
  | "dataGoal"
  | "storageGoal"
  | "aiGoal"
  | "billingGoal"
  | "keys"
  | "database"
  | "auth"
  | "storage"
  | "ai"
  | "billing"
  | "teams"
  | "leads"
  | "control"
  | "settings";
type NoticeTone = "info" | "error" | "success";
type SmokeFilter = "all" | "passed" | "skipped" | "failed" | "blocked";
type DemoReadinessFilter = "all" | "blocked" | "warning" | "ready";
type DemoPrepFilter = "all" | "pending" | "recheck" | "ready";
type DemoPrepOwnerFilter = "all" | string;
type DiagnosticStatus = "passed" | "warning" | "failed";

interface DiagnosticCheck {
  label: string;
  status: DiagnosticStatus;
  detail: string;
  nextAction: string;
}

interface QuickstartItem {
  label: string;
  done: boolean;
  detail: string;
  panel: Panel;
  action: string;
}

interface UserGoalCard {
  title: string;
  outcome: string;
  plainStep: string;
  panel: Panel;
  action: string;
  icon: typeof ListChecks;
}

interface BillingCheckoutOptions {
  openPaymentPage?: boolean;
}

interface ForgeStarter {
  id: string;
  title: string;
  scene: string;
  outcome: string;
  defaultBrief: string;
  files: string[];
  capabilities: ForgeRunCapability[];
  capabilityLabels: string[];
}

interface ForgeRunHistoryEntry {
  run: ForgeRun;
  starterTitle: string;
  starterId: string;
  failureLog?: string;
  savedAt: string;
}

interface ForgeChatMessage {
  role: "user" | "assistant" | "system";
  content: string;
}

type LaunchCheckStatus = "ready" | "warning" | "blocked";
type LaunchApprovalStatus = "go" | "review" | "no-go";
type ForgeCapabilityBenchmarkStatus =
  RuntimeStatusResponse["forgeRunner"]["capabilityBenchmark"]["items"][number]["status"];

interface LaunchCheck {
  id: string;
  label: string;
  status: LaunchCheckStatus;
  scope: string;
  summary: string;
  detail: string;
  nextAction: string;
  envKeys?: string[];
  verifyCommand?: string;
  actionPanel?: Panel;
  actionLabel?: string;
}

interface LaunchApprovalGate {
  id: string;
  title: string;
  status: LaunchApprovalStatus;
  ownerRole: string;
  evidence: string;
  nextAction: string;
  relatedCheckIds: string[];
}

interface ProductionHandoffEnvGroup {
  title: string;
  ownerRole: string;
  envKeys: string[];
  note: string;
  verifyCommand: string;
}

interface ProductionEnvGroupSummary extends ProductionHandoffEnvGroup {
  currentCount: number;
  secretCount: number;
}

const launchStatusLabel = {
  ready: "可上线",
  warning: "可内测，需跟进",
  blocked: "不建议上线"
} satisfies Record<LaunchCheckStatus, string>;

const launchCheckStatusLabel = {
  ready: "已就绪",
  warning: "建议修复",
  blocked: "阻塞"
} satisfies Record<LaunchCheckStatus, string>;

const launchApprovalStatusLabel = {
  go: "GO",
  review: "待审批",
  "no-go": "NO-GO"
} satisfies Record<LaunchApprovalStatus, string>;

const productionHandoffEnvGroups = [
  {
    title: "运行与控制面",
    ownerRole: "运维 / 安全",
    envKeys: [
      "LINGBASE_ENV",
      "LINGBASE_PUBLIC_API_URL",
      "LINGBASE_PUBLIC_SITE_URL",
      "DATABASE_URL",
      "API_KEY_PEPPER",
      "JWT_SECRET",
      "LINGBASE_CONTROL_PLANE_TOKEN",
      "PUBLIC_SIGNUP_ENABLED"
    ],
    note: "先保证生产入口、数据库、密钥哈希、会话签名和控制面保护就绪。",
    verifyCommand: "npm run test:runtime-status"
  },
  {
    title: "认证通知与限流",
    ownerRole: "产品 / 运维",
    envKeys: [
      "AUTH_RETURN_TEST_TOKENS",
      "AUTH_DELIVERY_PROVIDER",
      "AUTH_DELIVERY_WEBHOOK_URL",
      "AUTH_DELIVERY_WEBHOOK_SECRET",
      "AUTH_SMTP_HOST",
      "AUTH_SMTP_USER",
      "AUTH_SMTP_PASSWORD",
      "AUTH_EMAIL_FROM",
      "REDIS_URL"
    ],
    note: "生产不能返回测试 token，找回密码和验证通知必须走 webhook 或 SMTP。",
    verifyCommand: "npm run test:auth-webhook"
  },
  {
    title: "短信、AI 与收款",
    ownerRole: "服务商 / 财务 / 运维",
    envKeys: [
      "SMS_PROVIDER",
      "SMS_WEBHOOK_URL",
      "SMS_WEBHOOK_SECRET",
      "TENCENT_CLOUD_SECRET_ID",
      "TENCENT_CLOUD_SECRET_KEY",
      "AI_RELAY_PROVIDER",
      "AI_RELAY_BASE_URL",
      "AI_RELAY_API_KEY",
      "ALIPAY_APP_ID",
      "ALIPAY_PRIVATE_KEY",
      "ALIPAY_PUBLIC_KEY",
      "WECHAT_MCH_ID",
      "WECHAT_APP_ID",
      "WECHAT_API_V3_KEY"
    ],
    note: "不在首批范围内的能力要明确关闭，避免销售和交付口径误承诺。",
    verifyCommand: "npm run test:commercial-readiness"
  },
  {
    title: "对象存储与开发工坊",
    ownerRole: "运维 / 工程",
    envKeys: [
      "STORAGE_PROVIDER",
      "S3_ENDPOINT",
      "S3_SIGNED_URL_ENDPOINT",
      "S3_REGION",
      "S3_ACCESS_KEY",
      "S3_SECRET_KEY",
      "S3_BUCKET",
      "FORGE_RUNNER_ENABLED",
      "FORGE_RUNNER_REPOSITORY_ROOT",
      "FORGE_RUNNER_WORKSPACE_ROOT",
      "FORGE_WRITEBACK_ALLOWED_PATH_PREFIXES",
      "FORGE_WRITEBACK_REQUIRED_COMMANDS",
      "FORGE_WRITEBACK_REQUIRED_BRANCH"
    ],
    note: "文件上传要用真实对象存储，开发工坊写回只能在路径、命令和分支策略批准后开启。",
    verifyCommand: "npm run test:commercial-readiness"
  }
] satisfies ProductionHandoffEnvGroup[];

const productionHandoffCommands = [
  "npm run write:production-env-handoff",
  "npm run test:runtime-status",
  "npm run test:redis-rate-limit",
  "npm run test:auth-webhook",
  "npm run test:sms-webhook",
  "npm run test:ai-relay",
  "npm run test:billing-checkout",
  "npm run test:commercial-readiness",
  "npm run check:commercial-go-live",
  "npm run write:commercial-launch-package"
];

const productionFinalCheckCommands = [
  "npm run write:production-env-handoff",
  "npm run write:commercial-approval-template",
  "npm run check:commercial-approvals",
  "npm run check:commercial-go-live -- --env-file=commercial-approval.env",
  "npm run write:commercial-go-live-report",
  "npm run write:commercial-launch-package"
];

const productionHandoffSecretRules = [
  "交接包只放变量名、占位值、负责人和验证命令。",
  "真实数据库连接串、API Key、支付私钥、短信密钥、AI 上游密钥只进批准的密钥管理系统。",
  "对客户交付时只共享密钥项名称、部署平台配置名或证据链接，不在聊天和文档里粘贴原值。"
];

const productionEnvSecretKeys = new Set([
  "DATABASE_URL",
  "API_KEY_PEPPER",
  "JWT_SECRET",
  "LINGBASE_CONTROL_PLANE_TOKEN",
  "AUTH_DELIVERY_WEBHOOK_SECRET",
  "AUTH_SMTP_PASSWORD",
  "REDIS_URL",
  "SMS_WEBHOOK_SECRET",
  "TENCENT_CLOUD_SECRET_ID",
  "TENCENT_CLOUD_SECRET_KEY",
  "AI_RELAY_API_KEY",
  "ALIPAY_PRIVATE_KEY",
  "ALIPAY_PUBLIC_KEY",
  "WECHAT_API_V3_KEY",
  "S3_ACCESS_KEY",
  "S3_SECRET_KEY"
]);

const productionEnvSafeDefaults = {
  LINGBASE_ENV: "production",
  LINGBASE_PUBLIC_API_URL: "https://api.basevora.example.com",
  LINGBASE_PUBLIC_SITE_URL: "https://app.basevora.example.com",
  PUBLIC_SIGNUP_ENABLED: "false",
  AUTH_RETURN_TEST_TOKENS: "false",
  AUTH_DELIVERY_PROVIDER: "webhook",
  SMS_PROVIDER: "none",
  AI_RELAY_PROVIDER: "openai-compatible",
  STORAGE_PROVIDER: "s3",
  FORGE_RUNNER_ENABLED: "false",
  FORGE_WRITEBACK_ALLOWED_PATH_PREFIXES: "apps/,packages/,scripts/",
  FORGE_WRITEBACK_REQUIRED_COMMANDS: "npm run typecheck --workspace @lingbase/dashboard && npm run test:runtime-status",
  FORGE_WRITEBACK_REQUIRED_BRANCH: "main"
} satisfies Record<string, string>;

const navItems: Array<{ label: string; value: Panel; icon: typeof ListChecks; audience?: "internal" }> = [
  { label: "工作台", value: "overview", icon: Layers },
  { label: "新手教程", value: "guide", icon: BookOpen },
  { label: "接入代码", value: "apiDocs", icon: FileCode2 },
  { label: "AI 写页面", value: "forge", icon: TerminalSquare },
  { label: "上线向导", value: "quickstart", icon: ListChecks },
  { label: "项目密钥", value: "keys", icon: KeyRound },
  { label: "业务数据", value: "database", icon: Database },
  { label: "用户登录", value: "auth", icon: Shield },
  { label: "文件上传", value: "storage", icon: UploadCloud },
  { label: "数据模板", value: "ai", icon: Bot },
  { label: "收款", value: "billing", icon: CreditCard },
  { label: "团队", value: "teams", icon: Users },
  { label: "客户跟进", value: "leads", icon: Inbox, audience: "internal" },
  { label: "运营控制台", value: "control", icon: Activity, audience: "internal" },
  { label: "设置", value: "settings", icon: Settings }
];

const userGoalCards: UserGoalCard[] = [
  {
    title: "让用户能注册登录",
    outcome: "适合会员系统、小程序、客户门户。",
    plainStep: "先创建项目和密钥，再测试邮箱、短信或密码登录。",
    panel: "authGoal",
    action: "做登录",
    icon: Shield
  },
  {
    title: "保存业务数据",
    outcome: "适合会员、订单、工单、知识库。",
    plainStep: "用中文业务模板生成表和示例数据，再交给前端调用。",
    panel: "dataGoal",
    action: "建数据",
    icon: Database
  },
  {
    title: "上传图片和附件",
    outcome: "适合头像、合同、资料和工单附件。",
    plainStep: "创建文件空间，生成上传链接，再确认文件可下载。",
    panel: "storageGoal",
    action: "测文件",
    icon: UploadCloud
  },
  {
    title: "接入 AI 对话",
    outcome: "适合客服、助手、内容生成和知识问答。",
    plainStep: "复制服务端示例，让前端不用接触模型密钥。",
    panel: "aiGoal",
    action: "接 AI",
    icon: Bot
  },
  {
    title: "让 AI 写业务页面",
    outcome: "适合首屏、管理台、上传页和 AI 助手。",
    plainStep: "先选页面类型，系统生成方案、代码骨架和验收清单。",
    panel: "forge",
    action: "让 AI 写",
    icon: TerminalSquare
  },
  {
    title: "开始商用收款",
    outcome: "适合商用验证、项目定金和续费。",
    plainStep: "确认套餐和支付通道，再生成付款链接。",
    panel: "billingGoal",
    action: "去收款",
    icon: CreditCard
  }
];

const forgeStarters: ForgeStarter[] = [
  {
    id: "member-portal",
    title: "会员客户门户",
    scene: "登录 / 数据 / 头像上传",
    outcome: "生成一个普通用户能登录、查看业务数据、上传资料的首屏。",
    defaultBrief: "做一个会员客户门户：用户登录后看到自己的订单、积分和资料上传入口，页面要适合微信生态里的中文业务。",
    files: ["src/pages/MemberPortal.tsx", "src/server/basevora.ts", "src/styles/member-portal.css"],
    capabilities: ["auth", "database", "storage"],
    capabilityLabels: ["用户登录", "业务数据", "文件上传"]
  },
  {
    id: "operations-console",
    title: "运营管理台",
    scene: "表格 / 搜索 / 状态筛选",
    outcome: "生成一个可读取 Basevora 数据表的运营页面，适合订单、工单、客户列表。",
    defaultBrief: "做一个运营管理台：读取核心业务表，支持搜索、状态筛选、空状态和刷新，先保证能交付给运营同事使用。",
    files: ["src/pages/OperationsConsole.tsx", "src/server/basevora.ts", "src/styles/operations-console.css"],
    capabilities: ["database"],
    capabilityLabels: ["业务数据表", "SDK 查询", "上线验收"]
  },
  {
    id: "ai-support",
    title: "AI 客服助手",
    scene: "聊天 / 服务端代理 / 用量提示",
    outcome: "生成一个前端不暴露模型密钥的 AI 对话页面。",
    defaultBrief: "做一个 AI 客服助手：用户输入问题，前端调用自己的服务端接口，服务端再通过 Basevora AI Relay 调模型，并显示安全提示和错误状态。",
    files: ["src/pages/AiSupport.tsx", "src/server/ai-support.ts", "src/styles/ai-support.css"],
    capabilities: ["ai"],
    capabilityLabels: ["AI 中转", "服务端代理", "用量记录"]
  },
  {
    id: "upload-center",
    title: "资料上传中心",
    scene: "签名上传 / 下载链接 / 文件状态",
    outcome: "生成一个资料、合同、头像上传页面。",
    defaultBrief: "做一个资料上传中心：用户选择文件后请求服务端签名上传链接，上传完成后拿下载链接回显，失败时给出可操作提示。",
    files: ["src/pages/UploadCenter.tsx", "src/server/storage.ts", "src/styles/upload-center.css"],
    capabilities: ["storage"],
    capabilityLabels: ["文件桶", "签名上传", "下载链接"]
  },
  {
    id: "paid-pilot",
    title: "商用交付页",
    scene: "套餐 / 付款链接 / 启动清单",
    outcome: "生成一个面向首批客户的商用交付购买和启动页面。",
    defaultBrief: "做一个商用交付页：展示商用套餐、生成付款链接、复制启动会清单，并把订单状态展示给内部交付同事。",
    files: ["src/pages/PaidPilot.tsx", "src/server/billing.ts", "src/styles/paid-pilot.css"],
    capabilities: ["billing"],
    capabilityLabels: ["收款", "订单状态", "客户交接"]
  }
];

function inferForgeStarter(run: ForgeRun) {
  const byFile = forgeStarters.find((starter) =>
    starter.files.some((file) => run.files.some((plannedFile) => plannedFile.path === file))
  );
  if (byFile) {
    return byFile;
  }

  const byCapability = forgeStarters.find((starter) =>
    starter.capabilities.every((capability) => run.capabilities.includes(capability))
  );
  return byCapability ?? forgeStarters[0]!;
}

function displayForgeCopy(value: string) {
  return value
    .replace(/\bCODEX\b/g, "Forge")
    .replace(/\bCodex\b/g, "Forge")
    .replace(/\bAgent Run\b/g, "开发任务");
}

function forgeChangeTypeLabel(changeType: ForgeSandboxRun["changeSet"][number]["changeType"]) {
  if (changeType === "create") return "新增";
  if (changeType === "update") return "修改";
  if (changeType === "delete") return "删除";
  return "未知";
}

function forgeChangeStatusLabel(status: ForgeSandboxRun["changeSet"][number]["status"]) {
  return status === "ready" ? "可确认写入" : "暂不写入";
}

function forgeRiskLabel(risk: ForgeSandboxRun["changeSet"][number]["risk"]) {
  if (risk === "high") return "高风险";
  if (risk === "medium") return "中风险";
  return "低风险";
}

function forgeApplyStatusLabel(status: ForgeSandboxApplyResult["status"]) {
  if (status === "applied") return "已写入";
  if (status === "blocked") return "已拦截";
  return "写入失败";
}

function forgeApplyCheckLabel(status: ForgeSandboxApplyResult["checks"][number]["status"]) {
  if (status === "passed") return "通过";
  if (status === "blocked") return "拦截";
  return "失败";
}

function forgeApplyActorLabel(actor: ForgeSandboxApplyResult["actor"]) {
  if (!actor) return "未知操作者";
  if (actor.type === "control-plane") return "Control Plane";
  return actor.email ?? actor.id ?? "Admin";
}

function forgeSandboxRunStatusLabel(status: ForgeSandboxRun["status"]) {
  if (status === "passed") return "已通过";
  if (status === "failed") return "未通过";
  if (status === "blocked") return "已拦截";
  return "等待执行";
}

function forgeSandboxPatchResultLabel(status: ForgeSandboxRun["patchResults"][number]["status"]) {
  return status === "applied" ? "补丁可应用" : "补丁被拒绝";
}

function forgeSandboxCommandResultLabel(status: ForgeSandboxRun["commandResults"][number]["status"]) {
  if (status === "passed") return "命令通过";
  if (status === "failed") return "命令失败";
  if (status === "blocked") return "命令拦截";
  return "等待执行";
}

function forgeSandboxModeLabel(mode: ForgeSandboxRun["mode"]) {
  return mode === "isolated-runner" ? "隔离执行器" : "预检沙箱";
}

function forgeCapabilityStatusLabel(status: ForgeCapabilityBenchmarkStatus) {
  if (status === "ready") return "已具备";
  if (status === "partial") return "建设中";
  if (status === "blocked") return "阻塞";
  return "规划";
}

function forgeBenchmarkLevelLabel(level: RuntimeStatusResponse["forgeRunner"]["capabilityBenchmark"]["level"]) {
  if (level === "writeback-ready") return "验证后写回";
  if (level === "sandboxed") return "隔离运行";
  return "预检阶段";
}

function goalCanStartWithoutProject(panel: Panel) {
  return panel === "billingGoal" || panel === "forge";
}

function storagePathInUrl(url: string, path: string) {
  const encodedPath = path.split("/").map(encodeURIComponent).join("/");
  return Boolean(url && path && (url.includes(path) || url.includes(encodedPath)));
}

function buildUploadCurl(uploadUrl: string, uploadHeaders: Record<string, string>, fileName = "./avatar.png") {
  const uploadHeaderFlags = Object.entries(uploadHeaders)
    .map(([name, value]) => `-H "${name}: ${value}"`)
    .join(" ");
  return `curl -X PUT ${uploadHeaderFlags ? `${uploadHeaderFlags} ` : ""}"${uploadUrl}" --upload-file ${fileName}`;
}

function extractAiAssistantContent(response: unknown) {
  const completion = response as { choices?: Array<{ message?: { content?: unknown } }> };
  const content = completion.choices?.[0]?.message?.content;
  if (typeof content === "string" && content.trim()) {
    return content;
  }

  return JSON.stringify(response, null, 2);
}

const chinaAppTemplates = [
  {
    title: "小程序会员",
    scene: "本地生活 / 门店",
    prompt: "给一家本地生活门店做微信小程序会员系统，需要用户、手机号、会员等级、套餐、订单、积分流水、优惠券、门店核销记录和员工操作日志。",
    demoFlow: ["录入会员手机号和等级", "创建门店消费订单", "生成积分增减流水", "发放优惠券并演示核销"],
    useCase: {
      buyerPain: "门店想做会员复购，但会员、订单、积分和优惠券常散在表格、收银系统和微信群里。",
      demoStory: "现场创建会员档案，录入一笔消费订单，自动看到积分变化，再用优惠券完成一次核销演示。",
      handoverNote: "适合作为小程序会员、门店 CRM、连锁门店私域系统的后端起步模板。"
    },
    sdkHandoff: {
      tableName: "app_members",
      queryGoal: "读取会员档案，作为小程序会员中心或门店 CRM 的首屏数据。",
      nextStep: "把会员列表接到登录后的会员中心，再继续查询订单、积分和优惠券。"
    },
    tables: [
      {
        tableName: "app_members",
        columns: [
          { name: "phone", type: "text", nullable: false },
          { name: "nickname", type: "text", nullable: true },
          { name: "level_code", type: "text", nullable: false },
          { name: "points_balance", type: "integer", nullable: false }
        ]
      },
      {
        tableName: "app_member_orders",
        columns: [
          { name: "member_id", type: "text", nullable: false },
          { name: "order_no", type: "text", nullable: false },
          { name: "amount_cents", type: "integer", nullable: false },
          { name: "status", type: "text", nullable: false }
        ]
      },
      {
        tableName: "app_member_points",
        columns: [
          { name: "member_id", type: "text", nullable: false },
          { name: "change_amount", type: "integer", nullable: false },
          { name: "reason", type: "text", nullable: false },
          { name: "metadata", type: "jsonb", nullable: true }
        ]
      },
      {
        tableName: "app_coupons",
        columns: [
          { name: "name", type: "text", nullable: false },
          { name: "discount_type", type: "text", nullable: false },
          { name: "discount_value", type: "integer", nullable: false },
          { name: "valid_until", type: "timestamptz", nullable: true }
        ]
      }
    ] satisfies CreateAppTableInput[]
  },
  {
    title: "私域电商",
    scene: "微信社群 / 视频号",
    prompt: "给私域电商团队做订单和客户管理系统，需要客户、商品、SKU、订单、支付状态、售后单、分销员、佣金结算和企微跟进记录。",
    demoFlow: ["沉淀微信客户来源", "上架商品和价格", "跟踪订单支付状态", "计算分销员佣金"],
    useCase: {
      buyerPain: "私域团队订单、客户来源和分销佣金经常靠手工对账，增长快时容易漏单和错算。",
      demoStory: "从微信客户来源开始，创建商品和订单，更新支付状态，并演示一笔分销佣金如何沉淀。",
      handoverNote: "适合视频号小店、社群团购、分销商城和轻量电商中台的早期项目。"
    },
    sdkHandoff: {
      tableName: "app_commerce_orders",
      queryGoal: "读取订单支付状态，作为私域电商运营台或订单看板的首屏数据。",
      nextStep: "先展示订单列表，再联动客户来源、商品和分销佣金结算。"
    },
    tables: [
      {
        tableName: "app_customers",
        columns: [
          { name: "wechat_union_id", type: "text", nullable: true },
          { name: "phone", type: "text", nullable: true },
          { name: "source_channel", type: "text", nullable: false },
          { name: "tags", type: "jsonb", nullable: true }
        ]
      },
      {
        tableName: "app_products",
        columns: [
          { name: "name", type: "text", nullable: false },
          { name: "sku", type: "text", nullable: false },
          { name: "price_cents", type: "integer", nullable: false },
          { name: "status", type: "text", nullable: false }
        ]
      },
      {
        tableName: "app_commerce_orders",
        columns: [
          { name: "customer_id", type: "text", nullable: false },
          { name: "order_no", type: "text", nullable: false },
          { name: "pay_status", type: "text", nullable: false },
          { name: "total_cents", type: "integer", nullable: false }
        ]
      },
      {
        tableName: "app_commissions",
        columns: [
          { name: "promoter_id", type: "text", nullable: false },
          { name: "order_id", type: "text", nullable: false },
          { name: "amount_cents", type: "integer", nullable: false },
          { name: "settled", type: "boolean", nullable: false }
        ]
      }
    ] satisfies CreateAppTableInput[]
  },
  {
    title: "企业工单",
    scene: "B 端交付 / 售后",
    prompt: "给企业客户做内部工单系统，需要客户公司、联系人、工单、优先级、处理人、状态流转、附件、评论、SLA 截止时间和满意度评价。",
    demoFlow: ["维护客户公司档案", "创建售后工单", "记录处理评论", "跟踪 SLA 截止和超时风险"],
    useCase: {
      buyerPain: "B 端交付和售后问题散在群聊里，客户进度、责任人和 SLA 很难被管理层看清。",
      demoStory: "先建立客户公司，再创建高优先级工单，记录处理评论，最后展示 SLA 截止和超时风险。",
      handoverNote: "适合软件实施、设备维保、客户成功和内部 IT 服务台的项目启动。"
    },
    sdkHandoff: {
      tableName: "app_tickets",
      queryGoal: "读取工单状态，作为售后服务台或客户成功看板的首屏数据。",
      nextStep: "先按状态展示工单，再继续接入评论、SLA 和客户公司档案。"
    },
    tables: [
      {
        tableName: "app_companies",
        columns: [
          { name: "name", type: "text", nullable: false },
          { name: "industry", type: "text", nullable: true },
          { name: "owner_name", type: "text", nullable: true },
          { name: "metadata", type: "jsonb", nullable: true }
        ]
      },
      {
        tableName: "app_tickets",
        columns: [
          { name: "company_id", type: "text", nullable: false },
          { name: "title", type: "text", nullable: false },
          { name: "priority", type: "text", nullable: false },
          { name: "status", type: "text", nullable: false }
        ]
      },
      {
        tableName: "app_ticket_comments",
        columns: [
          { name: "ticket_id", type: "text", nullable: false },
          { name: "author_name", type: "text", nullable: false },
          { name: "body", type: "text", nullable: false },
          { name: "internal", type: "boolean", nullable: false }
        ]
      },
      {
        tableName: "app_sla_events",
        columns: [
          { name: "ticket_id", type: "text", nullable: false },
          { name: "deadline_at", type: "timestamptz", nullable: false },
          { name: "resolved_at", type: "timestamptz", nullable: true },
          { name: "breached", type: "boolean", nullable: false }
        ]
      }
    ] satisfies CreateAppTableInput[]
  },
  {
    title: "知识库助手",
    scene: "AI 客服 / 企业知识",
    prompt: "给企业做 AI 知识库客服，需要知识文档、文档分段、向量索引记录、客户问题、机器人回答、人工接管、命中来源和反馈评分。",
    demoFlow: ["导入企业知识文档", "切分文档片段", "记录 AI 问答和命中来源", "把复杂问题转人工接管"],
    useCase: {
      buyerPain: "企业知识沉在文档和人工经验里，AI 客服很难追踪命中来源、反馈质量和人工接管。",
      demoStory: "导入一份知识文档，切成可检索片段，记录一次 AI 问答，再把复杂问题转给人工处理。",
      handoverNote: "适合 AI 客服、企业知识库、售后助手和内部问答系统的后端基础。"
    },
    sdkHandoff: {
      tableName: "app_ai_questions",
      queryGoal: "读取 AI 问答记录，作为客服质检、知识命中分析或人工接管台的首屏数据。",
      nextStep: "先展示问答和反馈评分，再联动知识文档、命中片段和人工接管记录。"
    },
    tables: [
      {
        tableName: "app_knowledge_docs",
        columns: [
          { name: "title", type: "text", nullable: false },
          { name: "source_url", type: "text", nullable: true },
          { name: "status", type: "text", nullable: false },
          { name: "metadata", type: "jsonb", nullable: true }
        ]
      },
      {
        tableName: "app_knowledge_chunks",
        columns: [
          { name: "doc_id", type: "text", nullable: false },
          { name: "chunk_index", type: "integer", nullable: false },
          { name: "content", type: "text", nullable: false },
          { name: "embedding_ref", type: "text", nullable: true }
        ]
      },
      {
        tableName: "app_ai_questions",
        columns: [
          { name: "customer_id", type: "text", nullable: true },
          { name: "question", type: "text", nullable: false },
          { name: "answer", type: "text", nullable: true },
          { name: "feedback_score", type: "integer", nullable: true }
        ]
      },
      {
        tableName: "app_handoffs",
        columns: [
          { name: "question_id", type: "text", nullable: false },
          { name: "assignee", type: "text", nullable: true },
          { name: "status", type: "text", nullable: false },
          { name: "reason", type: "text", nullable: true }
        ]
      }
    ] satisfies CreateAppTableInput[]
  }
];

const chinaAppTemplateSeedRows: Record<string, Record<string, Record<string, unknown>[]>> = {
  "小程序会员": {
    app_members: [
      { phone: "13800000001", nickname: "门店会员A", level_code: "gold", points_balance: 1280 },
      { phone: "13800000002", nickname: "门店会员B", level_code: "silver", points_balance: 360 }
    ],
    app_member_orders: [
      { member_id: "demo-member-a", order_no: "WX202605160001", amount_cents: 19900, status: "paid" },
      { member_id: "demo-member-b", order_no: "WX202605160002", amount_cents: 6800, status: "pending" }
    ],
    app_member_points: [
      { member_id: "demo-member-a", change_amount: 100, reason: "门店消费", metadata: { channel: "wechat" } },
      { member_id: "demo-member-a", change_amount: -30, reason: "兑换优惠券", metadata: { coupon: "coffee" } }
    ],
    app_coupons: [
      { name: "新人到店券", discount_type: "amount", discount_value: 2000, valid_until: "2026-12-31T15:59:59.000Z" },
      { name: "会员八八折", discount_type: "percent", discount_value: 88, valid_until: "2026-12-31T15:59:59.000Z" }
    ]
  },
  "私域电商": {
    app_customers: [
      { wechat_union_id: "demo_union_001", phone: "13900000001", source_channel: "企微社群", tags: ["高复购", "母婴"] },
      { wechat_union_id: "demo_union_002", phone: "13900000002", source_channel: "视频号直播", tags: ["新客"] }
    ],
    app_products: [
      { name: "会员礼盒", sku: "BOX-VIP-001", price_cents: 12900, status: "on_sale" },
      { name: "复购装", sku: "PACK-REBUY-001", price_cents: 5900, status: "on_sale" }
    ],
    app_commerce_orders: [
      { customer_id: "demo-customer-a", order_no: "SY202605160001", pay_status: "paid", total_cents: 12900 },
      { customer_id: "demo-customer-b", order_no: "SY202605160002", pay_status: "refunding", total_cents: 5900 }
    ],
    app_commissions: [
      { promoter_id: "demo-promoter-a", order_id: "demo-order-a", amount_cents: 1290, settled: false },
      { promoter_id: "demo-promoter-b", order_id: "demo-order-b", amount_cents: 590, settled: true }
    ]
  },
  "企业工单": {
    app_companies: [
      { name: "华东制造客户", industry: "制造业", owner_name: "客户成功A", metadata: { region: "华东" } },
      { name: "连锁零售客户", industry: "零售", owner_name: "客户成功B", metadata: { stores: 36 } }
    ],
    app_tickets: [
      { company_id: "demo-company-a", title: "对接企业微信通知", priority: "high", status: "processing" },
      { company_id: "demo-company-b", title: "导出月度对账数据", priority: "medium", status: "open" }
    ],
    app_ticket_comments: [
      { ticket_id: "demo-ticket-a", author_name: "实施顾问", body: "已确认客户网关地址，等待联调。", internal: false },
      { ticket_id: "demo-ticket-b", author_name: "工程师", body: "需要确认字段口径。", internal: true }
    ],
    app_sla_events: [
      { ticket_id: "demo-ticket-a", deadline_at: "2026-05-18T09:00:00.000Z", resolved_at: null, breached: false },
      { ticket_id: "demo-ticket-b", deadline_at: "2026-05-20T09:00:00.000Z", resolved_at: null, breached: false }
    ]
  },
  "知识库助手": {
    app_knowledge_docs: [
      { title: "售后政策", source_url: "https://example.com/policy", status: "indexed", metadata: { owner: "客服部" } },
      { title: "产品安装指南", source_url: "https://example.com/install", status: "draft", metadata: { owner: "交付部" } }
    ],
    app_knowledge_chunks: [
      { doc_id: "demo-doc-a", chunk_index: 1, content: "7 天内可申请无理由售后。", embedding_ref: "vec_demo_001" },
      { doc_id: "demo-doc-b", chunk_index: 1, content: "安装前请确认设备编号和门店编码。", embedding_ref: "vec_demo_002" }
    ],
    app_ai_questions: [
      { customer_id: "demo-customer-a", question: "怎么申请售后？", answer: "请在订单页提交售后申请。", feedback_score: 5 },
      { customer_id: "demo-customer-b", question: "设备怎么安装？", answer: "请参考安装指南第一步。", feedback_score: 4 }
    ],
    app_handoffs: [
      { question_id: "demo-question-a", assignee: "人工客服A", status: "closed", reason: "客户要求人工确认" },
      { question_id: "demo-question-b", assignee: "实施顾问B", status: "open", reason: "涉及现场安装" }
    ]
  }
};

const aiStaff = [
  {
    role: "Engineering Lead",
    owner: "Forge",
    status: "active",
    focus: "Backend, SDK, Dashboard, verification, and commits"
  },
  {
    role: "Product Operator",
    owner: "AI Staff",
    status: "queued",
    focus: "China-market packaging, launch checklist, and customer workflow"
  },
  {
    role: "Reliability Operator",
    owner: "AI Staff",
    status: "queued",
    focus: "Runtime posture, delivery safety, smoke tests, and handover notes"
  },
  {
    role: "Growth Operator",
    owner: "AI Staff",
    status: "queued",
    focus: "Docs, content calendar, community tasks, and onboarding copy"
  }
];

const aiExecutionQueue = [
  {
    label: "Build runnable V0 backend loop",
    status: "done",
    detail: "Projects, API keys, Auth, Database, Storage, SDK, and Dashboard are in place."
  },
  {
    label: "Harden Auth delivery for China-market integration",
    status: "done",
    detail: "Signed webhook delivery supports customer notification gateways."
  },
  {
    label: "Add operator control surface",
    status: "running",
    detail: "Expose AI staff roles, execution queue, automation mode, and human decision gates."
  },
  {
    label: "Run Docker Compose end-to-end",
    status: "blocked",
    detail: "Waiting for Docker on this machine or a Docker-capable host."
  },
  {
    label: "Connect first real delivery provider",
    status: "blocked",
    detail: "Needs cloud account, sender approval, SMS signature, or email credentials."
  }
];

const aiDecisionGates = [
  "Cloud provider account and paid service choices",
  "Domain, ICP, email sender, and SMS signature approvals",
  "Production secrets, API keys, and customer data access",
  "Public pricing, launch promises, and legal/compliance wording"
];

export function App() {
  const [platformSession, setPlatformSession] = useState<PlatformSession | null>(() => {
    const stored = localStorage.getItem(platformSessionStorageKey);
    if (!stored) {
      return null;
    }

    try {
      return JSON.parse(stored) as PlatformSession;
    } catch {
      localStorage.removeItem(platformSessionStorageKey);
      return null;
    }
  });
  const [platformEmail, setPlatformEmail] = useState("");
  const [platformPassword, setPlatformPassword] = useState("");
  const [signupEmail, setSignupEmail] = useState("");
  const [signupPassword, setSignupPassword] = useState("");
  const [adminAccountEmail, setAdminAccountEmail] = useState("");
  const [adminAccountPassword, setAdminAccountPassword] = useState("");
  const [adminAccountPlan, setAdminAccountPlan] = useState<"free" | "paid" | "private" | "enterprise">("free");
  const isInternalOperator = platformSession?.account.role === "admin";
  const visibleNavItems = navItems.filter((item) => item.audience !== "internal" || isInternalOperator);
  const publicClient = useMemo(
    () =>
      platformSession?.accessToken
        ? createClient({ baseUrl: apiUrl, platformToken: platformSession.accessToken })
        : createClient({ baseUrl: apiUrl }),
    [platformSession?.accessToken]
  );
  const [activePanel, setActivePanel] = useState<Panel>("overview");
  const [firstRunGuideDismissed, setFirstRunGuideDismissed] = useState(
    () => localStorage.getItem(firstRunGuideStorageKey) === "true"
  );
  const [projects, setProjects] = useState<LingBaseProject[]>([]);
  const [selectedProjectId, setSelectedProjectId] = useState("");
  const [projectName, setProjectName] = useState("小程序会员系统");
  const [apiKeyInput, setApiKeyInput] = useState("");
  const [apiKeys, setApiKeys] = useState<ProjectApiKey[]>([]);
  const [newApiKey, setNewApiKey] = useState<CreatedProjectApiKey | null>(null);
  const [keyStatus, setKeyStatus] = useState("还没有验证 API 密钥。");
  const [authUsers, setAuthUsers] = useState<AuthUser[]>([]);
  const [authAuditLogs, setAuthAuditLogs] = useState<AuthAuditLog[]>([]);
  const [authEmail, setAuthEmail] = useState("demo@lingbase.local");
  const [authPassword, setAuthPassword] = useState("lingbase123");
  const [authResetToken, setAuthResetToken] = useState("");
  const [authVerificationToken, setAuthVerificationToken] = useState("");
  const [authNewPassword, setAuthNewPassword] = useState("lingbase456");
  const [authPhoneNumber, setAuthPhoneNumber] = useState("13800000000");
  const [authPhoneCode, setAuthPhoneCode] = useState("");
  const [authSession, setAuthSession] = useState<AuthSession | null>(null);
  const [authConfig, setAuthConfig] = useState<ProjectAuthConfig | null>(null);
  const [authEmailPasswordEnabled, setAuthEmailPasswordEnabled] = useState(true);
  const [authSignUpEnabled, setAuthSignUpEnabled] = useState(true);
  const [authSessionTtlSeconds, setAuthSessionTtlSeconds] = useState(60 * 60 * 24 * 7);
  const [authMaxActiveSessionsPerUser, setAuthMaxActiveSessionsPerUser] = useState(5);
  const [tables, setTables] = useState<AppTable[]>([]);
  const [todoTitle, setTodoTitle] = useState("上线会员积分功能");
  const [previewTableName, setPreviewTableName] = useState("app_todos");
  const [previewRows, setPreviewRows] = useState<unknown[]>([]);
  const [buckets, setBuckets] = useState<StorageBucket[]>([]);
  const [objects, setObjects] = useState<StorageObject[]>([]);
  const [bucketName, setBucketName] = useState("avatars");
  const [objectPath, setObjectPath] = useState("users/u1/avatar.png");
  const [uploadUrl, setUploadUrl] = useState("");
  const [uploadHeaders, setUploadHeaders] = useState<Record<string, string>>({});
  const [downloadUrl, setDownloadUrl] = useState("");
  const [appIdea, setAppIdea] = useState("给一个本地生活门店做会员小程序，需要用户、套餐、订单、积分和优惠券");
  const [schemaPrompt, setSchemaPrompt] = useState("");
  const [aiPrompt, setAiPrompt] = useState("用一句话总结这个客户项目，并给出一个下一步建议。");
  const [aiResponse, setAiResponse] = useState("");
  const [aiUsageSummary, setAiUsageSummary] = useState<AiRelayUsageSummary | null>(null);
  const [selectedForgeStarterId, setSelectedForgeStarterId] = useState(forgeStarters[0]?.id ?? "member-portal");
  const [forgeFeatureBrief, setForgeFeatureBrief] = useState(forgeStarters[0]?.defaultBrief ?? "");
  const [forgeChatDraft, setForgeChatDraft] = useState(forgeStarters[0]?.defaultBrief ?? "");
  const [forgeChatMessages, setForgeChatMessages] = useState<ForgeChatMessage[]>([
    {
      role: "assistant",
      content: "你直接说想做什么页面，我会先拆需求，再生成页面方案、服务端代理、前端骨架和验收清单。"
    },
    {
      role: "user",
      content: forgeStarters[0]?.defaultBrief ?? ""
    }
  ]);
  const [forgeFailureLog, setForgeFailureLog] = useState("");
  const [latestForgeRun, setLatestForgeRun] = useState<ForgeRun | null>(null);
  const [latestForgeSandboxRun, setLatestForgeSandboxRun] = useState<ForgeSandboxRun | null>(null);
  const [latestForgeApplyResult, setLatestForgeApplyResult] = useState<ForgeSandboxApplyResult | null>(null);
  const [forgeApplyHistory, setForgeApplyHistory] = useState<ForgeSandboxApplyResult[]>([]);
  const [forgeRepositoryTree, setForgeRepositoryTree] = useState<ForgeRepositoryTreeResponse | null>(null);
  const [forgeRepositoryFile, setForgeRepositoryFile] = useState<ForgeRepositoryFileResponse | null>(null);
  const [forgeRepositoryBrowserStatus, setForgeRepositoryBrowserStatus] = useState("登录后可读取项目文件。");
  const [forgeRunHistory, setForgeRunHistory] = useState<ForgeRunHistoryEntry[]>(() => {
    const stored =
      localStorage.getItem(forgeRunHistoryStorageKey) ??
      localStorage.getItem(legacyCodexRunHistoryStorageKey);
    if (!stored) {
      return [];
    }

    try {
      const parsed = JSON.parse(stored) as ForgeRunHistoryEntry[];
      return Array.isArray(parsed) ? parsed.slice(0, 12) : [];
    } catch {
      localStorage.removeItem(forgeRunHistoryStorageKey);
      localStorage.removeItem(legacyCodexRunHistoryStorageKey);
      return [];
    }
  });
  const [selectedTemplateTitle, setSelectedTemplateTitle] = useState(chinaAppTemplates[0]?.title ?? "");
  const [guidedTableName, setGuidedTableName] = useState("");
  const [status, setStatus] = useState("正在连接 Basevora 服务...");
  const [runtimeStatus, setRuntimeStatus] = useState<RuntimeStatusResponse | null>(null);
  const [automationStatus, setAutomationStatus] = useState<AutomationStatusResponse | null>(null);
  const [billingPackages, setBillingPackages] = useState<BillingPackage[]>([]);
  const [selectedBillingPackageId, setSelectedBillingPackageId] = useState("team_trial_30d");
  const [billingOrders, setBillingOrders] = useState<BillingOrder[]>([]);
  const [latestBillingCheckout, setLatestBillingCheckout] = useState<BillingCheckout | null>(null);
  const [pilotLeads, setPilotLeads] = useState<PilotLead[]>([]);
  const [notice, setNotice] = useState("");
  const [noticeTone, setNoticeTone] = useState<NoticeTone>("info");
  const [diagnosticChecks, setDiagnosticChecks] = useState<DiagnosticCheck[]>([]);
  const [busy, setBusy] = useState("");

  const selectedProject = projects.find((project) => project.id === selectedProjectId);
  const hasProject = Boolean(selectedProjectId);
  const hasRuntimeKey = Boolean(apiKeyInput || newApiKey?.rawKey);
  const authedClient = useMemo(
    () => createClient({ baseUrl: apiUrl, apiKey: apiKeyInput || newApiKey?.rawKey }),
    [apiKeyInput, newApiKey]
  );

  function showNotice(message: string, tone: NoticeTone = "info") {
    setNotice(message);
    setNoticeTone(tone);
  }

  function dismissFirstRunGuide() {
    localStorage.setItem(firstRunGuideStorageKey, "true");
    setFirstRunGuideDismissed(true);
    showNotice("已收起新手引导。需要时可以从“新手教程”重新查看完整路径。", "info");
  }

  function getErrorMessage(error: unknown, fallback: string) {
    if (error instanceof Error && error.message) {
      if (error.message.includes("Failed to fetch")) {
        return `${fallback} 没有连接到 Basevora API，请刷新页面后重试；如果仍失败，请联系管理员检查 API 网关。`;
      }

      if (error.message.includes("Load failed")) {
        return `${fallback} Basevora API 请求没有完成，请刷新页面后重试。`;
      }

      return `${fallback} ${error.message}`;
    }

    return fallback;
  }

  async function runAction(options: {
    busyMessage: string;
    successMessage?: string;
    errorMessage: string;
    action: () => Promise<void>;
  }) {
    setBusy(options.busyMessage);
    setNotice("");

    try {
      await options.action();
      if (options.successMessage) {
        showNotice(options.successMessage, "success");
      }
      return true;
    } catch (error) {
      showNotice(getErrorMessage(error, options.errorMessage), "error");
      return false;
    } finally {
      setBusy("");
    }
  }

  function errorSummary(error: unknown) {
    if (error instanceof Error && error.message) {
      if (error.message.includes("Failed to fetch")) {
        return "浏览器没有连接到 Basevora API。";
      }

      return error.message.slice(0, 160);
    }

    return "请求没有完成。";
  }

  async function handleRunConnectionDiagnostics() {
    setBusy("正在诊断连接...");
    setNotice("");

    const checks: DiagnosticCheck[] = [];

    try {
      const health = await createClient({ baseUrl: apiUrl }).health();
      checks.push({
        label: "API 网关",
        status: "passed",
        detail: `已连接 ${health.service} ${health.version}`,
        nextAction: "API 入口正常。"
      });
    } catch (error) {
      checks.push({
        label: "API 网关",
        status: "failed",
        detail: errorSummary(error),
        nextAction: "强刷页面后重试；如果仍失败，请管理员检查 Nginx 到 API 的转发。"
      });
    }

    try {
      const runtime = await createClient({ baseUrl: apiUrl }).runtimeStatus();
      checks.push({
        label: "运行配置",
        status: runtime.warnings.length === 0 ? "passed" : "warning",
        detail: runtime.warnings.length === 0 ? "生产运行配置可读取。" : `有 ${runtime.warnings.length} 条运行提醒。`,
        nextAction: runtime.warnings.length === 0 ? "继续检查项目服务。" : "管理员登录后查看运行提醒。"
      });
    } catch (error) {
      checks.push({
        label: "运行配置",
        status: "failed",
        detail: errorSummary(error),
        nextAction: "如果 API 网关正常但这里失败，请管理员检查 runtime status 接口。"
      });
    }

    try {
      const nextProjects = await publicClient.listProjects();
      checks.push({
        label: "项目服务",
        status: "passed",
        detail: `项目服务可用，当前可见 ${nextProjects.length} 个项目。`,
        nextAction: "可以创建或选择项目。"
      });
    } catch (error) {
      checks.push({
        label: "项目服务",
        status: "failed",
        detail: errorSummary(error),
        nextAction: "请确认已登录控制台；如果仍失败，请管理员检查项目 API 权限和网关配置。"
      });
    }

    checks.push({
      label: "登录状态",
      status: platformSession ? "passed" : "warning",
      detail: platformSession ? `已登录 ${platformSession.account.email}` : "当前没有平台账号登录，会受邀请制和控制台权限限制。",
      nextAction: platformSession ? "可继续操作当前账号权限内的项目。" : "请使用已分配的平台账号登录。"
    });

    setDiagnosticChecks(checks);
    setBusy("");

    const failedCount = checks.filter((check) => check.status === "failed").length;
    showNotice(failedCount === 0 ? "连接诊断完成，未发现阻塞项。" : `连接诊断完成，有 ${failedCount} 个阻塞项。`, failedCount === 0 ? "success" : "error");
  }

  async function refreshProjects() {
    if (!platformSession) {
      setProjects([]);
      setSelectedProjectId("");
      return;
    }

    try {
      const nextProjects = await publicClient.listProjects();
      setProjects(nextProjects);
      setSelectedProjectId((current) => current || nextProjects[0]?.id || "");
      setNotice("");
    } catch {
      showNotice("暂时没有连接到 Basevora 项目服务，请刷新页面或稍后再试。", "error");
    }
  }

  async function refreshProjectData(projectId = selectedProjectId) {
    if (!projectId) {
      return;
    }

    try {
      const keys = await publicClient.listApiKeys(projectId);
      setApiKeys(keys);
    } catch {
      setApiKeys([]);
    }

    const canListControlPlaneAuthUsers = runtimeStatus ? !runtimeStatus.controlPlane.tokenConfigured : false;
    if (!canListControlPlaneAuthUsers) {
      setAuthUsers([]);
      return;
    }

    try {
      const users = await publicClient.listAuthUsers(projectId);
      setAuthUsers(users);
    } catch {
      setAuthUsers([]);
    }
  }

  async function refreshStorageData() {
    if (!selectedProjectId || !apiKeyInput && !newApiKey?.rawKey) {
      return;
    }

    try {
      const nextBuckets = await authedClient.listBuckets(selectedProjectId);
      setBuckets(nextBuckets);
      const activeBucketName = bucketName || nextBuckets[0]?.name;
      if (activeBucketName) {
        setObjects(await authedClient.listObjects(selectedProjectId, activeBucketName));
      }
    } catch {
      showNotice("文件上传需要先验证项目密钥。", "error");
    }
  }

  async function refreshDatabaseData(tableName = previewTableName) {
    if (!selectedProjectId || !apiKeyInput && !newApiKey?.rawKey) {
      return;
    }

    try {
      const nextTables = await authedClient.listTables(selectedProjectId);
      setTables(nextTables);

      const requestedTable = tableName || guidedTableName || "app_todos";
      const tableToPreview = nextTables.some((table) => table.tableName === requestedTable)
        ? requestedTable
        : nextTables.find((table) => table.tableName === guidedTableName)?.tableName || nextTables[0]?.tableName || "";
      setPreviewTableName(tableToPreview);

      if (!tableToPreview) {
        setPreviewRows([]);
        return;
      }

      setPreviewRows(await authedClient.from(selectedProjectId, tableToPreview).select({ limit: 20 }));
    } catch {
      showNotice("数据表需要先验证项目 API 密钥，并选择可读取的数据表。", "error");
      setPreviewRows([]);
    }
  }

  async function refreshAuthConfigData() {
    if (!selectedProjectId || !apiKeyInput && !newApiKey?.rawKey) {
      return;
    }

    try {
      const nextConfig = await authedClient.getAuthConfig(selectedProjectId);
      setAuthConfig(nextConfig);
      setAuthEmailPasswordEnabled(nextConfig.emailPasswordEnabled);
      setAuthSignUpEnabled(nextConfig.signUpEnabled);
      setAuthSessionTtlSeconds(nextConfig.sessionTtlSeconds);
      setAuthMaxActiveSessionsPerUser(nextConfig.maxActiveSessionsPerUser);
    } catch {
      showNotice("用户登录配置需要先验证项目密钥。", "error");
    }
  }

  async function refreshAuthAuditLogs() {
    if (!selectedProjectId || !apiKeyInput && !newApiKey?.rawKey) {
      return;
    }

    try {
      setAuthAuditLogs(await authedClient.listAuthAuditLogs(selectedProjectId, 20));
    } catch {
      showNotice("认证审计日志需要先验证项目 API 密钥。", "error");
    }
  }

  async function refreshBillingData() {
    try {
      setBillingPackages(await publicClient.listBillingPackages());
    } catch {
      setBillingPackages([]);
    }

    if (!platformSession && !isInternalOperator) {
      setBillingOrders([]);
      return;
    }

    try {
      setBillingOrders(await publicClient.listBillingOrders(20));
    } catch {
      setBillingOrders([]);
    }
  }

  async function refreshPilotLeads() {
    try {
      setPilotLeads(await publicClient.listPilotLeads(50));
    } catch {
      setPilotLeads([]);
    }
  }

  async function refreshForgeRunHistory() {
    try {
      const clientWithForgeRead = publicClient as typeof publicClient & {
        getForgeRun?: (runId: string) => Promise<ForgeRun>;
      };
      const summaries = await publicClient.listForgeRuns(12);
      if (summaries.length === 0) {
        return;
      }

      const readForgeRun = (runId: string) =>
        typeof clientWithForgeRead.getForgeRun === "function"
          ? clientWithForgeRead.getForgeRun(runId)
          : publicClient
            .request<{ data: ForgeRun }>(`/v0/forge/runs/${encodeURIComponent(runId)}`)
            .then((response) => response.data);
      const runs = await Promise.all(
        summaries.map((summary) => readForgeRun(summary.id).catch(() => null))
      );
      const serverEntries = runs.flatMap((run) => {
        if (!run) {
          return [];
        }

        const existingEntry = forgeRunHistory.find((entry) => entry.run.id === run.id);
        const starter = existingEntry
          ? { id: existingEntry.starterId, title: existingEntry.starterTitle }
          : inferForgeStarter(run);
        return [
          {
            run,
            starterId: starter.id,
            starterTitle: starter.title,
            failureLog: existingEntry?.failureLog,
            savedAt: existingEntry?.savedAt ?? run.createdAt
          }
        ];
      });

      if (serverEntries.length === 0) {
        return;
      }

      const serverRunIds = new Set(serverEntries.map((entry) => entry.run.id));
      const localOnlyEntries = forgeRunHistory.filter((entry) => !serverRunIds.has(entry.run.id));
      persistForgeRunHistory([...serverEntries, ...localOnlyEntries]);
    } catch (error) {
      console.warn("Forge run history sync failed; using local browser history.", error);
    }
  }

  async function loadForgeRepositoryTree(path = "") {
    if (!platformSession) {
      setForgeRepositoryBrowserStatus("请先登录账号，再读取项目文件。");
      return;
    }

    try {
      setForgeRepositoryBrowserStatus(path ? `正在读取 ${path}...` : "正在读取项目文件...");
      const query = path ? `?path=${encodeURIComponent(path)}` : "";
      const response = await publicClient.request<{ data: ForgeRepositoryTreeResponse }>(`/v0/forge/repository/tree${query}`);
      setForgeRepositoryTree(response.data);
      setForgeRepositoryBrowserStatus(response.data.entries.length > 0 ? "项目文件已读取，可以点文件查看代码。" : "当前目录没有可读取的代码文件。");
    } catch {
      setForgeRepositoryBrowserStatus("项目文件读取失败，请确认账号权限和服务配置。");
    }
  }

  async function openForgeRepositoryFile(path: string) {
    if (!platformSession) {
      setForgeRepositoryBrowserStatus("请先登录账号，再读取代码文件。");
      return;
    }

    try {
      setForgeRepositoryBrowserStatus(`正在打开 ${path}...`);
      const response = await publicClient.request<{ data: ForgeRepositoryFileResponse }>(
        `/v0/forge/repository/file?path=${encodeURIComponent(path)}`
      );
      setForgeRepositoryFile(response.data);
      setForgeRepositoryBrowserStatus(response.data.truncated ? "文件较大，已读取前半部分用于审阅。" : "代码文件已载入编辑区。");
    } catch {
      setForgeRepositoryBrowserStatus("代码文件读取失败，可能超出允许路径或不是可读取文本文件。");
    }
  }

  useEffect(() => {
    publicClient
      .health()
      .then(async () => {
        setStatus("Basevora 服务已连接");
        setRuntimeStatus(await publicClient.runtimeStatus());
        if (isInternalOperator) {
          setAutomationStatus(await publicClient.automationStatus());
          await refreshPilotLeads();
        } else {
          setAutomationStatus(null);
          setPilotLeads([]);
        }
        if (platformSession) {
          await refreshForgeRunHistory();
          await refreshBillingData();
          await refreshProjects();
        } else {
          setProjects([]);
          setSelectedProjectId("");
          setBillingPackages([]);
          setBillingOrders([]);
          setForgeRunHistory([]);
        }
      })
      .catch(() => {
        setStatus("Basevora 服务暂时不可达，请刷新页面或联系负责人。");
      });
  }, [publicClient, isInternalOperator]);

  useEffect(() => {
    void refreshProjectData();
  }, [selectedProjectId]);

  useEffect(() => {
    if (!isInternalOperator && (activePanel === "leads" || activePanel === "control")) {
      setActivePanel("overview");
    }
  }, [activePanel, isInternalOperator]);

  useEffect(() => {
    if (platformSession && activePanel === "forge") {
      void refreshForgeRunHistory();
      void loadForgeRepositoryTree(forgeRepositoryTree?.path ?? "");
    }
  }, [activePanel, platformSession, publicClient]);

  async function handleCreateProject(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    await runAction({
      busyMessage: "正在创建项目...",
      successMessage: "项目已创建，默认 API 密钥可以复制。",
      errorMessage: "创建项目失败。",
      action: async () => {
        const project = await publicClient.createProject({ name: projectName, region: "local" });
        const key = await publicClient.createApiKey(project.id, { name: "Default server key" });
        setNewApiKey(key);
        setApiKeyInput(key.rawKey);
        setSelectedProjectId(project.id);
        setProjectName("");
        await refreshProjects();
        await refreshProjectData(project.id);
      }
    });
  }

  async function handlePlatformSignIn(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    await runAction({
      busyMessage: "正在登录 Basevora...",
      successMessage: "平台账号已登录。",
      errorMessage: "平台账号登录失败。",
      action: async () => {
        const session = await createClient({ baseUrl: apiUrl }).signInPlatformAccount({
          email: platformEmail,
          password: platformPassword
        });
        localStorage.setItem(platformSessionStorageKey, JSON.stringify(session));
        setPlatformSession(session);
        setPlatformPassword("");
        const platformClient = createClient({ baseUrl: apiUrl, platformToken: session.accessToken });
        const nextProjects = await platformClient.listProjects();
        setProjects(nextProjects);
        setSelectedProjectId(nextProjects[0]?.id ?? "");
        setBillingOrders(await platformClient.listBillingOrders(20));
      }
    });
  }

  async function handlePublicPlatformSignup(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!runtimeStatus?.platform.publicSignupEnabled) {
      showNotice("账号创建暂未开放。请使用负责人分配的账号登录。", "info");
      return;
    }

    await runAction({
      busyMessage: "正在创建商用账号...",
      successMessage: "账号已创建，已自动进入项目工作台。",
      errorMessage: "商用账号创建失败。",
      action: async () => {
        const client = createClient({ baseUrl: apiUrl });
        await client.signUpPlatformAccount({
          email: signupEmail,
          password: signupPassword
        });
        const session = await client.signInPlatformAccount({
          email: signupEmail,
          password: signupPassword
        });
        localStorage.setItem(platformSessionStorageKey, JSON.stringify(session));
        setPlatformSession(session);
        const platformClient = createClient({ baseUrl: apiUrl, platformToken: session.accessToken });
        const nextProjects = await platformClient.listProjects();
        setProjects(nextProjects);
        setSelectedProjectId(nextProjects[0]?.id ?? "");
        setBillingOrders(await platformClient.listBillingOrders(20));
        setPlatformEmail("");
        setPlatformPassword("");
        setSignupEmail("");
        setSignupPassword("");
      }
    });
  }

  function handlePlatformSignOut() {
    localStorage.removeItem(platformSessionStorageKey);
    setPlatformSession(null);
    setProjects([]);
    setSelectedProjectId("");
    setNewApiKey(null);
    setApiKeyInput("");
    setBillingOrders([]);
    setLatestBillingCheckout(null);
    showNotice("已退出平台账号。", "info");
  }

  async function handleCreatePlatformAccount(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!isInternalOperator) {
      showNotice("只有内部操作员可以创建平台账号。", "error");
      return;
    }

    await runAction({
      busyMessage: "正在创建平台账号...",
      successMessage: "平台账号已创建，用户现在可以登录。",
      errorMessage: "平台账号创建失败。",
      action: async () => {
        await createClient({ baseUrl: apiUrl }).createPlatformAccount({
          email: adminAccountEmail,
          password: adminAccountPassword,
          plan: adminAccountPlan
        });
        setAdminAccountEmail("");
        setAdminAccountPassword("");
        setAdminAccountPlan("free");
      }
    });
  }

  async function handleCreateKey(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedProjectId) {
      showNotice("请先创建或选择一个项目。", "info");
      return;
    }

    await runAction({
      busyMessage: "正在创建 API 密钥...",
      successMessage: "API 密钥已创建，请立即复制原始密钥。",
      errorMessage: "API 密钥创建失败。",
      action: async () => {
        const key = await publicClient.createApiKey(selectedProjectId, { name: "Dashboard key" });
        setNewApiKey(key);
        setApiKeyInput(key.rawKey);
        await refreshProjectData();
      }
    });
  }

  async function handleCreateBillingCheckout(
    packageId: string,
    provider: BillingPaymentProvider,
    options: BillingCheckoutOptions = {}
  ) {
    if (!platformSession && !isInternalOperator) {
      showNotice("请先登录平台账号，再生成付款链接。", "info");
      setActivePanel("billingGoal");
      return;
    }

    await runAction({
      busyMessage: "正在生成付款链接...",
      successMessage: "付款链接已生成，订单已进入待支付。",
      errorMessage: "付款链接生成失败。",
      action: async () => {
        const checkout = await publicClient.createBillingCheckout({ packageId, provider });
        setLatestBillingCheckout(checkout);
        setBillingOrders(await publicClient.listBillingOrders(20));

        if (options.openPaymentPage !== false && checkout.payment.paymentUrl) {
          window.open(checkout.payment.paymentUrl, "_blank", "noopener,noreferrer");
        }
      }
    });
  }

  async function handleRefreshBillingOrders() {
    await runAction({
      busyMessage: "正在刷新账单订单...",
      successMessage: "账单订单已刷新。",
      errorMessage: "账单订单刷新失败。",
      action: refreshBillingData
    });
  }

  async function handleRefreshPilotLeads() {
    await runAction({
      busyMessage: "正在刷新客户跟进...",
      successMessage: "客户跟进已刷新。",
      errorMessage: "客户跟进刷新失败。",
      action: refreshPilotLeads
    });
  }

  async function handleUpdatePilotLead(leadId: string, input: { status?: PilotLeadStatus; score?: number; notes?: string }) {
    await runAction({
      busyMessage: "正在更新线索...",
      successMessage: "线索状态已更新。",
      errorMessage: "线索更新失败。",
      action: async () => {
        const updated = await publicClient.updatePilotLead(leadId, input);
        setPilotLeads((current) =>
          current.map((lead) => (lead.id === updated.id ? updated : lead))
        );
      }
    });
  }

  function handlePrepareLeadOnboarding(lead: PilotLead) {
    const contactEmail = lead.contact.match(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i)?.[0] ?? "";
    const projectLabel = lead.company || lead.name || lead.projectType || "客户商用项目";
    const safeProjectName = `${projectLabel} 商用`.slice(0, 32);
    const temporaryPassword = `Basevora${Math.floor(100000 + Math.random() * 900000)}`;

    if (contactEmail) {
      setAdminAccountEmail(contactEmail);
    }
    setAdminAccountPassword(temporaryPassword);
    setAdminAccountPlan("paid");
    setProjectName(safeProjectName);
    setActivePanel("quickstart");
    showNotice(
      contactEmail
        ? "已预填客户账号、临时密码和项目名。先创建平台账号，再创建项目和项目密钥。"
        : "已预填临时密码和项目名。客户联系方式里没有邮箱，请先补邮箱再创建平台账号。",
      "success"
    );
  }

  async function handleVerifyKey() {
    if (!selectedProjectId) {
      showNotice("请先创建或选择一个项目。", "info");
      return;
    }

    if (!hasRuntimeKey) {
      showNotice("请先粘贴或创建一个原始 API 密钥。", "info");
      return;
    }

    setKeyStatus("正在验证 API 密钥...");
    const verified = await runAction({
      busyMessage: "正在验证 API 密钥...",
      successMessage: "API 密钥已通过当前项目验证。",
      errorMessage: "API 密钥验证失败。",
      action: async () => {
        await authedClient.verifyProjectApiKey(selectedProjectId);
        setKeyStatus("API 密钥已通过当前项目验证。");
      }
    });
    if (!verified) {
      setKeyStatus("API 密钥验证失败。");
    }
  }

  async function handleSignUp(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedProjectId) {
      showNotice("请先创建或选择一个项目。", "info");
      return;
    }

    await runAction({
      busyMessage: "正在创建认证用户...",
      successMessage: "认证用户已创建并登录。",
      errorMessage: "注册失败。",
      action: async () => {
        const session = await publicClient.signUp(selectedProjectId, {
          email: authEmail,
          password: authPassword
        });
        setAuthSession(session);
        await refreshProjectData();
        await refreshAuthAuditLogs();
      }
    });
  }

  async function handleSignIn() {
    if (!selectedProjectId) {
      showNotice("请先创建或选择一个项目。", "info");
      return;
    }

    await runAction({
      busyMessage: "正在登录...",
      successMessage: "已登录，会话 token 已生成。",
      errorMessage: "登录失败。",
      action: async () => {
        const session = await publicClient.signIn(selectedProjectId, {
          email: authEmail,
          password: authPassword
        });
        setAuthSession(session);
        await refreshAuthAuditLogs();
      }
    });
  }

  async function handleRequestPhoneCode() {
    if (!selectedProjectId) {
      showNotice("请先创建或选择一个项目。", "info");
      return;
    }

    await runAction({
      busyMessage: "正在请求短信验证码...",
      successMessage: "短信验证码已发送。",
      errorMessage: "短信验证码请求失败。",
      action: async () => {
        const verification = await publicClient.requestPhoneVerification(selectedProjectId, {
          phoneNumber: authPhoneNumber
        });
        setAuthPhoneCode(verification.verificationCode ?? "");
        if (!verification.verificationCode) {
          showNotice("短信验证码请求已发送，请检查已配置的短信通道。", "info");
        }
        await refreshAuthAuditLogs();
      }
    });
  }

  async function handleConfirmPhoneCode() {
    if (!selectedProjectId) {
      showNotice("请先创建或选择一个项目。", "info");
      return;
    }
    if (!authPhoneCode) {
      showNotice("请先请求短信验证码。", "info");
      return;
    }

    await runAction({
      busyMessage: "正在确认短信验证码...",
      successMessage: "手机号已验证并登录。",
      errorMessage: "短信验证码确认失败。",
      action: async () => {
        const session = await publicClient.confirmPhoneVerification(selectedProjectId, {
          phoneNumber: authPhoneNumber,
          code: authPhoneCode
        });
        setAuthSession(session);
        setAuthPhoneCode("");
        await refreshProjectData(selectedProjectId);
        await refreshAuthAuditLogs();
      }
    });
  }

  async function handleRefreshSession() {
    if (!selectedProjectId || !authSession) {
      showNotice("请先注册或登录后再刷新会话。", "info");
      return;
    }
    await runAction({
      busyMessage: "正在刷新会话...",
      successMessage: "会话已刷新。",
      errorMessage: "会话刷新失败。",
      action: async () => {
        setAuthSession(await publicClient.refreshSession(selectedProjectId, {
          refreshToken: authSession.refreshToken
        }));
        await refreshAuthAuditLogs();
      }
    });
  }

  async function handleRequestPasswordReset() {
    if (!selectedProjectId) {
      showNotice("请先创建或选择一个项目。", "info");
      return;
    }

    await runAction({
      busyMessage: "正在请求密码重置...",
      successMessage: "密码重置验证码已创建。",
      errorMessage: "密码重置请求失败。",
      action: async () => {
        const reset = await publicClient.requestPasswordReset(selectedProjectId, {
          email: authEmail
        });
        setAuthResetToken(reset.resetToken ?? "");
        if (!reset.resetToken) {
          showNotice("密码重置请求已发送。生产环境不会返回测试 token，请检查邮件或通知通道。", "info");
        }
        await refreshAuthAuditLogs();
      }
    });
  }

  async function handleConfirmPasswordReset() {
    if (!selectedProjectId) {
      showNotice("请先创建或选择一个项目。", "info");
      return;
    }
    if (!authResetToken) {
      showNotice("请先请求密码重置验证码。", "info");
      return;
    }

    await runAction({
      busyMessage: "正在确认密码重置...",
      successMessage: "密码已重置，请使用新密码登录。",
      errorMessage: "密码重置确认失败。",
      action: async () => {
        await publicClient.confirmPasswordReset(selectedProjectId, {
          resetToken: authResetToken,
          password: authNewPassword
        });
        setAuthPassword(authNewPassword);
        setAuthResetToken("");
        setAuthSession(null);
        await refreshAuthAuditLogs();
      }
    });
  }

  async function handleRequestEmailVerification() {
    if (!selectedProjectId) {
      showNotice("请先创建或选择一个项目。", "info");
      return;
    }

    await runAction({
      busyMessage: "正在请求邮箱验证码...",
      successMessage: "邮箱验证码已创建。",
      errorMessage: "邮箱验证码请求失败。",
      action: async () => {
        const verification = await publicClient.requestEmailVerification(selectedProjectId, {
          email: authEmail
        });
        setAuthVerificationToken(verification.verificationToken ?? "");
        if (!verification.verificationToken) {
          showNotice("邮箱验证请求已发送。生产环境不会返回测试 token，请检查邮件或通知通道。", "info");
        }
        await refreshAuthAuditLogs();
      }
    });
  }

  async function handleConfirmEmailVerification() {
    if (!selectedProjectId) {
      showNotice("请先创建或选择一个项目。", "info");
      return;
    }
    if (!authVerificationToken) {
      showNotice("请先请求邮箱验证码。", "info");
      return;
    }

    await runAction({
      busyMessage: "正在确认邮箱验证码...",
      successMessage: "邮箱已验证。",
      errorMessage: "邮箱验证码确认失败。",
      action: async () => {
        await publicClient.confirmEmailVerification(selectedProjectId, {
          verificationToken: authVerificationToken
        });
        setAuthVerificationToken("");
        await refreshProjectData(selectedProjectId);
        await refreshAuthAuditLogs();
      }
    });
  }

  async function handleSaveAuthConfig(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedProjectId) {
      showNotice("请先创建或选择一个项目。", "info");
      return;
    }
    if (!hasRuntimeKey) {
      showNotice("保存认证配置前，请先验证项目 API 密钥。", "info");
      return;
    }

    await runAction({
      busyMessage: "正在保存认证配置...",
      successMessage: "认证配置已保存。",
      errorMessage: "认证配置保存失败。",
      action: async () => {
        const nextConfig = await authedClient.updateAuthConfig(selectedProjectId, {
          emailPasswordEnabled: authEmailPasswordEnabled,
          signUpEnabled: authSignUpEnabled,
          sessionTtlSeconds: authSessionTtlSeconds,
          maxActiveSessionsPerUser: authMaxActiveSessionsPerUser
        });
        setAuthConfig(nextConfig);
        await refreshAuthAuditLogs();
      }
    });
  }

  async function handleUpdateAuthUser(user: AuthUser) {
    if (!selectedProjectId) {
      showNotice("请先创建或选择一个项目。", "info");
      return;
    }
    if (!hasRuntimeKey) {
      showNotice("更新用户前，请先验证项目 API 密钥。", "info");
      return;
    }

    const nextStatus = user.status === "active" ? "disabled" : "active";
    await runAction({
      busyMessage: "正在更新认证用户...",
      successMessage: `认证用户已${nextStatus === "active" ? "启用" : "停用"}。`,
      errorMessage: "认证用户更新失败。",
      action: async () => {
        await authedClient.updateAuthUser(selectedProjectId, user.id, {
          status: nextStatus
        });
        await refreshProjectData(selectedProjectId);
        await refreshAuthAuditLogs();
      }
    });
  }

  async function handleCreateTodosTable() {
    if (!selectedProjectId) {
      showNotice("请先创建或选择一个项目。", "info");
      return;
    }
    if (!hasRuntimeKey) {
      showNotice("使用数据表前，请先验证项目 API 密钥。", "info");
      return;
    }

    await runAction({
      busyMessage: "正在创建 app_todos 数据表...",
      successMessage: "app_todos 数据表已准备好。",
      errorMessage: "app_todos 数据表创建失败。",
      action: async () => {
        await authedClient.createTable(selectedProjectId, {
          tableName: "app_todos",
          columns: [
            { name: "title", type: "text", nullable: false },
            { name: "done", type: "boolean", nullable: false }
          ]
        });
        await refreshDatabaseData("app_todos");
      }
    });
  }

  async function handleInsertTodo(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedProjectId) {
      showNotice("请先创建或选择一个项目。", "info");
      return;
    }
    if (!hasRuntimeKey) {
      showNotice("写入数据前，请先验证项目 API 密钥。", "info");
      return;
    }

    await runAction({
      busyMessage: "正在写入示例数据...",
      successMessage: "Todo 示例数据已写入。",
      errorMessage: "写入失败。",
      action: async () => {
        await authedClient.from(selectedProjectId, "app_todos").insert({
          title: todoTitle,
          done: false
        });
        await refreshDatabaseData("app_todos");
      }
    });
  }

  async function handleCreateBucket(event?: FormEvent<HTMLFormElement>) {
    event?.preventDefault();
    if (!selectedProjectId) {
      showNotice("请先创建或选择一个项目。", "info");
      return;
    }
    if (!hasRuntimeKey) {
      showNotice("使用文件上传前，请先验证项目密钥。", "info");
      return;
    }

    await runAction({
      busyMessage: "正在创建文件桶...",
      successMessage: "文件桶已创建。",
      errorMessage: "文件桶创建失败。",
      action: async () => {
        await authedClient.createBucket(selectedProjectId, { name: bucketName, visibility: "private" });
        await refreshStorageData();
      }
    });
  }

  async function handleCreateUploadUrl() {
    if (!selectedProjectId) {
      showNotice("请先创建或选择一个项目。", "info");
      return;
    }
    if (!hasRuntimeKey) {
      showNotice("生成上传链接前，请先验证项目 API 密钥。", "info");
      return;
    }

    await runAction({
      busyMessage: "正在生成上传链接...",
      successMessage: "上传链接已生成。",
      errorMessage: "上传链接生成失败。",
      action: async () => {
        const signed = await authedClient.createUploadUrl(selectedProjectId, {
          bucketName,
          path: objectPath,
          contentType: "image/png"
        });
        setUploadUrl(signed.url);
        setUploadHeaders(signed.headers);
      }
    });
  }

  async function handleConfirmUpload() {
    if (!selectedProjectId) {
      showNotice("请先创建或选择一个项目。", "info");
      return;
    }
    if (!hasRuntimeKey) {
      showNotice("确认上传前，请先验证项目 API 密钥。", "info");
      return;
    }

    await runAction({
      busyMessage: "正在确认上传...",
      successMessage: "上传已确认。",
      errorMessage: "确认上传前，文件必须已存在于对象存储中。",
      action: async () => {
        await authedClient.confirmUpload(selectedProjectId, {
          bucketName,
          path: objectPath,
          contentType: "image/png"
        });
        await refreshStorageData();
      }
    });
  }

  async function handleDownloadUrl() {
    if (!selectedProjectId) {
      showNotice("请先创建或选择一个项目。", "info");
      return;
    }
    if (!hasRuntimeKey) {
      showNotice("生成下载链接前，请先验证项目 API 密钥。", "info");
      return;
    }

    await runAction({
      busyMessage: "正在生成下载链接...",
      successMessage: "下载链接已生成。",
      errorMessage: "下载链接生成失败。",
      action: async () => {
        const signed = await authedClient.createDownloadUrl(selectedProjectId, {
          bucketName,
          path: objectPath
        });
        setDownloadUrl(signed.url);
      }
    });
  }

  async function handleGeneratePrompt(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    await runAction({
      busyMessage: "正在生成建表提示词...",
      successMessage: "建表提示词已生成。",
      errorMessage: "建表提示词生成失败。",
      action: async () => {
        setSchemaPrompt(await publicClient.createSchemaPrompt({ appIdea, target: "saas" }));
      }
    });
  }

  async function handleRunAiRelayTest() {
    if (!selectedProjectId) {
      showNotice("请先创建或选择一个项目。", "info");
      return;
    }
    if (!hasRuntimeKey) {
      showNotice("请先验证项目 API 密钥，再测试 AI 中转。", "info");
      return;
    }
    if (!runtimeStatus?.aiRelay.configured) {
      showNotice("AI 中转还没有配置，先不要开放 AI 调用能力。", "info");
      return;
    }

    await runAction({
      busyMessage: "正在测试 AI 中转...",
      successMessage: "AI 中转已返回结果，并写入用量记录。",
      errorMessage: "AI 中转测试失败。",
      action: async () => {
        const completion = await authedClient.createChatCompletion(selectedProjectId, {
          model: "basevora-smoke-model",
          messages: [
            {
              role: "system",
              content: "你是 Basevora 接入验收助手，回答要简短、可交付。"
            },
            {
              role: "user",
              content: aiPrompt
            }
          ],
          temperature: 0
        });
        setAiResponse(extractAiAssistantContent(completion));
        const usage = await authedClient.getAiRelayUsage(selectedProjectId, 5);
        setAiUsageSummary(usage.summary);
      }
    });
  }

  async function handleCreateTemplateTables(nextPanel: Panel = "database") {
    const template = chinaAppTemplates.find((item) => item.title === selectedTemplateTitle);
    const nextLocation =
      nextPanel === "dataGoal"
        ? `继续在数据向导里预览 ${template?.sdkHandoff.tableName ?? "首表"}。`
        : `已切到业务数据页面查看 ${template?.sdkHandoff.tableName ?? "首表"}。`;

    if (!template) {
      showNotice("请先选择一个业务模板。", "info");
      return;
    }

    if (!selectedProjectId) {
      showNotice("请先创建或选择一个项目。", "info");
      return;
    }

    if (!hasRuntimeKey) {
      showNotice("请先验证项目 API 密钥，再创建模板表。", "info");
      return;
    }

    await runAction({
      busyMessage: `正在准备 ${template.title} 模板表和示例数据...`,
      successMessage: `${template.title} 模板表和示例数据已准备好，${nextLocation}`,
      errorMessage: `${template.title} 模板表创建失败。`,
      action: async () => {
        const existingTables = new Set((await authedClient.listTables(selectedProjectId)).map((table) => table.tableName));
        const seedRows = chinaAppTemplateSeedRows[template.title] ?? {};
        for (const table of template.tables) {
          const tableExists = existingTables.has(table.tableName);
          if (!tableExists) {
            await authedClient.createTable(selectedProjectId, table);
            existingTables.add(table.tableName);
          }

          const rows = seedRows[table.tableName] ?? [];
          if (rows.length === 0) {
            continue;
          }

          const shouldSeed =
            !tableExists ||
            (await authedClient.from(selectedProjectId, table.tableName).select({ limit: 1 })).length === 0;
          if (!shouldSeed) {
            continue;
          }

          for (const row of rows) {
            await authedClient.from(selectedProjectId, table.tableName).insert(row);
          }
        }
        setGuidedTableName(template.sdkHandoff.tableName);
        setPreviewTableName(template.sdkHandoff.tableName);
        await refreshDatabaseData(template.sdkHandoff.tableName);
        setActivePanel(nextPanel);
      }
    });
  }

  async function handlePreviewTable(tableName: string) {
    await runAction({
      busyMessage: `正在加载 ${tableName} 数据...`,
      successMessage: `${tableName} 数据已加载。`,
      errorMessage: `${tableName} 数据预览失败。`,
      action: async () => {
        await refreshDatabaseData(tableName);
      }
    });
  }

  async function copyText(value: string) {
    if (!value) {
      showNotice("现在还没有可复制的内容。", "info");
      return;
    }

    const copyWithTextarea = () => {
      const textarea = document.createElement("textarea");
      textarea.value = value;
      textarea.setAttribute("readonly", "true");
      textarea.style.position = "fixed";
      textarea.style.left = "-9999px";
      document.body.appendChild(textarea);
      textarea.select();
      const copied = document.execCommand("copy");
      textarea.remove();
      return copied;
    };

    try {
      if (navigator.clipboard?.writeText) {
        try {
          await navigator.clipboard.writeText(value);
        } catch {
          if (!copyWithTextarea()) {
            throw new Error("Fallback copy failed.");
          }
        }
      } else if (!copyWithTextarea()) {
        throw new Error("Fallback copy failed.");
      }
      showNotice("已复制到剪贴板。", "success");
    } catch {
      showNotice("复制失败，请手动选中内容复制。", "error");
    }
  }

  const previewedTable = tables.find((table) => table.tableName === previewTableName);
  const recommendedTableName = guidedTableName || previewedTable?.tableName || tables[0]?.tableName || "app_todos";
  const recommendedTable = tables.find((table) => table.tableName === recommendedTableName);
  const selectedForgeStarter = forgeStarters.find((item) => item.id === selectedForgeStarterId) ?? forgeStarters[0]!;

  function persistForgeRunHistory(nextHistory: ForgeRunHistoryEntry[]) {
    const limited = nextHistory.slice(0, 12);
    setForgeRunHistory(limited);
    try {
      localStorage.setItem(forgeRunHistoryStorageKey, JSON.stringify(limited));
      localStorage.removeItem(legacyCodexRunHistoryStorageKey);
    } catch {
      showNotice("开发任务已生成，但本地历史保存失败。", "info");
    }
  }

  function rememberForgeRun(run: ForgeRun) {
    const nextEntry: ForgeRunHistoryEntry = {
      run,
      starterId: selectedForgeStarter.id,
      starterTitle: selectedForgeStarter.title,
      failureLog: forgeFailureLog || undefined,
      savedAt: new Date().toISOString()
    };
    persistForgeRunHistory([nextEntry, ...forgeRunHistory.filter((entry) => entry.run.id !== run.id)]);
  }

  function buildForgeFailureLogTemplate(entry: ForgeRunHistoryEntry) {
    return [
      `开发任务 ${entry.run.id} 沙箱失败日志`,
      `目标：${entry.run.objective}`,
      "",
      "失败命令：",
      entry.run.sandbox.commands[0]?.command ?? "npm run typecheck",
      "",
      "错误摘要：",
      "",
      "复现步骤：",
      "1. 应用 Patch。",
      "2. 运行上面的失败命令。",
      "3. 把终端错误粘贴到这里。"
    ].join("\n");
  }

  function buildForgeSandboxRepairPrompt(run: ForgeRun, sandboxRun: ForgeSandboxRun) {
    const rejectedPatches = sandboxRun.patchResults.filter((result) => result.status === "rejected");
    const failedCommands = sandboxRun.commandResults.filter((result) => result.status === "failed" || result.status === "blocked");

    return [
      `请修复开发任务 ${run.id} 的沙箱失败项。`,
      "",
      `原始目标：${run.objective}`,
      `沙箱状态：${forgeSandboxRunStatusLabel(sandboxRun.status)}`,
      `执行模式：${forgeSandboxModeLabel(sandboxRun.mode)}`,
      `摘要：${sandboxRun.summary}`,
      "",
      "失败文件：",
      ...(rejectedPatches.length > 0
        ? rejectedPatches.map((result) => `- ${result.path}：${result.detail}${result.logPath ? `，日志 ${result.logPath}` : ""}`)
        : ["- 无"]),
      "",
      "失败命令：",
      ...(failedCommands.length > 0
        ? failedCommands.map((result) => [
          `- ${result.command}`,
          `  状态：${forgeSandboxCommandResultLabel(result.status)}${result.exitCode !== undefined ? `，exit ${result.exitCode}` : ""}`,
          `  说明：${result.detail}`,
          result.outputPreview ? `  输出：${result.outputPreview}` : "",
          result.logPath ? `  日志：${result.logPath}` : ""
        ].filter(Boolean).join("\n"))
        : ["- 无"]),
      "",
      "请基于这些失败项生成下一轮最小补丁，保留已通过的部分，并给出重新验证命令。"
    ].join("\n");
  }

  function appendForgeUserMessage(content: string) {
    const normalized = content.trim();
    if (!normalized) return;
    setForgeChatMessages((current) => [
      ...current,
      { role: "user", content: normalized },
      {
        role: "assistant",
        content: "收到。我会把它拆成页面、数据、服务端代理、验证命令和上线下一步，信息不足的地方会在任务包里列成确认问题。"
      }
    ]);
    setForgeFeatureBrief(normalized);
    setForgeChatDraft(normalized);
  }

  function createForgeSandboxRunFor(runId: string) {
    const clientWithSandbox = publicClient as typeof publicClient & {
      createForgeSandboxRun?: (runId: string) => Promise<ForgeSandboxRun>;
    };

    return typeof clientWithSandbox.createForgeSandboxRun === "function"
      ? clientWithSandbox.createForgeSandboxRun(runId)
      : publicClient
        .request<{ data: ForgeSandboxRun }>(`/v0/forge/runs/${encodeURIComponent(runId)}/sandbox-runs`, {
          method: "POST"
        })
        .then((response) => response.data);
  }

  function createForgeSandboxRunnerRunFor(runId: string) {
    const clientWithSandbox = publicClient as typeof publicClient & {
      createForgeSandboxRunnerRun?: (runId: string) => Promise<ForgeSandboxRun>;
    };

    return typeof clientWithSandbox.createForgeSandboxRunnerRun === "function"
      ? clientWithSandbox.createForgeSandboxRunnerRun(runId)
      : publicClient
        .request<{ data: ForgeSandboxRun }>(`/v0/forge/runs/${encodeURIComponent(runId)}/sandbox-runs/runner`, {
          method: "POST"
        })
        .then((response) => response.data);
  }

  function applyForgeSandboxRunFor(runId: string, sandboxRunId: string) {
    const clientWithSandbox = publicClient as typeof publicClient & {
      applyForgeSandboxRun?: (runId: string, sandboxRunId: string) => Promise<ForgeSandboxApplyResult>;
    };

    return typeof clientWithSandbox.applyForgeSandboxRun === "function"
      ? clientWithSandbox.applyForgeSandboxRun(runId, sandboxRunId)
      : publicClient
        .request<{ data: ForgeSandboxApplyResult }>(
          `/v0/forge/runs/${encodeURIComponent(runId)}/sandbox-runs/${encodeURIComponent(sandboxRunId)}/apply`,
          {
            method: "POST"
          }
        )
        .then((response) => response.data);
  }

  function listForgeSandboxApplyRunsFor(runId: string, sandboxRunId: string, limit = 10) {
    const clientWithSandbox = publicClient as typeof publicClient & {
      listForgeSandboxApplyRuns?: (
        runId: string,
        sandboxRunId: string,
        limit?: number
      ) => Promise<ForgeSandboxApplyResult[]>;
    };

    return typeof clientWithSandbox.listForgeSandboxApplyRuns === "function"
      ? clientWithSandbox.listForgeSandboxApplyRuns(runId, sandboxRunId, limit)
      : publicClient
        .request<{ data: ForgeSandboxApplyResult[] }>(
          `/v0/forge/runs/${encodeURIComponent(runId)}/sandbox-runs/${encodeURIComponent(sandboxRunId)}/apply-runs?limit=${encodeURIComponent(String(limit))}`
        )
        .then((response) => response.data);
  }

  function handleSelectForgeRun(entry: ForgeRunHistoryEntry) {
    setLatestForgeRun(entry.run);
    setLatestForgeSandboxRun(null);
    setLatestForgeApplyResult(null);
    setForgeApplyHistory([]);
    setForgeFeatureBrief(entry.run.objective);
    setForgeChatDraft(entry.run.objective);
    setForgeChatMessages(
      entry.run.conversation?.messages.map((message) => ({
        role: message.role,
        content: message.content
      })) ?? [
        { role: "assistant", content: "已打开历史开发任务，可以继续补充需求或直接运行验证。" },
        { role: "user", content: entry.run.objective }
      ]
    );
    setSelectedForgeStarterId(entry.starterId);
    showNotice("已打开历史开发任务。", "info");
  }

  function handleReplayForgeRunWithFailure(entry: ForgeRunHistoryEntry) {
    setLatestForgeRun(entry.run);
    setLatestForgeSandboxRun(null);
    setLatestForgeApplyResult(null);
    setForgeApplyHistory([]);
    setForgeFeatureBrief(entry.run.objective);
    setForgeChatDraft(entry.run.objective);
    setForgeChatMessages(
      entry.run.conversation?.messages.map((message) => ({
        role: message.role,
        content: message.content
      })) ?? [
        { role: "assistant", content: "已回填历史任务，可以把失败日志补进来重新生成修复方案。" },
        { role: "user", content: entry.run.objective }
      ]
    );
    setSelectedForgeStarterId(entry.starterId);
    setForgeFailureLog(entry.failureLog || buildForgeFailureLogTemplate(entry));
    showNotice("已回填失败日志模板，可以补充错误后重新生成。", "success");
  }

  function handleClearForgeRunHistory() {
    persistForgeRunHistory([]);
    showNotice("开发任务本地历史已清空。", "success");
  }

  async function handleCreateForgeRun() {
    const normalizedDraft = forgeChatDraft.trim();
    const conversation = normalizedDraft && normalizedDraft !== forgeFeatureBrief.trim()
      ? [...forgeChatMessages, { role: "user" as const, content: normalizedDraft }]
      : forgeChatMessages;
    const objective = normalizedDraft || forgeFeatureBrief || selectedForgeStarter.defaultBrief;
    await runAction({
      busyMessage: "正在生成开发任务...",
      successMessage: "开发任务已生成。",
      errorMessage: "开发任务生成失败。",
      action: async () => {
        const run = await publicClient.createForgeRun({
          objective,
          repositoryKind: "react-vite",
          projectId: selectedProjectId || undefined,
          tableName: recommendedTableName,
          capabilities: selectedForgeStarter.capabilities,
          files: selectedForgeStarter.files,
          verificationCommands: ["npm run typecheck", "npm run build", "npm run test:commercial-readiness"],
          failureLog: forgeFailureLog || undefined,
          conversation
        });
        setForgeFeatureBrief(objective);
        setForgeChatDraft(objective);
        setForgeChatMessages([
          ...conversation,
          {
            role: "assistant",
            content: `已生成开发任务 ${run.id}。下一步可以运行沙箱验证，或复制任务包交给开发继续。`
          }
        ]);
        setLatestForgeRun(run);
        setLatestForgeSandboxRun(null);
        setLatestForgeApplyResult(null);
        setForgeApplyHistory([]);
        rememberForgeRun(run);
      }
    });
  }

  async function handleCreateForgeRunFromDirectPatch(directPatch: CreateForgeDirectPatchInput, objective: string) {
    const normalizedObjective = objective.trim() || `审阅并验证 ${directPatch.path} 的代码草稿`;
    const conversation = [
      ...forgeChatMessages,
      {
        role: "user" as const,
        content: [
          normalizedObjective,
          "",
          "请把当前编辑器补丁作为真实候选改动，先生成 Forge Run，再进入沙箱验证。"
        ].join("\n")
      }
    ];

    await runAction({
      busyMessage: "正在生成任务并运行沙箱验证...",
      successMessage: "补丁草案已生成并完成沙箱验证。",
      errorMessage: "补丁草案生成或沙箱验证失败。",
      action: async () => {
        const run = await publicClient.createForgeRun({
          objective: normalizedObjective,
          repositoryKind: "react-vite",
          projectId: selectedProjectId || undefined,
          tableName: recommendedTableName,
          capabilities: selectedForgeStarter.capabilities,
          files: [directPatch.path],
          verificationCommands: ["npm run typecheck --workspace @lingbase/dashboard", "npm run build --workspace @lingbase/dashboard"],
          failureLog: forgeFailureLog || undefined,
          conversation,
          directPatch
        });
        const canRunDirectPatchRunner = Boolean(runtimeStatus && (!runtimeStatus.controlPlane.tokenConfigured || isInternalOperator));
        const sandboxRun = canRunDirectPatchRunner
          ? await createForgeSandboxRunnerRunFor(run.id)
          : await createForgeSandboxRunFor(run.id);
        setForgeFeatureBrief(normalizedObjective);
        setForgeChatDraft(normalizedObjective);
        setForgeChatMessages([
          ...conversation,
          {
            role: "assistant",
            content: `已把 ${directPatch.path} 的补丁草案生成 Forge Run：${run.id}，并已${sandboxRun.mode === "isolated-runner" ? "运行隔离验证" : "完成预检沙箱"}：${sandboxRun.id}。`
          }
        ]);
        setLatestForgeRun(run);
        setLatestForgeSandboxRun(sandboxRun);
        setLatestForgeApplyResult(null);
        setForgeApplyHistory([]);
        rememberForgeRun(run);
      }
    });
  }

  async function handleRepairForgeSandboxRun() {
    if (!latestForgeRun || !latestForgeSandboxRun) {
      showNotice("先生成开发任务并运行沙箱，再让 AI 修复。", "error");
      return;
    }

    const hasRepairTarget =
      latestForgeSandboxRun.patchResults.some((result) => result.status === "rejected") ||
      latestForgeSandboxRun.commandResults.some((result) => result.status === "failed" || result.status === "blocked") ||
      latestForgeSandboxRun.status === "failed" ||
      latestForgeSandboxRun.status === "blocked";

    if (!hasRepairTarget) {
      showNotice("当前沙箱没有失败项，可以继续隔离执行或发布检查。", "info");
      return;
    }

    const repairPrompt = buildForgeSandboxRepairPrompt(latestForgeRun, latestForgeSandboxRun);
    const repairConversation: ForgeChatMessage[] = [
      ...forgeChatMessages,
      { role: "user", content: repairPrompt },
      {
        role: "assistant",
        content: "我会基于沙箱失败项生成下一轮修复任务，并优先保持补丁最小。"
      }
    ];

    await runAction({
      busyMessage: "正在根据沙箱失败项生成修复方案...",
      successMessage: "修复方案已生成。",
      errorMessage: "修复方案生成失败。",
      action: async () => {
        setForgeFailureLog(repairPrompt);
        const run = await publicClient.createForgeRun({
          objective: repairPrompt,
          repositoryKind: "react-vite",
          projectId: selectedProjectId || undefined,
          tableName: recommendedTableName,
          capabilities: latestForgeRun.capabilities,
          files: latestForgeRun.files.map((file) => file.path),
          verificationCommands: latestForgeRun.sandbox.commands.map((command) => command.command),
          failureLog: repairPrompt,
          conversation: repairConversation
        });
        setForgeFeatureBrief(repairPrompt);
        setForgeChatDraft(repairPrompt);
        setForgeChatMessages([
          ...repairConversation,
          {
            role: "assistant",
            content: `已生成修复任务 ${run.id}。下一步运行沙箱，确认失败项是否消失。`
          }
        ]);
        setLatestForgeRun(run);
        setLatestForgeSandboxRun(null);
        setLatestForgeApplyResult(null);
        setForgeApplyHistory([]);
        rememberForgeRun(run);
      }
    });
  }

  async function handleRunForgeSandbox() {
    if (!latestForgeRun) {
      showNotice("先生成或打开一个开发任务，再运行沙箱。", "error");
      return;
    }

    await runAction({
      busyMessage: "正在运行 Forge 受控沙箱...",
      successMessage: "Forge 受控沙箱报告已生成。",
      errorMessage: "Forge 受控沙箱运行失败。",
      action: async () => {
        setLatestForgeApplyResult(null);
        setForgeApplyHistory([]);
        const sandboxRun = await createForgeSandboxRunFor(latestForgeRun.id);
        setLatestForgeSandboxRun(sandboxRun);
      }
    });
  }

  async function handleRunForgeSandboxRunner() {
    if (!latestForgeRun) {
      showNotice("先生成或打开一个开发任务，再运行隔离执行器。", "error");
      return;
    }
    if (runtimeStatus?.controlPlane.tokenConfigured && !isInternalOperator) {
      showNotice("需要 Admin 权限才能运行 Forge 隔离执行器。", "error");
      return;
    }

    await runAction({
      busyMessage: "正在运行 Forge 隔离执行器...",
      successMessage: "Forge 隔离执行器报告已生成。",
      errorMessage: "Forge 隔离执行器运行失败。",
      action: async () => {
        setLatestForgeApplyResult(null);
        setForgeApplyHistory([]);
        const sandboxRun = await createForgeSandboxRunnerRunFor(latestForgeRun.id);
        setLatestForgeSandboxRun(sandboxRun);
      }
    });
  }

  async function handleApplyForgeSandboxRun() {
    if (!latestForgeRun || !latestForgeSandboxRun) {
      showNotice("先生成开发任务并通过隔离执行器，再写入真实仓库。", "error");
      return;
    }
    if (runtimeStatus?.controlPlane.tokenConfigured && !isInternalOperator) {
      showNotice("需要 Admin 权限才能写入真实仓库。", "error");
      return;
    }
    if (latestForgeSandboxRun.mode !== "isolated-runner" || latestForgeSandboxRun.status !== "passed") {
      showNotice("先运行隔离执行器并通过验证，再写入真实仓库。", "error");
      return;
    }

    await runAction({
      busyMessage: "正在执行写入前安全检查...",
      successMessage: "真实仓库写入流程已返回结果。",
      errorMessage: "真实仓库写入失败。",
      action: async () => {
        const applyResult = await applyForgeSandboxRunFor(latestForgeRun.id, latestForgeSandboxRun.id);
        setLatestForgeApplyResult(applyResult);
        setForgeApplyHistory((current) => [
          applyResult,
          ...current.filter((historyItem) => historyItem.id !== applyResult.id)
        ].slice(0, 10));
        try {
          const history = await listForgeSandboxApplyRunsFor(latestForgeRun.id, latestForgeSandboxRun.id, 10);
          setForgeApplyHistory(history);
        } catch {
          // Keep the live apply result visible even if audit history refresh fails.
        }
        if (applyResult.status === "applied") {
          showNotice("Patch 已写入真实仓库。", "success");
        } else {
          showNotice(applyResult.summary, applyResult.status === "blocked" ? "info" : "error");
        }
      }
    });
  }

  async function handleRefreshForgeApplyHistory() {
    if (!latestForgeRun || !latestForgeSandboxRun) {
      showNotice("先打开一个开发任务和沙箱运行，再查看写回审计。", "error");
      return;
    }
    if (runtimeStatus?.controlPlane.tokenConfigured && !isInternalOperator) {
      showNotice("需要 Admin 权限才能查看写回审计。", "error");
      return;
    }

    await runAction({
      busyMessage: "正在读取写回审计...",
      successMessage: "写回审计已刷新。",
      errorMessage: "写回审计读取失败。",
      action: async () => {
        const history = await listForgeSandboxApplyRunsFor(latestForgeRun.id, latestForgeSandboxRun.id, 10);
        setForgeApplyHistory(history);
        setLatestForgeApplyResult((current) => current ?? history[0] ?? null);
      }
    });
  }

  const quickstartItems: QuickstartItem[] = [
    {
      label: "项目",
      done: Boolean(selectedProject),
      detail: selectedProject?.name || "创建一个中国业务项目。",
      panel: "quickstart",
      action: "创建项目"
    },
    {
      label: "密钥",
      done: Boolean(apiKeyInput || newApiKey),
      detail: keyStatus,
      panel: selectedProject ? "keys" : "quickstart",
      action: "创建密钥"
    },
    {
      label: "业务表",
      done: tables.length > 0,
      detail: tables.length > 0 ? `已加载 ${tables.length} 张业务表，推荐先调 ${recommendedTableName}。` : "用业务模板生成第一套表和示例数据。",
      panel: "ai",
      action: "用模板建表"
    },
    {
      label: "认证",
      done: authUsers.length > 0,
      detail: `已创建 ${authUsers.length} 个测试用户。`,
      panel: "auth",
      action: "测试认证"
    },
    {
      label: "文件",
      done: buckets.length > 0,
      detail: `已加载 ${buckets.length} 个文件桶。`,
      panel: "storage",
      action: "测试文件"
    },
    {
      label: "AI 调用",
      done: Boolean(runtimeStatus?.aiRelay.configured),
      detail: runtimeStatus?.aiRelay.configured ? "AI 中转已配置，可复制示例进行服务端调用。" : "等待 AI 中转配置，先不要暴露上游模型密钥。",
      panel: "apiDocs",
      action: "复制示例"
    },
    {
      label: "收款",
      done: Boolean(runtimeStatus?.billing.alipayConfigured),
      detail: runtimeStatus?.billing.alipayConfigured ? "支付宝付款链路已接入。" : "等待支付通道配置。",
      panel: "billing",
      action: "看账单"
    },
    {
      label: "上线检查",
      done: Boolean(runtimeStatus && runtimeStatus.warnings.length === 0),
      detail: runtimeStatus
        ? runtimeStatus.warnings.length === 0
          ? "生产配置暂无阻塞提醒。"
          : `还有 ${runtimeStatus.warnings.length} 个上线提醒。`
        : "等待生产状态检查。",
      panel: isInternalOperator ? "control" : "settings",
      action: "查看配置"
    }
  ];

  if (!platformSession) {
    return (
      <CommercialAccessScreen
        status={status}
        notice={notice}
        noticeTone={noticeTone}
        busy={busy}
        email={platformEmail}
        password={platformPassword}
        signupEmail={signupEmail}
        signupPassword={signupPassword}
        adminEmail={adminAccountEmail}
        adminPassword={adminAccountPassword}
        adminPlan={adminAccountPlan}
        setEmail={setPlatformEmail}
        setPassword={setPlatformPassword}
        setSignupEmail={setSignupEmail}
        setSignupPassword={setSignupPassword}
        setAdminEmail={setAdminAccountEmail}
        setAdminPassword={setAdminAccountPassword}
        setAdminPlan={setAdminAccountPlan}
        onSignIn={handlePlatformSignIn}
        onPublicSignup={handlePublicPlatformSignup}
        onSignOut={handlePlatformSignOut}
        onCreateAccount={handleCreatePlatformAccount}
        freeProjectLimit={runtimeStatus?.aiRelay.freeProjectLimit ?? 2}
        freeMonthlyTokenLimit={runtimeStatus?.aiRelay.freeMonthlyTokenLimit ?? 0}
        publicSignupKnown={Boolean(runtimeStatus)}
        publicSignupEnabled={Boolean(runtimeStatus?.platform.publicSignupEnabled)}
        projectCount={projects.length}
        disabled={Boolean(busy)}
      />
    );
  }

  return (
    <main className="shell">
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-mark">BV</div>
          <div>
            <strong>Basevora</strong>
            <span>业务应用后端工作台</span>
          </div>
        </div>

        <nav className="nav">
          {visibleNavItems.map((item) => (
            <button
              type="button"
              key={item.value}
              className={activePanel === item.value ? "active" : ""}
              onClick={() => setActivePanel(item.value)}
            >
              <item.icon size={18} />
              <span>{item.label}</span>
            </button>
          ))}
        </nav>

        {isInternalOperator ? (
          <div className="sidebar-status">
            <span>Launch queue</span>
            <strong>{automationStatus?.queue.find((item) => item.status === "running")?.label ?? "Collect founder inputs"}</strong>
          </div>
        ) : null}
      </aside>

      <section className="workspace">
        <header className="topbar">
          <div>
            <p>{status}</p>
            <h1>Basevora 项目工作台</h1>
          </div>
          <select value={selectedProjectId} onChange={(event) => setSelectedProjectId(event.target.value)}>
            <option value="">未选择项目</option>
            {projects.map((project) => (
              <option key={project.id} value={project.id}>{project.name}</option>
            ))}
          </select>
        </header>

        <PlatformAccountPanel
          session={platformSession}
          email={platformEmail}
          password={platformPassword}
          signupEmail={signupEmail}
          signupPassword={signupPassword}
          adminEmail={adminAccountEmail}
          adminPassword={adminAccountPassword}
          adminPlan={adminAccountPlan}
          setEmail={setPlatformEmail}
          setPassword={setPlatformPassword}
          setSignupEmail={setSignupEmail}
          setSignupPassword={setSignupPassword}
          setAdminEmail={setAdminAccountEmail}
          setAdminPassword={setAdminAccountPassword}
          setAdminPlan={setAdminAccountPlan}
          onSignIn={handlePlatformSignIn}
          onPublicSignup={handlePublicPlatformSignup}
          onSignOut={handlePlatformSignOut}
          onCreateAccount={handleCreatePlatformAccount}
          freeProjectLimit={runtimeStatus?.aiRelay.freeProjectLimit ?? 2}
          freeMonthlyTokenLimit={runtimeStatus?.aiRelay.freeMonthlyTokenLimit ?? 0}
          publicSignupEnabled={Boolean(runtimeStatus?.platform.publicSignupEnabled)}
          projectCount={projects.length}
          isInternalOperator={isInternalOperator}
          disabled={Boolean(busy)}
        />

        {notice ? <p className={`notice ${noticeTone}`}>{notice}</p> : null}
        {busy ? <p className="muted">{busy}</p> : null}
        <ConnectionDiagnostics
          checks={diagnosticChecks}
          onRun={handleRunConnectionDiagnostics}
          disabled={Boolean(busy)}
        />
        {runtimeStatus && isInternalOperator ? <RuntimeStatusStrip runtimeStatus={runtimeStatus} /> : null}

        {activePanel === "overview" ? (
          <ProjectOverviewPanel
            selectedProject={selectedProject}
            status={status}
            runtimeStatus={runtimeStatus}
            automationStatus={automationStatus}
            quickstartItems={quickstartItems}
            tables={tables}
            authUsers={authUsers}
            buckets={buckets}
            apiKeys={apiKeys}
            newApiKey={newApiKey}
            billingOrders={billingOrders}
            isInternalOperator={isInternalOperator}
            setActivePanel={setActivePanel}
            projectName={projectName}
            setProjectName={setProjectName}
            handleCreateProject={handleCreateProject}
            projectCount={projects.length}
            freeProjectLimit={runtimeStatus?.aiRelay.freeProjectLimit ?? 2}
            firstRunGuideDismissed={firstRunGuideDismissed}
            onDismissFirstRunGuide={dismissFirstRunGuide}
            copyText={copyText}
            disabled={Boolean(busy)}
          />
        ) : null}

        {activePanel === "quickstart" ? (
          <>
            {/* 进度指示器 */}
            {(() => {
              const completedCount = quickstartItems.slice(0, 4).filter((item) => item.done).length;
              const progressPercent = Math.round((completedCount / 4) * 100);
              return (
                <div className="progress-indicator">
                  <span style={{ fontSize: '14px', fontWeight: 600, color: 'var(--muted)' }}>启动进度</span>
                  <div className="progress-bar-container">
                    <div className="progress-bar-fill" style={{ width: `${progressPercent}%` }} />
                  </div>
                  <span className="progress-text">{completedCount}/4 ({progressPercent}%)</span>
                </div>
              );
            })()}

            <section className="quickstart">
              <div className="quickstart-copy">
                <p>上线第一步</p>
                <h2>先完成一个可交付项目</h2>
                <span>不用先懂所有技术名词。按下面 4 步走，系统会引导你完成从创建项目到第一个功能上线的全过程。</span>
              </div>
              <div className="checklist">
                {quickstartItems.slice(0, 4).map((item, index) => (
                  <article key={item.label} className={item.done ? "check-item done" : "check-item"}>
                    <CheckCircle2 size={17} />
                    <div>
                      <strong>{index + 1}. {item.label}</strong>
                      <span>{item.detail}</span>
                      {!item.done && item.action ? (
                        <button
                          type="button"
                          className="text-button"
                          disabled={Boolean(busy)}
                          onClick={() => setActivePanel(item.panel)}
                        >
                          {item.action} →
                        </button>
                      ) : null}
                    </div>
                  </article>
                ))}
              </div>
            </section>
            <section className="goal-router" aria-label="选择要先完成的业务目标">
              <div className="goal-router-heading">
                <div>
                  <p>按目标开始</p>
                  <h2>你现在最想先做什么？</h2>
                </div>
                <span>普通用户先选结果，Basevora 再把你带到对应能力。</span>
              </div>
              <div className="goal-grid">
                {userGoalCards.map((goal) => (
                  <article key={goal.title} className="goal-card">
                    <goal.icon size={20} />
                    <div>
                      <strong>{goal.title}</strong>
                      <span>{goal.outcome}</span>
                      <em>{goal.plainStep}</em>
                    </div>
                    <button
                      type="button"
                      disabled={Boolean(busy)}
                      onClick={() => setActivePanel(goalCanStartWithoutProject(goal.panel) || hasProject ? goal.panel : "quickstart")}
                    >
                      {goalCanStartWithoutProject(goal.panel) || hasProject ? goal.action : "先创建项目"}
                      <ArrowRight size={15} />
                    </button>
                  </article>
                ))}
              </div>
            </section>
            <section className="grid">
              <ProjectPanel
                projectName={projectName}
                setProjectName={setProjectName}
                handleCreateProject={handleCreateProject}
                projects={projects}
                newApiKey={newApiKey}
                copyText={copyText}
                disabled={Boolean(busy)}
              />
              <ApiKeyPanel
                apiKeyInput={apiKeyInput}
                setApiKeyInput={setApiKeyInput}
                apiKeys={apiKeys}
                keyStatus={keyStatus}
                handleCreateKey={handleCreateKey}
                handleVerifyKey={handleVerifyKey}
                setActivePanel={setActivePanel}
                copyText={copyText}
                hasProject={hasProject}
                disabled={Boolean(busy)}
              />
            </section>
          </>
        ) : null}

        {activePanel === "guide" ? (
          <OnboardingGuidePanel
            selectedProject={selectedProject}
            hasRuntimeKey={hasRuntimeKey}
            tableCount={tables.length}
            authUserCount={authUsers.length}
            bucketCount={buckets.length}
            defaultTableName={recommendedTableName}
            alipayReady={Boolean(runtimeStatus?.billing.alipayConfigured)}
            aiRelayReady={Boolean(runtimeStatus?.aiRelay.configured)}
            setActivePanel={setActivePanel}
            copyText={copyText}
            disabled={Boolean(busy)}
          />
        ) : null}

        {activePanel === "apiDocs" ? (
          <ApiDocsPanel
            selectedProject={selectedProject}
            hasRuntimeKey={hasRuntimeKey}
            defaultTableName={recommendedTableName}
            defaultTable={recommendedTable}
            setActivePanel={setActivePanel}
            copyText={copyText}
            disabled={Boolean(busy)}
          />
        ) : null}

        {activePanel === "forge" ? (
          <ForgePanel
            selectedProject={selectedProject}
            hasRuntimeKey={hasRuntimeKey}
            defaultTableName={recommendedTableName}
            defaultTable={recommendedTable}
            authUserCount={authUsers.length}
            bucketCount={buckets.length}
            aiRelayReady={Boolean(runtimeStatus?.aiRelay.configured)}
            alipayReady={Boolean(runtimeStatus?.billing.alipayConfigured)}
            selectedStarterId={selectedForgeStarterId}
            setSelectedStarterId={setSelectedForgeStarterId}
            featureBrief={forgeFeatureBrief}
            setFeatureBrief={setForgeFeatureBrief}
            chatDraft={forgeChatDraft}
            setChatDraft={setForgeChatDraft}
            chatMessages={forgeChatMessages}
            appendUserMessage={appendForgeUserMessage}
            failureLog={forgeFailureLog}
            setFailureLog={setForgeFailureLog}
            latestRun={latestForgeRun}
            latestSandboxRun={latestForgeSandboxRun}
            latestApplyResult={latestForgeApplyResult}
            applyHistory={forgeApplyHistory}
            runHistory={forgeRunHistory}
            repositoryTree={forgeRepositoryTree}
            repositoryFile={forgeRepositoryFile}
            repositoryBrowserStatus={forgeRepositoryBrowserStatus}
            runtimeStatus={runtimeStatus}
            canRunForgeRunner={Boolean(runtimeStatus && (!runtimeStatus.controlPlane.tokenConfigured || isInternalOperator))}
            handleCreateForgeRun={handleCreateForgeRun}
            handleCreateForgeRunFromDirectPatch={handleCreateForgeRunFromDirectPatch}
            handleRunForgeSandbox={handleRunForgeSandbox}
            handleRunForgeSandboxRunner={handleRunForgeSandboxRunner}
            handleRepairForgeSandboxRun={handleRepairForgeSandboxRun}
            handleApplyForgeSandboxRun={handleApplyForgeSandboxRun}
            handleRefreshForgeApplyHistory={handleRefreshForgeApplyHistory}
            handleSelectForgeRun={handleSelectForgeRun}
            handleReplayForgeRunWithFailure={handleReplayForgeRunWithFailure}
            handleClearForgeRunHistory={handleClearForgeRunHistory}
            handleLoadRepositoryTree={loadForgeRepositoryTree}
            handleOpenRepositoryFile={openForgeRepositoryFile}
            setActivePanel={setActivePanel}
            copyText={copyText}
            disabled={Boolean(busy)}
          />
        ) : null}

        {activePanel === "keys" ? (
          <ApiKeyPanel
            apiKeyInput={apiKeyInput}
            setApiKeyInput={setApiKeyInput}
            apiKeys={apiKeys}
            keyStatus={keyStatus}
            handleCreateKey={handleCreateKey}
            handleVerifyKey={handleVerifyKey}
            setActivePanel={setActivePanel}
            copyText={copyText}
            hasProject={hasProject}
            disabled={Boolean(busy)}
          />
        ) : null}

        {activePanel === "authGoal" ? (
          <AuthGoalPanel
            selectedProject={selectedProject}
            hasRuntimeKey={hasRuntimeKey}
            email={authEmail}
            password={authPassword}
            phoneNumber={authPhoneNumber}
            phoneCode={authPhoneCode}
            setEmail={setAuthEmail}
            setPassword={setAuthPassword}
            setPhoneNumber={setAuthPhoneNumber}
            setPhoneCode={setAuthPhoneCode}
            users={authUsers}
            session={authSession}
            handleSignUp={handleSignUp}
            handleSignIn={handleSignIn}
            handleRequestPhoneCode={handleRequestPhoneCode}
            handleConfirmPhoneCode={handleConfirmPhoneCode}
            setActivePanel={setActivePanel}
            disabled={Boolean(busy)}
          />
        ) : null}

        {activePanel === "dataGoal" ? (
          <DataGoalPanel
            selectedProject={selectedProject}
            hasRuntimeKey={hasRuntimeKey}
            tables={tables}
            previewTableName={previewTableName}
            previewRows={previewRows}
            guidedTableName={guidedTableName}
            selectedTemplateTitle={selectedTemplateTitle}
            setSelectedTemplateTitle={setSelectedTemplateTitle}
            setAppIdea={setAppIdea}
            handleCreateTemplateTables={handleCreateTemplateTables}
            handlePreviewTable={handlePreviewTable}
            setActivePanel={setActivePanel}
            copyText={copyText}
            disabled={Boolean(busy)}
          />
        ) : null}

        {activePanel === "database" ? (
          <DatabasePanel
            tables={tables}
            todoTitle={todoTitle}
            setTodoTitle={setTodoTitle}
            guidedTableName={guidedTableName}
            previewTableName={previewTableName}
            previewRows={previewRows}
            handleCreateTodosTable={handleCreateTodosTable}
            handleInsertTodo={handleInsertTodo}
            handlePreviewTable={handlePreviewTable}
            refreshDatabaseData={() => void runAction({
              busyMessage: "正在刷新数据表...",
              successMessage: "数据表数据已刷新。",
              errorMessage: "数据表刷新失败。",
              action: async () => {
                await refreshDatabaseData(previewTableName);
              }
            })}
            hasProject={hasProject}
            hasRuntimeKey={hasRuntimeKey}
            setActivePanel={setActivePanel}
            disabled={Boolean(busy)}
          />
        ) : null}

        {activePanel === "auth" ? (
          <AuthPanel
            email={authEmail}
            password={authPassword}
            resetToken={authResetToken}
            verificationToken={authVerificationToken}
            newPassword={authNewPassword}
            phoneNumber={authPhoneNumber}
            phoneCode={authPhoneCode}
            setEmail={setAuthEmail}
            setPassword={setAuthPassword}
            setResetToken={setAuthResetToken}
            setVerificationToken={setAuthVerificationToken}
            setNewPassword={setAuthNewPassword}
            setPhoneNumber={setAuthPhoneNumber}
            setPhoneCode={setAuthPhoneCode}
            authConfig={authConfig}
            auditLogs={authAuditLogs}
            emailPasswordEnabled={authEmailPasswordEnabled}
            signUpEnabled={authSignUpEnabled}
            sessionTtlSeconds={authSessionTtlSeconds}
            maxActiveSessionsPerUser={authMaxActiveSessionsPerUser}
            setEmailPasswordEnabled={setAuthEmailPasswordEnabled}
            setSignUpEnabled={setAuthSignUpEnabled}
            setSessionTtlSeconds={setAuthSessionTtlSeconds}
            setMaxActiveSessionsPerUser={setAuthMaxActiveSessionsPerUser}
            users={authUsers}
            session={authSession}
            handleSignUp={handleSignUp}
            handleSignIn={handleSignIn}
            handleRequestPhoneCode={handleRequestPhoneCode}
            handleConfirmPhoneCode={handleConfirmPhoneCode}
            handleRefreshSession={handleRefreshSession}
            handleRequestPasswordReset={handleRequestPasswordReset}
            handleConfirmPasswordReset={handleConfirmPasswordReset}
            handleRequestEmailVerification={handleRequestEmailVerification}
            handleConfirmEmailVerification={handleConfirmEmailVerification}
            handleSaveAuthConfig={handleSaveAuthConfig}
            handleUpdateAuthUser={handleUpdateAuthUser}
            refreshAuthAuditLogs={() => void runAction({
              busyMessage: "正在加载认证审计日志...",
              successMessage: "认证审计日志已加载。",
              errorMessage: "认证审计日志加载失败。",
              action: refreshAuthAuditLogs
            })}
            refreshAuthConfigData={() => void runAction({
              busyMessage: "正在加载认证配置...",
              successMessage: "认证配置已加载。",
              errorMessage: "认证配置加载失败。",
              action: refreshAuthConfigData
            })}
            hasProject={hasProject}
            hasRuntimeKey={hasRuntimeKey}
            setActivePanel={setActivePanel}
            disabled={Boolean(busy)}
          />
        ) : null}

        {activePanel === "storage" ? (
          <StoragePanel
            bucketName={bucketName}
            objectPath={objectPath}
            setBucketName={setBucketName}
            setObjectPath={setObjectPath}
            buckets={buckets}
            objects={objects}
            uploadUrl={uploadUrl}
            uploadHeaders={uploadHeaders}
            downloadUrl={downloadUrl}
            copyText={copyText}
            handleCreateBucket={handleCreateBucket}
            handleCreateUploadUrl={handleCreateUploadUrl}
            handleConfirmUpload={handleConfirmUpload}
            handleDownloadUrl={handleDownloadUrl}
            hasProject={hasProject}
            hasRuntimeKey={hasRuntimeKey}
            setActivePanel={setActivePanel}
            disabled={Boolean(busy)}
          />
        ) : null}

        {activePanel === "storageGoal" ? (
          <StorageGoalPanel
            selectedProject={selectedProject}
            bucketName={bucketName}
            objectPath={objectPath}
            setBucketName={setBucketName}
            setObjectPath={setObjectPath}
            buckets={buckets}
            objects={objects}
            uploadUrl={uploadUrl}
            uploadHeaders={uploadHeaders}
            downloadUrl={downloadUrl}
            copyText={copyText}
            handleCreateBucket={handleCreateBucket}
            handleCreateUploadUrl={handleCreateUploadUrl}
            handleConfirmUpload={handleConfirmUpload}
            handleDownloadUrl={handleDownloadUrl}
            hasRuntimeKey={hasRuntimeKey}
            setActivePanel={setActivePanel}
            disabled={Boolean(busy)}
          />
        ) : null}

        {activePanel === "aiGoal" ? (
          <AiGoalPanel
            selectedProject={selectedProject}
            hasRuntimeKey={hasRuntimeKey}
            runtimeStatus={runtimeStatus}
            aiPrompt={aiPrompt}
            setAiPrompt={setAiPrompt}
            aiResponse={aiResponse}
            aiUsageSummary={aiUsageSummary}
            handleRunAiRelayTest={handleRunAiRelayTest}
            setActivePanel={setActivePanel}
            copyText={copyText}
            disabled={Boolean(busy)}
          />
        ) : null}

        {activePanel === "ai" ? (
          <AiPanel
            appIdea={appIdea}
            setAppIdea={setAppIdea}
            selectedTemplateTitle={selectedTemplateTitle}
            setSelectedTemplateTitle={setSelectedTemplateTitle}
            schemaPrompt={schemaPrompt}
            handleGeneratePrompt={handleGeneratePrompt}
            handleCreateTemplateTables={handleCreateTemplateTables}
            copyText={copyText}
            hasProject={hasProject}
            hasRuntimeKey={hasRuntimeKey}
            setActivePanel={setActivePanel}
            disabled={Boolean(busy)}
          />
        ) : null}

        {activePanel === "billingGoal" ? (
          <BillingGoalPanel
            packages={billingPackages}
            orders={billingOrders}
            latestCheckout={latestBillingCheckout}
            runtimeStatus={runtimeStatus}
            isSignedIn={Boolean(platformSession || isInternalOperator)}
            selectedPackageId={selectedBillingPackageId}
            setSelectedPackageId={setSelectedBillingPackageId}
            onCreateCheckout={handleCreateBillingCheckout}
            onRefreshOrders={handleRefreshBillingOrders}
            setActivePanel={setActivePanel}
            copyText={copyText}
            disabled={Boolean(busy)}
          />
        ) : null}

        {activePanel === "billing" ? (
          <BillingPanel
            packages={billingPackages}
            orders={billingOrders}
            latestCheckout={latestBillingCheckout}
            runtimeStatus={runtimeStatus}
            aiUsageSummary={aiUsageSummary}
            isSignedIn={Boolean(platformSession || isInternalOperator)}
            onCreateCheckout={handleCreateBillingCheckout}
            onRefreshOrders={handleRefreshBillingOrders}
            copyText={copyText}
            disabled={Boolean(busy)}
          />
        ) : null}

        {activePanel === "leads" && isInternalOperator ? (
          <PilotLeadsPanel
            leads={pilotLeads}
            onRefresh={handleRefreshPilotLeads}
            onUpdateLead={handleUpdatePilotLead}
            onPrepareOnboarding={handlePrepareLeadOnboarding}
            onOpenPanel={setActivePanel}
            copyText={copyText}
            disabled={Boolean(busy)}
          />
        ) : null}

        {activePanel === "teams" && selectedProject ? (
          <TeamsPanel
            projectId={selectedProject.id}
            currentUserId={platformSession?.account.id ?? ""}
            currentUserRole={undefined}
            accessToken={platformSession?.accessToken}
          />
        ) : null}

        {activePanel === "control" && isInternalOperator ? (
          <AiControlPanel
            runtimeStatus={runtimeStatus}
            automationStatus={automationStatus}
            copyText={copyText}
            disabled={Boolean(busy)}
          />
        ) : null}

        {activePanel === "settings" ? (
          <ProjectSettingsPanel
            apiUrl={apiUrl}
            selectedProject={selectedProject}
            apiKeys={apiKeys}
            runtimeStatus={runtimeStatus}
            setActivePanel={setActivePanel}
            copyText={copyText}
            disabled={Boolean(busy)}
          />
        ) : null}

        {isInternalOperator ? (
          <section className="developer-strip">
            <TerminalSquare size={20} />
            <code>npm run dev:api</code>
            <code>npm run dev:dashboard</code>
            <code>docker compose -f infra/docker/docker-compose.yml up -d</code>
          </section>
        ) : null}
      </section>
    </main>
  );
}

function CommercialAccessScreen(props: {
  status: string;
  notice: string;
  noticeTone: NoticeTone;
  busy: string;
  email: string;
  password: string;
  signupEmail: string;
  signupPassword: string;
  adminEmail: string;
  adminPassword: string;
  adminPlan: "free" | "paid" | "private" | "enterprise";
  setEmail: (value: string) => void;
  setPassword: (value: string) => void;
  setSignupEmail: (value: string) => void;
  setSignupPassword: (value: string) => void;
  setAdminEmail: (value: string) => void;
  setAdminPassword: (value: string) => void;
  setAdminPlan: (value: "free" | "paid" | "private" | "enterprise") => void;
  onSignIn: (event: FormEvent<HTMLFormElement>) => void;
  onPublicSignup: (event: FormEvent<HTMLFormElement>) => void;
  onSignOut: () => void;
  onCreateAccount: (event: FormEvent<HTMLFormElement>) => void;
  freeProjectLimit: number;
  freeMonthlyTokenLimit: number;
  publicSignupKnown: boolean;
  publicSignupEnabled: boolean;
  projectCount: number;
  disabled: boolean;
}) {
  const showPublicSignup = !props.publicSignupKnown || props.publicSignupEnabled;
  const monthlyTokenLabel =
    props.freeMonthlyTokenLimit > 0
      ? `${props.freeMonthlyTokenLimit.toLocaleString("zh-CN")} tokens / 月`
      : "按账号策略";

  return (
    <main className="commercial-access-shell">
      <section className="commercial-access-panel">
        <div className="commercial-access-story">
          <div className="commercial-access-brand">
            <div className="brand-mark">BV</div>
            <div>
              <strong>Basevora</strong>
              <span>客户项目工作台</span>
            </div>
          </div>

          <div className="commercial-access-heading">
            <span>{showPublicSignup ? "开放注册" : "账号登录"}</span>
            <h1>{showPublicSignup ? "把 AI 产品跑到可交付" : "登录 Basevora 工作台"}</h1>
            <p>
              {showPublicSignup
                ? "从一个真实项目开始，Basevora 会把项目、密钥、数据、登录、文件、AI 中转和上线检查收进同一个工作台。"
                : "此页面仅用于已分配账号登录。登录后进入项目、密钥、数据、认证、文件、AI 中转和收款工作区。"}
            </p>
          </div>

          <div className="commercial-access-proof">
            <article>
              <span>第一步</span>
              <strong>{showPublicSignup ? "创建账号" : "登录账号"}</strong>
              <p>{showPublicSignup ? "邮箱和密码即可进入控制台。" : "请使用已发放账号登录。"}</p>
            </article>
            <article>
              <span>第二步</span>
              <strong>创建项目</strong>
              <p>免费账号最多 {props.freeProjectLimit} 个项目。</p>
            </article>
            <article>
              <span>第三步</span>
              <strong>接入和验证</strong>
              <p>AI 额度：{monthlyTokenLabel}。</p>
            </article>
          </div>
        </div>

        <PlatformAccountPanel
          session={null}
          email={props.email}
          password={props.password}
          signupEmail={props.signupEmail}
          signupPassword={props.signupPassword}
          adminEmail={props.adminEmail}
          adminPassword={props.adminPassword}
          adminPlan={props.adminPlan}
          setEmail={props.setEmail}
          setPassword={props.setPassword}
          setSignupEmail={props.setSignupEmail}
          setSignupPassword={props.setSignupPassword}
          setAdminEmail={props.setAdminEmail}
          setAdminPassword={props.setAdminPassword}
          setAdminPlan={props.setAdminPlan}
          onSignIn={props.onSignIn}
          onPublicSignup={props.onPublicSignup}
          onSignOut={props.onSignOut}
          onCreateAccount={props.onCreateAccount}
          freeProjectLimit={props.freeProjectLimit}
          freeMonthlyTokenLimit={props.freeMonthlyTokenLimit}
          publicSignupEnabled={showPublicSignup}
          projectCount={props.projectCount}
          isInternalOperator={false}
          disabled={props.disabled}
        />

        <div className="commercial-access-feedback" aria-live="polite">
          {props.notice ? <p className={`notice ${props.noticeTone}`}>{props.notice}</p> : null}
          {props.busy ? <p className="muted">{props.busy}</p> : null}
          {!props.notice && !props.busy ? <p className="muted">{props.status}</p> : null}
        </div>
      </section>
    </main>
  );
}

function ProjectOverviewPanel(props: {
  selectedProject: LingBaseProject | undefined;
  status: string;
  runtimeStatus: RuntimeStatusResponse | null;
  automationStatus: AutomationStatusResponse | null;
  quickstartItems: QuickstartItem[];
  tables: AppTable[];
  authUsers: AuthUser[];
  buckets: StorageBucket[];
  apiKeys: ProjectApiKey[];
  newApiKey: CreatedProjectApiKey | null;
  billingOrders: BillingOrder[];
  isInternalOperator: boolean;
  setActivePanel: (panel: Panel) => void;
  projectName: string;
  setProjectName: (value: string) => void;
  handleCreateProject: (event: FormEvent<HTMLFormElement>) => void;
  projectCount: number;
  freeProjectLimit: number;
  firstRunGuideDismissed: boolean;
  onDismissFirstRunGuide: () => void;
  copyText: (value: string) => Promise<void>;
  disabled: boolean;
}) {
  const nextStep = props.quickstartItems.find((item) => !item.done);
  const projectId = props.selectedProject?.id ?? "";
  const paidOrders = props.billingOrders.filter((order) => order.status === "paid").length;
  const completedCount = props.quickstartItems.filter((item) => item.done).length;
  const progressPercent = Math.round((completedCount / Math.max(props.quickstartItems.length, 1)) * 100);
  const nextActionPanel = nextStep?.panel ?? "apiDocs";

  return (
    <section className="project-overview">
      <div className="overview-header panel">
        <div>
          <p>项目控制台</p>
          <h2>{props.selectedProject?.name ?? "创建第一个可交付项目"}</h2>
          <span>
            {props.selectedProject
              ? "先看状态，再做下一步。Basevora 会把项目、功能、验证和交付路径压缩成清晰的工作流。"
              : "先建项目，再接入登录、数据、文件、AI 和收款。每一步都能看到是否可用和下一步动作。"}
          </span>
        </div>
        <div className="overview-actions">
          <button type="button" disabled={props.disabled} onClick={() => props.setActivePanel(nextActionPanel)}>
            继续上线路径
            <ArrowRight size={17} />
          </button>
          <button type="button" className="secondary" disabled={props.disabled || !projectId} onClick={() => void props.copyText(projectId)}>
            复制项目 ID
          </button>
        </div>
      </div>

      {!props.selectedProject ? (
        <section className="first-run-panel first-project-panel">
          <div>
            <p>第一步</p>
            <h2>创建第一个项目</h2>
            <span>
              只要填一个产品名字就可以开始。创建后会自动生成服务端密钥，后面的登录、数据、文件、AI 和收款都会跟着这个项目走。
            </span>
          </div>
          <div className="first-run-actions">
            <form onSubmit={props.handleCreateProject} className="first-project-form">
              <input
                aria-label="第一个项目名称"
                value={props.projectName}
                onChange={(event) => props.setProjectName(event.target.value)}
                placeholder="例如：门店会员小程序"
              />
              <button type="submit" disabled={props.disabled || !props.projectName.trim()}>
                创建项目
                <ArrowRight size={17} />
              </button>
            </form>
            <div className="first-project-meta">
              <span>免费账号项目额度：{Math.min(props.projectCount, props.freeProjectLimit)} / {props.freeProjectLimit}</span>
              <button type="button" className="secondary" disabled={props.disabled} onClick={() => props.setActivePanel("guide")}>
                看完整教程
              </button>
            </div>
          </div>
        </section>
      ) : null}

      {props.selectedProject && !props.firstRunGuideDismissed ? (
        <section className={nextStep ? "activation-coach panel" : "activation-coach panel complete"}>
          <div className="activation-copy">
            <p>新手上线路径</p>
            <h2>{nextStep ? `继续：${nextStep.label}` : "第一条项目链路已完成"}</h2>
            <span>{nextStep?.detail ?? "现在可以复制接入代码，或进入收款生成首个商用付款链接。"}</span>
          </div>
          <div className="activation-side">
            <div className="activation-progress" aria-label={`激活进度 ${progressPercent}%`}>
              <span style={{ width: `${progressPercent}%` }} />
            </div>
            <strong>{completedCount}/{props.quickstartItems.length} 完成</strong>
            <div className="activation-actions">
              <button type="button" disabled={props.disabled} onClick={() => props.setActivePanel(nextActionPanel)}>
                {nextStep?.action ?? "复制接入代码"}
                <ArrowRight size={17} />
              </button>
              <button type="button" className="secondary" disabled={props.disabled} onClick={props.onDismissFirstRunGuide}>
                稍后再说
              </button>
            </div>
          </div>
        </section>
      ) : null}

      <BeginnerLaunchPanel
        selectedProject={props.selectedProject}
        hasApiKey={props.apiKeys.length > 0 || Boolean(props.newApiKey)}
        hasBusinessFeature={props.tables.length > 0 || props.authUsers.length > 0 || props.buckets.length > 0 || props.billingOrders.length > 0}
        nextStep={nextStep}
        nextActionPanel={nextActionPanel}
        completedCount={completedCount}
        totalCount={props.quickstartItems.length}
        runtimeStatus={props.runtimeStatus}
        setActivePanel={props.setActivePanel}
        disabled={props.disabled}
      />

      {props.newApiKey ? (
        <section className="overview-secret panel">
          <div>
            <p>服务端密钥</p>
            <h2>默认项目密钥已生成</h2>
            <span>原始密钥只显示一次。请复制到你的服务端环境变量，不要放到前端页面或公开仓库。</span>
          </div>
          <code>{props.newApiKey.rawKey}</code>
          <button type="button" disabled={props.disabled} onClick={() => void props.copyText(props.newApiKey!.rawKey)}>
            复制密钥
          </button>
        </section>
      ) : null}

      <section className="goal-router" aria-label="业务目标入口">
        <div className="goal-router-heading">
          <div>
            <p>先选上线目标</p>
            <h2>你想先做哪一个功能？</h2>
          </div>
          <span>{props.selectedProject ? "不用找菜单，直接按目标进入对应页面。" : "还没有项目时，系统会先带你创建项目，再继续配置功能。"}</span>
        </div>
        <div className="goal-grid">
          {userGoalCards.map((goal) => (
            <article key={goal.title} className="goal-card">
              <goal.icon size={20} />
              <div>
                <strong>{goal.title}</strong>
                <span>{goal.outcome}</span>
                <em>{goal.plainStep}</em>
              </div>
              <button
                type="button"
                disabled={props.disabled}
                onClick={() => props.setActivePanel(goalCanStartWithoutProject(goal.panel) || props.selectedProject ? goal.panel : "quickstart")}
              >
                {goalCanStartWithoutProject(goal.panel) || props.selectedProject ? goal.action : "先创建项目"}
                <ArrowRight size={15} />
              </button>
            </article>
          ))}
        </div>
      </section>

      <div className="overview-metrics">
        <MetricTile label="服务" value={props.runtimeStatus ? "在线" : "检查中"} detail={props.status} />
        <MetricTile label="密钥" value={`${props.apiKeys.length}`} detail={props.apiKeys[0]?.prefix ?? "还没有项目密钥"} />
        <MetricTile label="数据" value={`${props.tables.length}`} detail="业务数据表" />
        <MetricTile label="登录" value={`${props.authUsers.length}`} detail="测试用户" />
        <MetricTile label="文件" value={`${props.buckets.length}`} detail="文件空间" />
        <MetricTile label="收款" value={`${paidOrders}/${props.billingOrders.length}`} detail="已支付 / 总订单" />
      </div>

      <div className="overview-grid">
        <section className="panel">
          <div className="panel-heading">
            <div>
              <p>上线进度</p>
              <h2>照着做就能交付</h2>
            </div>
            <button type="button" className="text-button" disabled={props.disabled} onClick={() => props.setActivePanel("guide")}>
              打开教程
            </button>
          </div>
          <div className="overview-checklist">
            {props.quickstartItems.map((item, index) => (
              <article key={item.label} className={item.done ? "overview-check done" : "overview-check"}>
                <CheckCircle2 size={17} />
                <div>
                  <strong>{index + 1}. {item.label}</strong>
                  <span>{item.detail}</span>
                </div>
                {!item.done ? (
                  <button type="button" disabled={props.disabled} onClick={() => props.setActivePanel(item.panel)}>
                    {item.action}
                  </button>
                ) : null}
              </article>
            ))}
          </div>
        </section>

        <section className="panel">
          <div className="panel-heading">
            <div>
              <p>当前要做</p>
              <h2>{nextStep ? `下一步：${nextStep.label}` : "项目基础流程已跑通"}</h2>
            </div>
            <ArrowRight size={20} />
          </div>
          <p className="overview-next-copy">
            {nextStep?.detail ?? "现在可以进入接入代码复制示例，或在收款里生成首批商用付款链接。"}
          </p>
          <div className="overview-action-list">
            <button type="button" disabled={props.disabled} onClick={() => props.setActivePanel(nextActionPanel)}>继续下一步</button>
            <button type="button" disabled={props.disabled} onClick={() => props.setActivePanel("apiDocs")}>查看接入代码</button>
            <button type="button" disabled={props.disabled} onClick={() => props.setActivePanel("settings")}>打开设置</button>
          </div>
        </section>
      </div>

      <div className="overview-system-grid">
        {[
          ["AI 中转", props.runtimeStatus?.aiRelay.configured ? "已配置" : "待配置", props.runtimeStatus?.aiRelay.provider ?? "none"],
          ["短信", props.runtimeStatus?.sms.configured ? "已配置" : "待配置", props.runtimeStatus?.sms.provider ?? "none"],
          ["邮件", props.runtimeStatus?.auth.smtpConfigured ? "已配置" : "待配置", props.runtimeStatus?.auth.deliveryProvider ?? "none"],
          ["支付宝", props.runtimeStatus?.billing.alipayConfigured ? "已配置" : "待配置", "付款链接"],
          ...(props.isInternalOperator ? [
            ["控制面", props.runtimeStatus?.controlPlane.tokenConfigured ? "已保护" : "待保护", "admin"],
            ["上线提醒", `${props.runtimeStatus?.warnings.length ?? 0}`, props.automationStatus?.mode ?? "local"]
          ] : [])
        ].map(([label, value, detail]) => (
          <article key={label} className="overview-system-item">
            <span>{label}</span>
            <strong>{value}</strong>
            <em>{detail}</em>
          </article>
        ))}
      </div>
    </section>
  );
}

function BeginnerLaunchPanel(props: {
  selectedProject: LingBaseProject | undefined;
  hasApiKey: boolean;
  hasBusinessFeature: boolean;
  nextStep: QuickstartItem | undefined;
  nextActionPanel: Panel;
  completedCount: number;
  totalCount: number;
  runtimeStatus: RuntimeStatusResponse | null;
  setActivePanel: (panel: Panel) => void;
  disabled: boolean;
}) {
  const launchWarnings = props.runtimeStatus?.warnings.length ?? 0;
  const steps = [
    {
      label: "1. 建项目",
      title: props.selectedProject ? "项目已创建" : "先给产品起个名字",
      detail: props.selectedProject
        ? "后续所有密钥、数据和用户都会归到这个项目下。"
        : "例如门店会员、AI 客服、预约小程序。系统会自动准备服务端密钥。",
      done: Boolean(props.selectedProject),
      panel: "quickstart" as Panel,
      action: props.selectedProject ? "查看项目" : "创建项目"
    },
    {
      label: "2. 选功能",
      title: props.hasBusinessFeature ? "已经跑过一个业务功能" : "选一个最想上线的功能",
      detail: props.hasBusinessFeature
        ? "继续补齐登录、数据、文件、AI 或收款里的关键链路。"
        : "不用理解技术分类，直接选择登录、数据、文件、AI、页面开发或收款。",
      done: props.hasBusinessFeature,
      panel: props.nextActionPanel,
      action: props.nextStep?.action ?? "选择功能"
    },
    {
      label: "3. 上线检查",
      title: launchWarnings === 0 ? "上线检查无阻塞" : `还有 ${launchWarnings} 个上线提醒`,
      detail: launchWarnings === 0
        ? "基础服务已连通。上线前仍建议复制交接包给开发或运营复核。"
        : "系统会指出短信、邮件、支付、AI、存储等还缺什么，照着处理即可。",
      done: props.hasApiKey && launchWarnings === 0,
      panel: "settings" as Panel,
      action: launchWarnings === 0 ? "查看配置" : "处理提醒"
    }
  ];
  const headline = props.selectedProject ? "继续把产品做到可上线" : "三步把第一个产品跑起来";
  const subline = props.selectedProject
    ? `已完成 ${props.completedCount}/${props.totalCount} 个基础动作，继续点下一步就能往前走。`
    : "国内小白用户不需要先懂后端，页面会按“建项目、选功能、检查上线”带着走。";

  return (
    <section className="beginner-launch panel" aria-label="三步上线向导">
      <div className="beginner-launch-copy">
        <p>新手上线向导</p>
        <h2>{headline}</h2>
        <span>{subline}</span>
        <div className="beginner-launch-actions">
          <button type="button" disabled={props.disabled} onClick={() => props.setActivePanel(props.nextActionPanel)}>
            {props.nextStep?.action ?? "继续下一步"}
            <ArrowRight size={17} />
          </button>
          <button type="button" className="secondary" disabled={props.disabled} onClick={() => props.setActivePanel("forge")}>
            让 AI 写页面
          </button>
        </div>
      </div>
      <div className="beginner-launch-steps">
        {steps.map((step) => (
          <button
            key={step.label}
            type="button"
            className={step.done ? "beginner-step done" : "beginner-step"}
            disabled={props.disabled}
            onClick={() => props.setActivePanel(step.panel)}
          >
            <CheckCircle2 size={18} />
            <span>{step.label}</span>
            <strong>{step.title}</strong>
            <em>{step.detail}</em>
            <small>{step.action}</small>
          </button>
        ))}
      </div>
    </section>
  );
}

function sampleValueForColumn(name: string, type: string) {
  const normalizedName = name.toLowerCase();
  const normalizedType = type.toLowerCase();

  if (normalizedName.includes("phone")) return "13800000000";
  if (normalizedName.includes("email")) return "user@example.com";
  if (normalizedName.includes("status")) return "active";
  if (normalizedName.includes("amount") || normalizedName.includes("price")) return 9900;
  if (normalizedName.includes("score") || normalizedName.includes("points")) return 100;
  if (normalizedName.endsWith("_id")) return `demo-${normalizedName.replace(/_id$/, "")}`;
  if (normalizedType.includes("int")) return 1;
  if (normalizedType.includes("bool")) return false;
  if (normalizedType.includes("json")) return { source: "quickstart" };
  if (normalizedType.includes("time") || normalizedType.includes("date")) return "2026-05-25T08:00:00.000Z";

  return `示例 ${name}`;
}

function ApiDocsPanel(props: {
  selectedProject: LingBaseProject | undefined;
  hasRuntimeKey: boolean;
  defaultTableName: string;
  defaultTable: AppTable | undefined;
  setActivePanel: (panel: Panel) => void;
  copyText: (value: string) => Promise<void>;
  disabled: boolean;
}) {
  const projectId = props.selectedProject?.id ?? "your-project-id";
  const tableName = props.defaultTableName || "app_todos";
  const sampleColumns = props.defaultTable
    ? (props.defaultTable.columns.filter((column) => !column.nullable).length > 0
      ? props.defaultTable.columns.filter((column) => !column.nullable)
      : props.defaultTable.columns).slice(0, 6)
    : [];
  const sampleInsertRow = sampleColumns.reduce<Record<string, unknown>>((row, column) => {
    row[column.name] = sampleValueForColumn(column.name, column.type);
    return row;
  }, {});
  const insertSnippet = props.defaultTable
    ? [
      `const row = await lingbase.from("${projectId}", "${tableName}").insert(`,
      JSON.stringify(sampleInsertRow, null, 2).split("\n").map((line) => `  ${line}`).join("\n"),
      ");"
    ].join("\n")
    : [
      `const row = await lingbase.from("${projectId}", "app_todos").insert({`,
      "  title: \"上线第一个客户项目\",",
      "  done: false",
      "});"
    ].join("\n");
  const snippets = [
    {
      label: "Install",
      title: "安装 SDK",
      body: "npm install @lingbase/sdk-js"
    },
    {
      label: "Client",
      title: "初始化客户端",
      body: [
        "import { createClient } from \"@lingbase/sdk-js\";",
        "",
        "const lingbase = createClient({",
        "  baseUrl: \"https://basevora.tokenaicloud.com/api\",",
        "  apiKey: process.env.LINGBASE_API_KEY",
        "});"
      ].join("\n")
    },
    {
      label: "Database",
      title: "查询数据",
      body: `const rows = await lingbase.from("${projectId}", "${tableName}").select({ limit: 20 });`
    },
    {
      label: "Database",
      title: "插入数据",
      body: insertSnippet
    },
    {
      label: "Auth",
      title: "账号登录",
      body: [
        `const session = await lingbase.signIn("${projectId}", {`,
        "  email: \"user@example.com\",",
        "  password: \"password123\"",
        "});"
      ].join("\n")
    },
    {
      label: "AI relay",
      title: "调用 AI 中转",
      body: [
        `const completion = await lingbase.createChatCompletion("${projectId}", {`,
        "  model: \"deepseek-chat\",",
        "  messages: [{ role: \"user\", content: \"总结这个客户项目\" }]",
        "});"
      ].join("\n")
    },
    {
      label: "curl",
      title: "健康检查",
      body: "curl https://basevora.tokenaicloud.com/api/health"
    }
  ];

  return (
    <section className="api-docs">
      <div className="docs-header panel">
        <div>
          <p>接入代码</p>
          <h2>复制即用的接入代码</h2>
          <span>{props.hasRuntimeKey ? "当前项目已具备服务端凭证，可以开始接入。" : "先创建并验证项目密钥，再把下面代码放进服务端。"}</span>
        </div>
        <div className="overview-actions">
          <button type="button" disabled={props.disabled} onClick={() => props.setActivePanel("keys")}>管理项目密钥</button>
          <button type="button" className="secondary" disabled={props.disabled} onClick={() => props.setActivePanel("settings")}>项目设置</button>
        </div>
      </div>

      <div className="docs-grid">
        {snippets.map((snippet) => (
          <article key={`${snippet.label}-${snippet.title}`} className="panel guide-copy-card">
            <div className="panel-heading">
              <div>
                <p>{snippet.label}</p>
                <h2>{snippet.title}</h2>
              </div>
              <button type="button" className="text-button" disabled={props.disabled} onClick={() => void props.copyText(snippet.body)}>
                复制
              </button>
            </div>
            <pre>{snippet.body}</pre>
          </article>
        ))}
      </div>
    </section>
  );
}

function typeScriptTypeForColumn(type: string) {
  const normalizedType = type.toLowerCase();
  if (normalizedType.includes("int") || normalizedType.includes("numeric") || normalizedType.includes("float")) return "number";
  if (normalizedType.includes("bool")) return "boolean";
  if (normalizedType.includes("json")) return "Record<string, unknown>";
  return "string";
}

function typePropertyName(name: string) {
  return /^[A-Za-z_$][\w$]*$/.test(name) ? name : JSON.stringify(name);
}

function componentNameFromStarter(starterId: string) {
  return starterId
    .split("-")
    .filter(Boolean)
    .map((part) => `${part[0]?.toUpperCase() ?? ""}${part.slice(1)}`)
    .join("");
}

type ForgeInlineDiffKind = "same" | "add" | "remove";

interface ForgeInlineDiffLine {
  kind: ForgeInlineDiffKind;
  oldLine?: number;
  newLine?: number;
  text: string;
}

function splitCodeLines(value: string) {
  return value.length > 0 ? value.split("\n") : [];
}

function buildForgeInlineDiff(original: string, updated: string, maxLines = 260) {
  const originalLines = splitCodeLines(original);
  const updatedLines = splitCodeLines(updated);
  let prefix = 0;

  while (
    prefix < originalLines.length
    && prefix < updatedLines.length
    && originalLines[prefix] === updatedLines[prefix]
  ) {
    prefix += 1;
  }

  let suffix = 0;
  while (
    suffix < originalLines.length - prefix
    && suffix < updatedLines.length - prefix
    && originalLines[originalLines.length - 1 - suffix] === updatedLines[updatedLines.length - 1 - suffix]
  ) {
    suffix += 1;
  }

  const lines: ForgeInlineDiffLine[] = [];
  let oldLine = 1;
  let newLine = 1;

  for (let index = 0; index < prefix; index += 1) {
    lines.push({ kind: "same", oldLine: oldLine++, newLine: newLine++, text: originalLines[index] ?? "" });
  }

  const removed = originalLines.slice(prefix, originalLines.length - suffix);
  const added = updatedLines.slice(prefix, updatedLines.length - suffix);

  for (const text of removed) {
    lines.push({ kind: "remove", oldLine: oldLine++, text });
  }

  for (const text of added) {
    lines.push({ kind: "add", newLine: newLine++, text });
  }

  const suffixStart = originalLines.length - suffix;
  for (let index = suffixStart; index < originalLines.length; index += 1) {
    lines.push({ kind: "same", oldLine: oldLine++, newLine: newLine++, text: originalLines[index] ?? "" });
  }

  return {
    added: added.length,
    removed: removed.length,
    changed: added.length + removed.length,
    truncated: lines.length > maxLines,
    lines: lines.slice(0, maxLines)
  };
}

function buildForgeDraftPatch(path: string, original: string, updated: string) {
  const diff = buildForgeInlineDiff(original, updated, Number.MAX_SAFE_INTEGER);
  const oldLineCount = Math.max(splitCodeLines(original).length, 1);
  const newLineCount = Math.max(splitCodeLines(updated).length, 1);
  const lines = [
    `diff --git a/${path} b/${path}`,
    "index 0000000..1111111 100644",
    `--- a/${path}`,
    `+++ b/${path}`,
    `@@ -1,${oldLineCount} +1,${newLineCount} @@`,
    ...diff.lines.map((line) => `${line.kind === "add" ? "+" : line.kind === "remove" ? "-" : " "}${line.text}`)
  ];

  return lines.join("\n");
}

function ForgePanel(props: {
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

function LaunchReadinessPanel(props: {
  checks: LaunchCheck[];
  runtimeStatus: RuntimeStatusResponse | null;
  setActivePanel: (panel: Panel) => void;
  copyText: (value: string) => Promise<void>;
  disabled: boolean;
}) {
  const summary = launchSummary(props.checks);
  const priorityCheck = pickLaunchPriorityCheck(props.checks);
  const approvalGates = buildLaunchApprovalGates(props.checks);
  const approval = launchApprovalSummary(approvalGates);
  const handoffText = props.runtimeStatus ? buildLaunchHandoffText(props.checks, props.runtimeStatus) : "";
  const currentEnvKeyCount = uniqueLaunchEnvKeys(props.checks).length;
  const productionEnvGroups = summarizeProductionEnvGroups(props.checks);
  const productionEnvTemplateText = buildProductionEnvTemplateText();
  const productionFinalCheckText = buildProductionFinalCheckText();
  const productionSecretRuleText = productionHandoffSecretRules.map((rule) => `- ${rule}`).join("\n");
  const productionEnvKeyCount = productionHandoffEnvGroups.reduce((total, group) => total + group.envKeys.length, 0);
  const productionSecretKeyCount = productionEnvGroups.reduce((total, group) => total + group.secretCount, 0);
  const exportText = [
    "Basevora 上线健康检查",
    `结论: ${launchStatusLabel[summary.status]}`,
    `阻塞: ${summary.blocked}，建议修复: ${summary.warning}，已就绪: ${summary.ready}`,
    "",
    ...props.checks.map(buildLaunchCheckCopy)
  ].join("\n\n");

  return (
    <div className={`panel launch-health-panel ${summary.status}`}>
      <div className="launch-health-header">
        <div>
          <p>Launch health</p>
          <h2>上线健康检查</h2>
          <span>
            {props.runtimeStatus
              ? "按真实运行配置分级，先清阻塞项，再处理建议项。"
              : "API 运行状态加载后会显示上线检查。"}
          </span>
        </div>
        <div className="launch-health-actions">
          <strong>{launchStatusLabel[summary.status]}</strong>
          <button type="button" disabled={props.disabled || props.checks.length === 0} onClick={() => void props.copyText(exportText)}>
            <Copy size={13} />
            复制检查摘要
          </button>
          <button type="button" disabled={props.disabled || !props.runtimeStatus} onClick={() => void props.copyText(handoffText)}>
            <Copy size={13} />
            复制交接包
          </button>
        </div>
      </div>

      {props.runtimeStatus ? (
        <>
          <div className="launch-health-counts">
            <article>
              <span>阻塞</span>
              <strong>{summary.blocked}</strong>
            </article>
            <article>
              <span>建议修复</span>
              <strong>{summary.warning}</strong>
            </article>
            <article>
              <span>已就绪</span>
              <strong>{summary.ready}</strong>
            </article>
          </div>

          <div className="launch-handoff-export">
            <div>
              <span>Production handoff</span>
              <strong>生产环境交接包</strong>
              <p>把当前健康状态、生产变量、验证命令和密钥边界整理成一份 Markdown，交给运维或客户部署负责人。</p>
            </div>
            <div className="launch-handoff-meta">
              <span>{currentEnvKeyCount} 个当前变量</span>
              <span>{productionEnvKeyCount} 个生产变量</span>
              <span>{productionHandoffCommands.length} 条验证命令</span>
            </div>
            <div className="launch-handoff-actions">
              <button type="button" disabled={props.disabled} onClick={() => void props.copyText(handoffText)}>
                <Copy size={13} />
                复制交接包
              </button>
              <button type="button" disabled={props.disabled} onClick={() => openLaunchHandoffDocument(handoffText)}>
                <FileCode2 size={13} />
                打开 Markdown
              </button>
            </div>
          </div>

          <div className={`launch-final-check-panel ${summary.status}`}>
            <div className="launch-final-check-header">
              <div>
                <span>Production final check</span>
                <strong>真实生产变量与一键终检</strong>
                <p>先复制占位模板，把真实值填到密钥管理或部署平台，再运行终检命令并回填审批证据。</p>
              </div>
              <div className="launch-final-check-stats">
                <span>{productionHandoffEnvGroups.length} 组负责人</span>
                <span>{productionEnvKeyCount} 个变量</span>
                <span>{productionSecretKeyCount} 个密钥项</span>
              </div>
              <div className="launch-final-check-actions">
                <button type="button" disabled={props.disabled} onClick={() => void props.copyText(productionEnvTemplateText)}>
                  <Copy size={13} />
                  复制变量模板
                </button>
                <button type="button" disabled={props.disabled} onClick={() => void props.copyText(productionFinalCheckText)}>
                  <TerminalSquare size={13} />
                  复制终检流程
                </button>
                <button type="button" disabled={props.disabled} onClick={() => void props.copyText(productionSecretRuleText)}>
                  <Shield size={13} />
                  复制密钥边界
                </button>
              </div>
            </div>

            <div className="launch-final-check-command">
              <span>最终 GO/NO-GO 命令</span>
              <code>npm run check:commercial-go-live -- --env-file=commercial-approval.env</code>
            </div>

            <div className="launch-final-check-groups">
              {productionEnvGroups.map((group) => (
                <article key={group.title} className="launch-final-check-group">
                  <div>
                    <span>{group.ownerRole}</span>
                    <strong>{group.title}</strong>
                    <p>{group.note}</p>
                  </div>
                  <div className="launch-final-check-group-side">
                    <small>{group.envKeys.length} 变量</small>
                    <small>{group.secretCount} 密钥</small>
                    <small>当前涉及 {group.currentCount}</small>
                    <code>{group.verifyCommand}</code>
                    <button type="button" disabled={props.disabled} onClick={() => void props.copyText(buildProductionEnvGroupCopy(group))}>
                      <Copy size={13} />
                      复制本组
                    </button>
                  </div>
                </article>
              ))}
            </div>
          </div>

          <div className={`launch-approval-panel ${approval.status}`}>
            <div className="launch-approval-header">
              <div>
                <span>Go-live approval</span>
                <strong>审批状态：{launchApprovalStatusLabel[approval.status]}</strong>
                <p>
                  {approval.status === "no-go"
                    ? "存在阻塞审批门禁，当前不能邀请真实用户。"
                    : approval.status === "review"
                      ? "运行配置未阻塞，但还需要负责人补证据并做最终确认。"
                      : "审批门禁已通过，可以进入最终发布确认。"}
                </p>
              </div>
              <div className="launch-approval-summary">
                <span>GO {approval.go}</span>
                <span>待审批 {approval.review}</span>
                <span>NO-GO {approval.noGo}</span>
              </div>
              <div className="launch-approval-actions">
                <button type="button" disabled={props.disabled} onClick={() => void props.copyText(handoffText)}>
                  <Copy size={13} />
                  复制审批包
                </button>
                <button type="button" disabled={props.disabled} onClick={() => void props.copyText("npm run check:commercial-go-live")}>
                  <Copy size={13} />
                  复制终检命令
                </button>
              </div>
            </div>

            <div className="launch-approval-gates">
              {approvalGates.map((gate) => (
                <article key={gate.id} className={`launch-approval-gate ${gate.status}`}>
                  <div>
                    <span>{gate.ownerRole}</span>
                    <strong>{gate.title}</strong>
                    <p>{gate.evidence}</p>
                  </div>
                  <div className="launch-approval-gate-side">
                    <em>{launchApprovalStatusLabel[gate.status]}</em>
                    <small>{gate.nextAction}</small>
                    <button
                      type="button"
                      disabled={props.disabled}
                      onClick={() => void props.copyText(buildLaunchApprovalGateCopy(gate, props.checks))}
                    >
                      <Copy size={13} />
                      复制证据项
                    </button>
                  </div>
                </article>
              ))}
            </div>
          </div>

          {priorityCheck ? (
            <div className={`launch-health-priority ${priorityCheck.status}`}>
              <div>
                <span>{priorityCheck.status === "ready" ? "上线前保留验证" : "下一步优先处理"}</span>
                <strong>{priorityCheck.label}</strong>
                <p>{priorityCheck.nextAction}</p>
              </div>
              <div className="launch-health-priority-actions">
                {priorityCheck.envKeys?.length ? (
                  <div className="launch-check-env">
                    {priorityCheck.envKeys.slice(0, 4).map((key) => (
                      <code key={key}>{key}</code>
                    ))}
                    {priorityCheck.envKeys.length > 4 ? <code>+{priorityCheck.envKeys.length - 4}</code> : null}
                  </div>
                ) : null}
                <button type="button" disabled={props.disabled} onClick={() => void props.copyText(buildLaunchCheckCopy(priorityCheck))}>
                  <Copy size={13} />
                  复制修复项
                </button>
                {priorityCheck.actionPanel ? (
                  <button type="button" disabled={props.disabled} onClick={() => props.setActivePanel(priorityCheck.actionPanel!)}>
                    <ArrowRight size={13} />
                    {priorityCheck.actionLabel ?? "打开处理页"}
                  </button>
                ) : null}
              </div>
            </div>
          ) : null}

          <div className="launch-check-list">
            {props.checks.map((check) => (
              <article key={check.id} className={`launch-check ${check.status}`}>
                <div className="launch-check-main">
                  <span>{check.scope}</span>
                  <strong>{check.label}</strong>
                  <p>{check.summary}</p>
                  <small>{check.detail}</small>
                </div>
                <div className="launch-check-side">
                  <em>{launchCheckStatusLabel[check.status]}</em>
                  <span>{check.nextAction}</span>
                  {check.envKeys?.length ? (
                    <div className="launch-check-env">
                      {check.envKeys.slice(0, 4).map((key) => (
                        <code key={key}>{key}</code>
                      ))}
                      {check.envKeys.length > 4 ? <code>+{check.envKeys.length - 4}</code> : null}
                    </div>
                  ) : null}
                  {check.verifyCommand ? <code className="launch-check-command">{check.verifyCommand}</code> : null}
                  <div className="launch-check-actions">
                    <button type="button" disabled={props.disabled} onClick={() => void props.copyText(buildLaunchCheckCopy(check))}>
                      <Copy size={13} />
                      修复项
                    </button>
                    {check.verifyCommand ? (
                      <button type="button" disabled={props.disabled} onClick={() => void props.copyText(check.verifyCommand!)}>
                        <Copy size={13} />
                        命令
                      </button>
                    ) : null}
                    {check.actionPanel ? (
                      <button type="button" disabled={props.disabled} onClick={() => props.setActivePanel(check.actionPanel!)}>
                        <ArrowRight size={13} />
                        {check.actionLabel ?? "打开"}
                      </button>
                    ) : null}
                  </div>
                </div>
              </article>
            ))}
          </div>

          {props.runtimeStatus.warnings.length > 0 ? (
            <div className="runtime-warning-list">
              <strong>原始运行提醒</strong>
              {props.runtimeStatus.warnings.map((warning) => (
                <span key={warning}>{warning}</span>
              ))}
            </div>
          ) : null}
        </>
      ) : (
        <EmptyState text="启动 API 或刷新页面后加载上线健康检查。" />
      )}
    </div>
  );
}

function ProjectSettingsPanel(props: {
  apiUrl: string;
  selectedProject: LingBaseProject | undefined;
  apiKeys: ProjectApiKey[];
  runtimeStatus: RuntimeStatusResponse | null;
  setActivePanel: (panel: Panel) => void;
  copyText: (value: string) => Promise<void>;
  disabled: boolean;
}) {
  const projectId = props.selectedProject?.id ?? "";
  const envSnippet = [
    `LINGBASE_API_URL=${props.apiUrl}`,
    `LINGBASE_PROJECT_ID=${projectId || "your-project-id"}`,
    "LINGBASE_API_KEY=lb_live_xxx"
  ].join("\n");
  const launchChecks = props.runtimeStatus ? buildLaunchChecks(props.runtimeStatus) : [];

  return (
    <section className="settings-layout">
      <LaunchReadinessPanel
        checks={launchChecks}
        runtimeStatus={props.runtimeStatus}
        setActivePanel={props.setActivePanel}
        copyText={props.copyText}
        disabled={props.disabled}
      />

      <div className="panel">
        <div className="panel-heading">
          <div>
            <p>Settings</p>
            <h2>项目配置</h2>
          </div>
          <Settings size={20} />
        </div>
        <div className="settings-list">
          {([
            ["API Base URL", props.apiUrl],
            ["Project ID", projectId || "未选择项目"],
            ["Project name", props.selectedProject?.name ?? "未选择项目"],
            ["Region", props.selectedProject?.region ?? "local"],
            ["Status", props.selectedProject?.status ?? "unknown"]
          ] satisfies Array<[string, string]>).map(([label, value]) => (
            <article key={label}>
              <span>{label}</span>
              <code>{value}</code>
              <button type="button" disabled={props.disabled || !value || value === "未选择项目"} onClick={() => void props.copyText(value)}>
                复制
              </button>
            </article>
          ))}
        </div>
      </div>

      <div className="panel guide-copy-card">
        <div className="panel-heading">
          <div>
            <p>Environment</p>
            <h2>服务端环境变量</h2>
          </div>
          <button type="button" className="text-button" disabled={props.disabled} onClick={() => void props.copyText(envSnippet)}>
            复制
          </button>
        </div>
        <pre>{envSnippet}</pre>
      </div>

      <div className="panel">
        <div className="panel-heading">
          <div>
            <p>Keys</p>
            <h2>项目密钥说明</h2>
          </div>
          <KeyRound size={20} />
        </div>
        <div className="settings-key-list">
          {props.apiKeys.length === 0 ? <EmptyState text="当前项目还没有可管理的项目密钥。" /> : null}
          {props.apiKeys.map((key) => (
            <article key={key.id}>
              <strong>{key.name}</strong>
              <span>{key.prefix}</span>
              <em>{key.lastUsedAt ? `last used ${key.lastUsedAt}` : "not used yet"}</em>
            </article>
          ))}
        </div>
      </div>

      <div className="panel">
        <div className="panel-heading">
          <div>
            <p>Production</p>
            <h2>生产注意事项</h2>
          </div>
          <Shield size={20} />
        </div>
        <div className="settings-note-list">
          <article>项目密钥只放服务端，不放进浏览器源码。</article>
          <article>AI 调用走 Basevora 中转，不直接暴露上游 TokenAI 密钥。</article>
          <article>支付宝可用于首批商用交付，微信支付自动回调完成前不做公开承诺。</article>
          <article>涉及生产密钥、支付商户号和云账号的配置，只通过服务端或人工交接处理。</article>
        </div>
      </div>
    </section>
  );
}

function AiControlPanel(props: {
  runtimeStatus: RuntimeStatusResponse | null;
  automationStatus: AutomationStatusResponse | null;
  copyText: (value: string) => Promise<void>;
  disabled: boolean;
}) {
  const automationCommand = props.automationStatus?.manualCommand ?? "continue-lingbase-work";
  const staff = props.automationStatus?.staff ?? aiStaff;
  const queue = props.automationStatus?.queue ?? aiExecutionQueue;
  const recentRuns = props.automationStatus?.recentRuns ?? [];
  const approvalRequests = props.automationStatus?.approvalRequests ?? [];
  const capabilities = props.automationStatus?.capabilities ?? [];
  const serviceChecks = props.automationStatus?.serviceChecks ?? [];
  const playbooks = props.automationStatus?.playbooks ?? [];
  const launchReadiness = props.automationStatus?.launchReadiness ?? [];
  const deploymentProfiles = props.automationStatus?.deploymentProfiles ?? [];
  const customerSegments = props.automationStatus?.customerSegments ?? [];
  const offerPackages = props.automationStatus?.offerPackages ?? [];
  const goToMarketActions = props.automationStatus?.goToMarketActions ?? [];
  const salesAssets = props.automationStatus?.salesAssets ?? [];
  const smokeChecks = props.automationStatus?.smokeChecks ?? [];
  const demoReadiness = props.automationStatus?.demoReadiness;
  const [smokeFilter, setSmokeFilter] = useState<SmokeFilter>("all");
  const [demoReadinessFilter, setDemoReadinessFilter] = useState<DemoReadinessFilter>("all");
  const [demoPrepFilter, setDemoPrepFilter] = useState<DemoPrepFilter>("all");
  const [demoPrepOwnerFilter, setDemoPrepOwnerFilter] = useState<DemoPrepOwnerFilter>("all");
  const approvalGates = props.automationStatus?.approvalGates ?? aiDecisionGates;
  const activeWarnings = props.runtimeStatus?.warnings ?? [];
  const demoReadinessFilterOptions: Array<{ label: string; value: DemoReadinessFilter }> = [
    { label: "全部", value: "all" },
    { label: "阻塞", value: "blocked" },
    { label: "提醒", value: "warning" },
    { label: "已就绪", value: "ready" }
  ];
  const demoPrepFilterOptions: Array<{ label: string; value: DemoPrepFilter }> = [
    { label: "全部", value: "all" },
    { label: "待处理", value: "pending" },
    { label: "待复验", value: "recheck" },
    { label: "已就绪", value: "ready" }
  ];
  const smokeFilterOptions: Array<{ label: string; value: SmokeFilter }> = [
    { label: "全部", value: "all" },
    { label: "通过", value: "passed" },
    { label: "跳过", value: "skipped" },
    { label: "失败", value: "failed" },
    { label: "阻塞", value: "blocked" }
  ];
  const filteredSmokeChecks = smokeChecks.filter((check) => {
    if (smokeFilter === "all") {
      return true;
    }

    if (smokeFilter === "blocked") {
      return check.status === "blocked";
    }

    return check.lastResult.status === smokeFilter;
  });
  const recoveryPriorityLabel = {
    high: "高优先级",
    medium: "中优先级",
    low: "低优先级"
  };
  const prepStateLabel = {
    pending: "待处理",
    recheck: "待复验",
    ready: "已就绪"
  };
  const demoExecutiveSummary = demoReadiness?.executiveSummary;
  const demoRiskExplanation = demoReadiness?.riskExplanation;
  const demoReadinessHandoff = demoReadiness ? [
    `演示状态: ${demoReadiness.status}`,
    demoReadiness.title,
    demoReadiness.summary,
    demoExecutiveSummary ? `执行摘要: ${demoExecutiveSummary.headline}` : "",
    demoExecutiveSummary ? `决策建议: ${demoExecutiveSummary.decision}` : "",
    demoExecutiveSummary ? `下一负责人: ${demoExecutiveSummary.nextOwner}` : "",
    demoExecutiveSummary ? `首要风险: ${demoExecutiveSummary.topRisk}` : "",
    demoRiskExplanation ? `风险解释: ${demoRiskExplanation.plainReason}` : "",
    demoRiskExplanation ? `降级方案: ${demoRiskExplanation.downgradePath}` : "",
    `更新时间: ${demoReadiness.updatedAt}`,
    "检查项:",
    ...demoReadiness.checks.map((check) => `- ${check.label}: ${check.status} - ${check.detail}; 下一步: ${check.nextAction}`),
    "阻塞项:",
    ...(demoReadiness.blockers.length > 0 ? demoReadiness.blockers.map((blocker) => `- ${blocker}`) : ["- None"]),
    "提醒项:",
    ...(demoReadiness.warnings.length > 0 ? demoReadiness.warnings.map((warning) => `- ${warning}`) : ["- None"]),
    "演示前清单:",
    ...demoReadiness.prepChecklist.map((item) => `- [${prepStateLabel[item.state]}] ${item.label}: ${item.action}; 负责人: ${item.ownerRole}`),
    `下一步建议: ${props.automationStatus?.nextRecommendedAction ?? "继续本地验证。"}`
  ].filter(Boolean).join("\n") : "";
  const demoExecutiveSummaryExport = demoExecutiveSummary ? [
    `演示准备执行摘要：${demoExecutiveSummary.headline}`,
    `决策建议：${demoExecutiveSummary.decision}`,
    `待处理：${demoExecutiveSummary.pendingCount} 项；待复验：${demoExecutiveSummary.recheckCount} 项；已就绪：${demoExecutiveSummary.readyCount} 项`,
    `下一负责人：${demoExecutiveSummary.nextOwner}`,
    `首要风险：${demoExecutiveSummary.topRisk}`,
    "负责人负载：",
    ...demoExecutiveSummary.ownerLoads.map((load) =>
      `- ${load.ownerRole}: 共 ${load.total} 项，待处理 ${load.pending}，待复验 ${load.recheck}，已就绪 ${load.ready}`
    ),
    ...(demoRiskExplanation ? [
      "风险解释：",
      `- 原因：${demoRiskExplanation.plainReason}`,
      `- 客户影响：${demoRiskExplanation.customerImpact}`,
      `- 降级方案：${demoRiskExplanation.downgradePath}`,
      `- 审批边界：${demoRiskExplanation.approvalNeeded}`,
      "客户话术：",
      ...demoRiskExplanation.talkingPoints.map((point, index) => `${index + 1}. ${point}`)
    ] : [])
  ].join("\n") : "";
  const demoTalkingPointsExport = demoRiskExplanation ? [
    "客户演示降级话术",
    ...demoRiskExplanation.talkingPoints.map((point, index) => `${index + 1}. ${point}`),
    "",
    `内部提醒：${demoRiskExplanation.approvalNeeded}`
  ].join("\n") : "";
  const demoFollowUpActions = demoReadiness?.followUpActions ?? [];
  const demoFollowUpExport = demoFollowUpActions.length > 0 ? [
    "演示会后行动清单",
    ...demoFollowUpActions.map((action, index) =>
      `${index + 1}. ${action.title}\n负责人：${action.ownerRole}\n时间：${action.timing}\n动作：${action.action}\n客户说明：${action.customerNote}`
    )
  ].join("\n\n") : "";
  const demoDebriefTemplate = demoReadiness?.debriefTemplate;
  const demoDebriefExport = demoDebriefTemplate ? [
    demoDebriefTemplate.title,
    ...demoDebriefTemplate.sections.map((section) => [
      "",
      `## ${section.heading}`,
      ...section.prompts.map((prompt) => `- ${prompt}`)
    ].join("\n"))
  ].join("\n") : "";
  const demoDebriefPackageExport = [
    "LingBase 演示复盘导出包",
    demoRiskExplanation ? ["", demoTalkingPointsExport].join("\n") : "",
    demoFollowUpExport ? ["", demoFollowUpExport].join("\n") : "",
    demoDebriefExport ? ["", demoDebriefExport].join("\n") : ""
  ].filter(Boolean).join("\n");
  const demoDebriefPackageSummary = demoDebriefTemplate ? [
    {
      label: "包含内容",
      value: [
        demoRiskExplanation ? `${demoRiskExplanation.talkingPoints.length} 条客户话术` : "",
        demoFollowUpActions.length > 0 ? `${demoFollowUpActions.length} 项会后行动` : "",
        `${demoDebriefTemplate.sections.length} 组复盘问题`
      ].filter(Boolean).join(" / ")
    },
    {
      label: "适合发给",
      value: "客户成功、实施负责人、销售和产品值班负责人"
    },
    {
      label: "使用时机",
      value: "演示结束后 30 分钟内，统一跟进结论、风险和下一步动作"
    }
  ] : [];
  const demoDebriefOwnerRoutes = demoDebriefTemplate ? [
    {
      title: "客户话术",
      owner: demoRiskExplanation?.ownerRole ?? "客户成功负责人",
      recipient: "销售、客户成功、客户侧项目负责人",
      action: "先统一对外口径，再发送给客户确认演示边界和降级方案。"
    },
    {
      title: "会后行动",
      owner: Array.from(new Set(demoFollowUpActions.map((action) => action.ownerRole))).join(" / ") || "实施负责人",
      recipient: "实施、交付、销售负责人",
      action: "按时间顺序拆分待办，确保每个客户承诺都有负责人和截止时间。"
    },
    {
      title: "复盘模板",
      owner: "产品值班负责人",
      recipient: "内部交付群、产品和工程负责人",
      action: "沉淀客户反馈、未决风险和下次演示前必须修正的问题。"
    }
  ] : [];
  const demoDebriefRouteExport = demoDebriefOwnerRoutes.length > 0 ? [
    "LingBase 演示复盘包分发路线",
    ...demoDebriefOwnerRoutes.map((route, index) =>
      `${index + 1}. ${route.title}\n负责人：${route.owner}\n接收对象：${route.recipient}\n动作：${route.action}`
    )
  ].join("\n\n") : "";
  const demoCustomerRecapDraft = demoReadiness ? [
    "LingBase 演示后跟进纪要",
    "",
    "您好，感谢今天一起评估 LingBase。",
    `本次演示范围：${demoReadiness.summary}`,
    demoRiskExplanation ? `当前边界：${demoRiskExplanation.customerImpact}` : "",
    demoRiskExplanation ? `建议方案：${demoRiskExplanation.downgradePath}` : "",
    "",
    "会后我们会推进以下事项：",
    ...demoFollowUpActions.slice(0, 3).map((action, index) =>
      `${index + 1}. ${action.customerNote}（${action.timing}）`
    ),
    "",
    "涉及生产部署、云服务、短信、邮件、域名、备案或真实客户数据的承诺，我们会在双方确认环境和账号边界后再推进。",
    "如您方便，我们可以基于贵方业务场景整理下一次端到端验证清单。"
  ].filter(Boolean).join("\n") : "";
  const demoRecapSendChecklist = [
    {
      label: "演示范围",
      detail: "只写今天实际演示过的控制台、运营控制台、交接流程和验证计划。"
    },
    {
      label: "生产承诺",
      detail: "不要承诺真实生产部署、短信、邮件、域名、备案或客户数据已可用。"
    },
    {
      label: "环境账号",
      detail: "Docker、云服务、发送通道、域名和备案都必须等客户或负责人确认。"
    },
    {
      label: "下一步",
      detail: "必须带上下一次端到端验证清单、负责人和预期时间。"
    }
  ];
  const demoRecapChecklistExport = [
    "LingBase 客户纪要发送前检查清单",
    ...demoRecapSendChecklist.map((item, index) => `${index + 1}. ${item.label}: ${item.detail}`)
  ].join("\n");
  const demoApprovalHandoffSummary = [
    {
      label: "创始人审批",
      owner: "Founder",
      decision: "价格、生产部署承诺、真实客户数据和公开口径",
      blocker: "未确认前，客户纪要只能写演示范围和下一步验证计划。"
    },
    {
      label: "云/环境审批",
      owner: "Engineering Lead / 客户 IT",
      decision: "Docker、云账号、短信/邮件通道、域名、备案和部署环境",
      blocker: "未确认前，不承诺端到端生产链路已经跑通。"
    },
    {
      label: "客户侧确认",
      owner: "客户项目负责人",
      decision: "业务场景、验收范围、下一次演示时间和参与人",
      blocker: "未确认前，后续行动只能保持为内部准备事项。"
    }
  ];
  const demoApprovalHandoffExport = [
    "LingBase 演示审批交接摘要",
    ...demoApprovalHandoffSummary.map((item, index) =>
      `${index + 1}. ${item.label}\n负责人：${item.owner}\n确认事项：${item.decision}\n未确认影响：${item.blocker}`
    )
  ].join("\n\n");
  const demoNextMeetingAgenda = [
    {
      topic: "确认业务场景",
      owner: "客户项目负责人",
      outcome: "锁定下次端到端验证要覆盖的小程序、企业微信或内部系统场景。"
    },
    {
      topic: "确认审批边界",
      owner: "Founder / 销售负责人",
      outcome: "明确价格、生产承诺、真实客户数据和公开口径哪些可以对外确认。"
    },
    {
      topic: "确认环境账号",
      owner: "Engineering Lead / 客户 IT",
      outcome: "确认 Docker、云账号、短信/邮件通道、域名、备案和部署环境。"
    },
    {
      topic: "确认验证计划",
      owner: "客户成功 / 实施负责人",
      outcome: "约定下一次演示时间、参与人、验收清单和会后负责人。"
    }
  ];
  const demoNextMeetingAgendaExport = [
    "LingBase 下一次客户会议议程",
    ...demoNextMeetingAgenda.map((item, index) =>
      `${index + 1}. ${item.topic}\n负责人：${item.owner}\n会议目标：${item.outcome}`
    )
  ].join("\n\n");
  const demoNextMeetingInviteDraft = [
    "LingBase 下一次端到端验证会议邀约",
    "",
    "您好，为了把本次演示后的验证事项推进清楚，我们建议安排一次端到端验证会议。",
    "",
    "会议目标：",
    ...demoNextMeetingAgenda.map((item, index) => `${index + 1}. ${item.topic}: ${item.outcome}`),
    "",
    "建议参会人：客户项目负责人、客户 IT、业务验收负责人、LingBase 销售、实施和工程负责人。",
    "会前请协助确认：业务场景、云/部署环境、账号权限、短信/邮件通道、域名备案边界，以及是否涉及真实客户数据。",
    "",
    "我们会在会议前准备端到端验证清单，并在会上确认下一次可演示范围和责任人。"
  ].join("\n");
  const demoNextMeetingPrepChecklist = [
    {
      label: "验证清单",
      owner: "Engineering Lead",
      detail: "准备端到端验证路径、命令、预期结果和回退说明。"
    },
    {
      label: "客户场景",
      owner: "客户项目负责人 / 客户成功",
      detail: "确认要演示的小程序、企业微信或内部系统场景，以及验收标准。"
    },
    {
      label: "环境权限",
      owner: "客户 IT / Engineering Lead",
      detail: "确认 Docker、云账号、短信/邮件、域名备案和测试数据权限。"
    },
    {
      label: "会议材料",
      owner: "销售 / 实施负责人",
      detail: "准备会议邀约、议程、审批交接摘要和会后责任分配。"
    }
  ];
  const demoNextMeetingPrepExport = [
    "LingBase 下一次客户会议准备清单",
    ...demoNextMeetingPrepChecklist.map((item, index) =>
      `${index + 1}. ${item.label}\n负责人：${item.owner}\n准备事项：${item.detail}`
    )
  ].join("\n\n");
  const demoValidationOwnerMatrix = [
    {
      task: "端到端验证路径",
      primary: "Engineering Lead",
      support: "客户 IT",
      deliverable: "验证命令、预期结果、失败回退和截图证据。"
    },
    {
      task: "真实业务场景",
      primary: "客户项目负责人",
      support: "客户成功 / 实施负责人",
      deliverable: "本次验证要覆盖的小程序、企业微信或内部系统验收标准。"
    },
    {
      task: "环境与权限",
      primary: "客户 IT",
      support: "Engineering Lead",
      deliverable: "云账号、Docker、域名备案、短信/邮件通道和测试数据权限确认。"
    },
    {
      task: "承诺与对外口径",
      primary: "Founder",
      support: "销售负责人",
      deliverable: "价格、生产承诺、客户数据、SLA 和公开表述边界。"
    }
  ];
  const demoValidationOwnerMatrixExport = [
    "LingBase 下一次客户验证责任人矩阵",
    ...demoValidationOwnerMatrix.map((item, index) =>
      `${index + 1}. ${item.task}\n主责：${item.primary}\n协同：${item.support}\n交付物：${item.deliverable}`
    )
  ].join("\n\n");
  const demoValidationDecisionLog = [
    {
      decision: "验证范围确认",
      status: "已确认",
      owner: "客户项目负责人",
      nextStep: "按会议确认的业务场景准备验收数据和演示路径。"
    },
    {
      decision: "环境权限确认",
      status: "待补充",
      owner: "客户 IT / Engineering Lead",
      nextStep: "补齐云账号、域名备案、短信/邮件通道和测试数据访问权限。"
    },
    {
      decision: "对外承诺边界",
      status: "需审批",
      owner: "Founder / 销售负责人",
      nextStep: "确认价格、SLA、生产上线承诺和真实客户数据使用边界。"
    },
    {
      decision: "会后推进动作",
      status: "已分配",
      owner: "客户成功 / 实施负责人",
      nextStep: "整理会议纪要、阻塞项、责任人和下一次验证时间。"
    }
  ];
  const demoValidationDecisionLogExport = [
    "LingBase 客户验证会议决策记录",
    ...demoValidationDecisionLog.map((item, index) =>
      `${index + 1}. ${item.decision}\n状态：${item.status}\n负责人：${item.owner}\n下一步：${item.nextStep}`
    )
  ].join("\n\n");
  const demoValidationFollowUpTracker = [
    {
      action: "发送会后纪要",
      owner: "客户成功 / 销售负责人",
      due: "会后 2 小时内",
      customerNext: "确认纪要、验证范围和下一次会议时间。"
    },
    {
      action: "补齐环境权限",
      owner: "客户 IT / Engineering Lead",
      due: "会后 1 个工作日内",
      customerNext: "提供云账号、域名备案、短信/邮件通道和测试数据权限。"
    },
    {
      action: "确认承诺边界",
      owner: "Founder / 销售负责人",
      due: "报价或生产承诺前",
      customerNext: "确认价格、SLA、上线节奏和真实客户数据使用范围。"
    },
    {
      action: "安排复验演示",
      owner: "实施负责人 / Engineering Lead",
      due: "阻塞项解除后 24 小时内",
      customerNext: "参与复验并确认是否进入商用或私有化部署准备。"
    }
  ];
  const demoValidationFollowUpExport = [
    "LingBase 客户验证会后跟进追踪器",
    ...demoValidationFollowUpTracker.map((item, index) =>
      `${index + 1}. ${item.action}\n负责人：${item.owner}\n截止时间：${item.due}\n客户侧下一步：${item.customerNext}`
    )
  ].join("\n\n");
  const demoFollowUpRiskEscalations = [
    {
      risk: "纪要未确认",
      trigger: "会后 2 小时仍未确认纪要或下一次会议时间",
      escalateTo: "客户成功负责人 / 销售负责人",
      action: "重新发送纪要并在群内确认客户侧验收负责人。"
    },
    {
      risk: "环境权限阻塞",
      trigger: "会后 1 个工作日仍缺云账号、域名备案、短信/邮件或测试数据权限",
      escalateTo: "客户 IT / Engineering Lead",
      action: "列出缺口清单，约定补齐时间，并同步是否影响复验。"
    },
    {
      risk: "承诺边界未批",
      trigger: "报价、SLA、生产上线或真实客户数据使用前仍未审批",
      escalateTo: "Founder / 销售负责人",
      action: "暂停对外承诺，先确认可公开口径和商业边界。"
    },
    {
      risk: "复验时间漂移",
      trigger: "阻塞解除后 24 小时仍未安排复验演示",
      escalateTo: "实施负责人 / Engineering Lead",
      action: "给出新的复验时间、演示范围和负责交付物。"
    }
  ];
  const demoFollowUpRiskEscalationExport = [
    "LingBase 客户验证跟进风险升级表",
    ...demoFollowUpRiskEscalations.map((item, index) =>
      `${index + 1}. ${item.risk}\n触发条件：${item.trigger}\n升级给：${item.escalateTo}\n处理动作：${item.action}`
    )
  ].join("\n\n");
  const demoEscalationOwnerBriefings = [
    {
      owner: "Founder",
      focus: "商业承诺与对外口径",
      approve: "价格、SLA、生产上线承诺、真实客户数据使用边界。",
      communicate: "哪些能力可以承诺，哪些必须等复验或合同确认。"
    },
    {
      owner: "客户 IT",
      focus: "环境权限与数据通道",
      approve: "云账号、域名备案、短信/邮件通道、测试数据访问。",
      communicate: "缺口清单、预计补齐时间，以及是否影响复验。"
    },
    {
      owner: "交付负责人",
      focus: "复验范围与交付节奏",
      approve: "复验时间、演示路径、交付物和失败回退方案。",
      communicate: "下一次复验安排、需要客户配合的材料和验收标准。"
    },
    {
      owner: "销售负责人",
      focus: "客户预期与成交推进",
      approve: "报价节奏、商用范围、客户群沟通方式和会后纪要。",
      communicate: "确认客户决策链、下一次会议目标和商业推进节点。"
    }
  ];
  const demoEscalationOwnerBriefingExport = [
    "LingBase 升级负责人简报",
    ...demoEscalationOwnerBriefings.map((item, index) =>
      `${index + 1}. ${item.owner}\n关注点：${item.focus}\n需要确认：${item.approve}\n需要沟通：${item.communicate}`
    )
  ].join("\n\n");
  const demoCustomerPilotReadinessSummary = [
    {
      path: "进入商用",
      status: "可推进",
      criteria: "验证范围已确认，关键阻塞已解除，客户侧验收负责人明确。",
      nextAction: "确认商用范围、时间表、成功指标和双方负责人。"
    },
    {
      path: "私有化部署准备",
      status: "待审批",
      criteria: "环境权限、域名备案、数据边界和生产承诺已进入审批流程。",
      nextAction: "等待 Founder、客户 IT 和交付负责人确认部署前置条件。"
    },
    {
      path: "再跑一轮验证",
      status: "有条件",
      criteria: "仍存在环境、权限、数据或复验时间的不确定项。",
      nextAction: "按风险升级表清理阻塞，再安排复验演示。"
    },
    {
      path: "暂缓推进",
      status: "不建议",
      criteria: "客户决策链、验收标准或商业边界仍不清晰。",
      nextAction: "先补齐决策人、预算窗口和公开承诺边界。"
    }
  ];
  const demoCustomerPilotReadinessExport = [
    "LingBase 客户商用就绪摘要",
    ...demoCustomerPilotReadinessSummary.map((item, index) =>
      `${index + 1}. ${item.path}\n状态：${item.status}\n判断条件：${item.criteria}\n下一步：${item.nextAction}`
    )
  ].join("\n\n");
  const demoPilotLaunchChecklist = [
    {
      item: "商用范围",
      owner: "销售负责人 / 客户项目负责人",
      requirement: "确认商用业务场景、用户范围、数据边界和不纳入本轮的能力。",
      doneWhen: "双方确认商用清单、排除项和验收负责人。"
    },
    {
      item: "成功指标",
      owner: "Founder / 客户成功",
      requirement: "定义响应时间、验证通过率、业务闭环完成率和客户反馈口径。",
      doneWhen: "成功指标写入商用纪要，并得到客户侧确认。"
    },
    {
      item: "负责人节奏",
      owner: "实施负责人 / Engineering Lead",
      requirement: "约定每日同步、风险升级、复验窗口和交付物更新节奏。",
      doneWhen: "建立固定同步节奏和问题升级联系人。"
    },
    {
      item: "回滚标准",
      owner: "Engineering Lead / 客户 IT",
      requirement: "定义商用中断、数据回退、账号权限回收和客户通知方式。",
      doneWhen: "回滚条件、执行人和通知模板完成确认。"
    }
  ];
  const demoPilotLaunchChecklistExport = [
    "LingBase 商用启动清单",
    ...demoPilotLaunchChecklist.map((item, index) =>
      `${index + 1}. ${item.item}\n负责人：${item.owner}\n要求：${item.requirement}\n完成标准：${item.doneWhen}`
    )
  ].join("\n\n");
  const demoPilotSuccessScorecard = [
    {
      signal: "业务闭环",
      target: "核心业务流程完成率 >= 90%",
      owner: "客户项目负责人 / 客户成功",
      evidence: "商用任务记录、客户确认截图、业务验收纪要。"
    },
    {
      signal: "可靠性",
      target: "关键接口和任务无 P0/P1 阻塞",
      owner: "Engineering Lead / 客户 IT",
      evidence: "运行状态、错误日志、回滚记录和复验结果。"
    },
    {
      signal: "支持响应",
      target: "高优先级问题 4 小时内响应",
      owner: "实施负责人 / 客户成功",
      evidence: "问题清单、响应时间、处理人和客户侧确认。"
    },
    {
      signal: "客户信心",
      target: "客户愿意进入扩容、商用交付或私有化准备",
      owner: "销售负责人 / Founder",
      evidence: "客户反馈、下一步会议、预算窗口和决策链确认。"
    }
  ];
  const demoPilotSuccessScorecardExport = [
    "LingBase 商用成功评分卡",
    ...demoPilotSuccessScorecard.map((item, index) =>
      `${index + 1}. ${item.signal}\n目标：${item.target}\n负责人：${item.owner}\n证据：${item.evidence}`
    )
  ].join("\n\n");
  const demoPilotExpansionRecommendations = [
    {
      path: "扩大使用",
      trigger: "业务闭环达标，客户希望覆盖更多门店、账号或业务线。",
      owner: "客户成功 / 销售负责人",
      recommendation: "先扩展到相邻场景，保持同一套成功指标和周复盘节奏。"
    },
    {
      path: "转商用交付",
      trigger: "客户信心明确，预算窗口和决策链已确认。",
      owner: "销售负责人 / Founder",
      recommendation: "输出商用交付方案，锁定价格、期限、服务边界和验收指标。"
    },
    {
      path: "私有化部署规划",
      trigger: "客户关注数据边界、内网部署、合规或更高 SLA。",
      owner: "Founder / Engineering Lead",
      recommendation: "启动部署方案评估，确认云资源、域名备案、数据迁移和运维责任。"
    },
    {
      path: "继续观察",
      trigger: "评分卡存在未达标项或客户侧决策仍不稳定。",
      owner: "客户成功 / 实施负责人",
      recommendation: "保留当前商用范围，补齐证据后再进入商业推进。"
    }
  ];
  const demoPilotExpansionRecommendationExport = [
    "LingBase 商用扩展建议",
    ...demoPilotExpansionRecommendations.map((item, index) =>
      `${index + 1}. ${item.path}\n触发条件：${item.trigger}\n负责人：${item.owner}\n建议动作：${item.recommendation}`
    )
  ].join("\n\n");
  const demoPaidPilotOfferBrief = [
    {
      item: "商用范围",
      owner: "销售负责人 / 客户项目负责人",
      detail: "限定 1-2 个核心业务场景、明确用户范围、数据边界和不包含能力。"
    },
    {
      item: "价格边界",
      owner: "Founder / 销售负责人",
      detail: "确认商用价格区间、优惠条件、付款节点和超范围服务计费方式。"
    },
    {
      item: "成功条款",
      owner: "客户成功 / 客户项目负责人",
      detail: "沿用商用评分卡，明确业务闭环、可靠性、支持响应和客户信心指标。"
    },
    {
      item: "交付与审批",
      owner: "实施负责人 / Founder",
      detail: "绑定交付负责人、周复盘节奏、验收口径、生产承诺和审批门槛。"
    }
  ];
  const demoPaidPilotOfferBriefExport = [
    "LingBase 商用交付报价简报",
    ...demoPaidPilotOfferBrief.map((item, index) =>
      `${index + 1}. ${item.item}\n负责人：${item.owner}\n说明：${item.detail}`
    )
  ].join("\n\n");
  const demoPaidPilotApprovalChecklist = [
    {
      approval: "范围审批",
      owner: "销售负责人 / 客户项目负责人",
      requirement: "确认商用场景、用户范围、数据边界和不包含能力。",
      gate: "客户侧验收负责人已书面确认。"
    },
    {
      approval: "价格审批",
      owner: "Founder / 销售负责人",
      requirement: "确认价格区间、优惠条件、付款节点和超范围服务计费方式。",
      gate: "Founder 已批准报价边界。"
    },
    {
      approval: "条款审批",
      owner: "客户成功 / Founder",
      requirement: "确认成功指标、服务边界、SLA 口径和商用结束条件。",
      gate: "条款不包含未经批准的生产承诺。"
    },
    {
      approval: "交付审批",
      owner: "实施负责人 / Engineering Lead",
      requirement: "确认交付负责人、周复盘节奏、回滚标准和风险升级路径。",
      gate: "交付团队确认资源和时间窗口。"
    }
  ];
  const demoPaidPilotApprovalChecklistExport = [
    "LingBase 商用交付审批清单",
    ...demoPaidPilotApprovalChecklist.map((item, index) =>
      `${index + 1}. ${item.approval}\n负责人：${item.owner}\n审批内容：${item.requirement}\n放行门槛：${item.gate}`
    )
  ].join("\n\n");
  const demoPaidPilotCustomerMessage = [
    "LingBase 商用交付方案确认",
    "",
    "您好，基于本轮商用验证和双方确认的成功指标，我们建议进入商用交付阶段。",
    "",
    "本次商用交付建议范围：",
    "1. 覆盖 1-2 个已验证的核心业务场景。",
    "2. 沿用已确认的业务闭环、可靠性、支持响应和客户信心指标。",
    "3. 明确商用用户范围、数据边界、服务边界和不包含能力。",
    "",
    "双方需要确认的事项：",
    "1. 商用周期、付款节点和验收方式。",
    "2. 双方负责人、周复盘节奏和风险升级路径。",
    "3. 是否涉及生产上线承诺、真实客户数据或私有化部署准备。",
    "",
    "请您确认是否同意按上述范围推进商用交付；如同意，我们会发送正式商用报价、交付计划和下一次启动会议时间。"
  ].join("\n");
  const demoPaidPilotKickoffAgenda = [
    {
      topic: "参会人与决策链",
      owner: "销售负责人 / 客户项目负责人",
      outcome: "确认客户侧业务负责人、IT 负责人、验收负责人和 LingBase 交付负责人。"
    },
    {
      topic: "商用范围锁定",
      owner: "客户成功 / 实施负责人",
      outcome: "锁定本次商用交付覆盖场景、数据边界、排除项和验收口径。"
    },
    {
      topic: "时间线与检查点",
      owner: "实施负责人 / Engineering Lead",
      outcome: "确认启动日、周复盘节奏、风险升级路径和下一次验收检查点。"
    },
    {
      topic: "成功指标与回滚标准",
      owner: "Founder / 客户 IT",
      outcome: "确认业务闭环、可靠性、支持响应、客户信心指标和回滚触发条件。"
    }
  ];
  const demoPaidPilotKickoffAgendaExport = [
    "LingBase 商用交付启动会议议程",
    ...demoPaidPilotKickoffAgenda.map((item, index) =>
      `${index + 1}. ${item.topic}\n负责人：${item.owner}\n会议目标：${item.outcome}`
    )
  ].join("\n\n");
  const demoPaidPilotKickoffRecap = [
    {
      label: "范围确认",
      owner: "客户成功 / 客户项目负责人",
      detail: "记录本次商用交付最终覆盖场景、数据边界、排除项和验收口径。"
    },
    {
      label: "负责人确认",
      owner: "实施负责人 / 客户 IT",
      detail: "记录双方业务、技术、验收、风险升级和最终决策负责人。"
    },
    {
      label: "时间线确认",
      owner: "交付负责人",
      detail: "记录启动日、首周交付动作、周复盘节奏、验收节点和下一次会议时间。"
    },
    {
      label: "风险与下一步",
      owner: "Founder / Engineering Lead",
      detail: "记录未决风险、需要客户提供的材料、回滚条件和下一检查点。"
    }
  ];
  const demoPaidPilotKickoffRecapExport = [
    "LingBase 商用交付启动会纪要",
    "",
    "一、已锁定范围",
    "- 覆盖场景：",
    "- 数据边界：",
    "- 排除项：",
    "- 验收口径：",
    "",
    "二、双方负责人",
    "- 客户业务负责人：",
    "- 客户 IT 负责人：",
    "- LingBase 交付负责人：",
    "- 风险升级联系人：",
    "",
    "三、时间线与检查点",
    "- 启动日：",
    "- 首周交付动作：",
    "- 周复盘节奏：",
    "- 下一验收检查点：",
    "",
    "四、指标、风险与下一步",
    "- 成功指标：",
    "- 当前风险：",
    "- 客户需提供材料：",
    "- 下一步动作：",
    "",
    ...demoPaidPilotKickoffRecap.map((item, index) =>
      `${index + 1}. ${item.label}\n负责人：${item.owner}\n记录重点：${item.detail}`
    )
  ].join("\n");
  const demoPaidPilotWeeklyReview = [
    {
      label: "本周进展",
      owner: "客户成功 / 交付负责人",
      detail: "记录已完成交付、客户已确认事项、指标变化和业务价值信号。"
    },
    {
      label: "阻塞与风险",
      owner: "Engineering Lead / 客户 IT",
      detail: "记录技术阻塞、客户材料缺口、可靠性风险、合规风险和升级路径。"
    },
    {
      label: "负责人动作",
      owner: "双方项目负责人",
      detail: "明确客户侧、LingBase 侧各自下周动作、截止时间和交付物。"
    },
    {
      label: "客户信心",
      owner: "Founder / 销售负责人",
      detail: "评估客户信心、续费或扩容可能性、决策链变化和需要补强的话术。"
    }
  ];
  const demoPaidPilotWeeklyReviewExport = [
    "LingBase 商用交付周复盘",
    "",
    "一、本周进展",
    "- 已完成交付：",
    "- 客户已确认：",
    "- 指标变化：",
    "- 业务价值信号：",
    "",
    "二、阻塞与风险",
    "- 当前阻塞：",
    "- 风险等级：",
    "- 影响范围：",
    "- 升级路径：",
    "",
    "三、下周负责人动作",
    "- 客户侧动作：",
    "- LingBase 动作：",
    "- 截止时间：",
    "- 交付物：",
    "",
    "四、客户信心与商业判断",
    "- 客户信心：",
    "- 决策链变化：",
    "- 扩容或续费信号：",
    "- 需要补强：",
    "",
    ...demoPaidPilotWeeklyReview.map((item, index) =>
      `${index + 1}. ${item.label}\n负责人：${item.owner}\n复盘重点：${item.detail}`
    )
  ].join("\n");
  const demoPaidPilotRiskEscalationWeeklyReport = [
    {
      label: "阻塞事项",
      owner: "交付负责人",
      detail: "列出本周仍未解决的技术、客户材料、验收、合规或决策阻塞。"
    },
    {
      label: "影响范围",
      owner: "Engineering Lead",
      detail: "说明阻塞对商用时间线、客户体验、数据安全、可靠性和商业转化的影响。"
    },
    {
      label: "决策请求",
      owner: "Founder / 客户决策人",
      detail: "明确需要谁在什么时间前做出价格、范围、资源、回滚或升级决策。"
    },
    {
      label: "恢复动作",
      owner: "客户成功 / Reliability Operator",
      detail: "记录下一步恢复动作、负责人、截止时间、验证方式和客户沟通口径。"
    }
  ];
  const demoPaidPilotRiskEscalationWeeklyReportExport = [
    "LingBase 商用交付风险升级周报",
    "",
    "一、本周阻塞事项",
    "- 阻塞编号：",
    "- 阻塞类型：技术 / 客户材料 / 验收 / 合规 / 商业决策",
    "- 当前状态：",
    "- 已尝试动作：",
    "",
    "二、影响范围",
    "- 影响时间线：",
    "- 影响客户体验：",
    "- 影响可靠性或数据安全：",
    "- 影响成交、续费或扩容：",
    "",
    "三、需要决策",
    "- 决策人：",
    "- 决策内容：",
    "- 最晚时间：",
    "- 不决策后果：",
    "",
    "四、恢复动作与客户沟通",
    "- LingBase 下一步：",
    "- 客户下一步：",
    "- 验证方式：",
    "- 对客户说法：",
    "",
    ...demoPaidPilotRiskEscalationWeeklyReport.map((item, index) =>
      `${index + 1}. ${item.label}\n负责人：${item.owner}\n升级重点：${item.detail}`
    )
  ].join("\n");
  const demoPaidPilotAcceptancePrepChecklist = [
    {
      label: "证据材料",
      owner: "客户成功 / 交付负责人",
      detail: "整理演示截图、API 调用记录、业务闭环样例、客户确认记录和交付物链接。"
    },
    {
      label: "指标证明",
      owner: "Engineering Lead / Reliability Operator",
      detail: "准备成功指标、可靠性结果、支持响应、风险恢复记录和异常说明。"
    },
    {
      label: "验收签字",
      owner: "销售负责人 / 客户项目负责人",
      detail: "确认客户业务负责人、IT 负责人、验收负责人和内部负责人是否具备签字条件。"
    },
    {
      label: "转化下一步",
      owner: "Founder / 客户成功",
      detail: "明确扩容、续费、私有化部署、暂停观察或风险修复的下一步路径。"
    }
  ];
  const demoPaidPilotAcceptancePrepChecklistExport = [
    "LingBase 商用交付验收准备清单",
    "",
    "一、验收证据",
    "- 业务闭环样例：",
    "- API / Dashboard 记录：",
    "- 客户确认记录：",
    "- 交付物链接：",
    "",
    "二、指标证明",
    "- 成功指标结果：",
    "- 可靠性结果：",
    "- 支持响应记录：",
    "- 异常和恢复说明：",
    "",
    "三、签字条件",
    "- 客户业务负责人：",
    "- 客户 IT 负责人：",
    "- 客户验收负责人：",
    "- LingBase 负责人：",
    "",
    "四、转化下一步",
    "- 建议路径：扩容 / 续费 / 私有化部署 / 暂停观察 / 风险修复",
    "- 商业机会：",
    "- 未决风险：",
    "- 下一次决策会议：",
    "",
    ...demoPaidPilotAcceptancePrepChecklist.map((item, index) =>
      `${index + 1}. ${item.label}\n负责人：${item.owner}\n准备重点：${item.detail}`
    )
  ].join("\n");
  const demoPaidPilotConversionRecommendation = [
    {
      label: "扩容",
      owner: "Founder / 销售负责人",
      detail: "当核心指标达标、客户信心高、业务场景仍有增量需求时，建议扩大用户、场景或调用量。"
    },
    {
      label: "续费",
      owner: "客户成功 / 客户项目负责人",
      detail: "当商用价值明确但客户暂不扩容时，建议续费保持当前范围并继续沉淀使用数据。"
    },
    {
      label: "私有化部署",
      owner: "Engineering Lead / 客户 IT",
      detail: "当客户对数据边界、内网、审计或系统集成有明确要求时，转入私有化部署评估。"
    },
    {
      label: "风险修复",
      owner: "Reliability Operator / 交付负责人",
      detail: "当关键指标未达标或客户信心不足时，先进入风险修复，明确恢复动作和二次验收时间。"
    }
  ];
  const demoPaidPilotConversionRecommendationExport = [
    "LingBase 商用交付转化建议",
    "",
    "一、验收结论",
    "- 客户是否验收通过：",
    "- 达标指标：",
    "- 未达标指标：",
    "- 客户信心：高 / 中 / 低",
    "",
    "二、推荐路径",
    "- 扩容：适合 / 不适合，原因：",
    "- 续费：适合 / 不适合，原因：",
    "- 私有化部署：适合 / 不适合，原因：",
    "- 风险修复：需要 / 不需要，原因：",
    "",
    "三、商业下一步",
    "- 推荐报价或范围：",
    "- 需要客户确认：",
    "- 需要 LingBase 准备：",
    "- 下一次决策会议：",
    "",
    "四、风险说明",
    "- 残余风险：",
    "- 不推进的损失：",
    "- 继续推进的条件：",
    "- 内部负责人：",
    "",
    ...demoPaidPilotConversionRecommendation.map((item, index) =>
      `${index + 1}. ${item.label}\n负责人：${item.owner}\n判断重点：${item.detail}`
    )
  ].join("\n");
  const demoPaidPilotCustomerSuccessHandoff = [
    {
      label: "交接对象",
      owner: "销售负责人 / 客户成功",
      detail: "确认客户业务负责人、IT 负责人、日常使用负责人、续费或扩容决策人。"
    },
    {
      label: "支持节奏",
      owner: "客户成功 / 支持负责人",
      detail: "明确周会、问题响应、故障升级、产品反馈和月度复盘节奏。"
    },
    {
      label: "持续指标",
      owner: "客户成功 / Engineering Lead",
      detail: "跟踪使用量、成功业务闭环、稳定性、支持响应、客户满意度和扩容信号。"
    },
    {
      label: "开放风险",
      owner: "Reliability Operator / 交付负责人",
      detail: "列出仍需关闭的技术风险、客户依赖、合规事项、私有化准备和商业承诺边界。"
    }
  ];
  const demoPaidPilotCustomerSuccessHandoffExport = [
    "LingBase 商用交付客户成功交接包",
    "",
    "一、交接对象",
    "- 客户业务负责人：",
    "- 客户 IT 负责人：",
    "- 日常使用负责人：",
    "- 续费或扩容决策人：",
    "",
    "二、支持节奏",
    "- 周会节奏：",
    "- 问题响应承诺：",
    "- 故障升级路径：",
    "- 产品反馈入口：",
    "",
    "三、持续指标",
    "- 使用量指标：",
    "- 业务闭环指标：",
    "- 稳定性指标：",
    "- 客户满意度或信心：",
    "",
    "四、开放风险与下一步",
    "- 未关闭风险：",
    "- 客户依赖：",
    "- LingBase 依赖：",
    "- 下一次复盘时间：",
    "",
    ...demoPaidPilotCustomerSuccessHandoff.map((item, index) =>
      `${index + 1}. ${item.label}\n负责人：${item.owner}\n交接重点：${item.detail}`
    )
  ].join("\n");
  const demoCustomerSuccessMonthlyReview = [
    {
      label: "使用情况",
      owner: "客户成功",
      detail: "复盘本月活跃项目、API 调用、核心用户、关键场景和使用变化。"
    },
    {
      label: "价值交付",
      owner: "销售负责人 / 客户业务负责人",
      detail: "确认本月完成的业务闭环、节省时间、降低风险、提升交付效率或客户认可。"
    },
    {
      label: "服务质量",
      owner: "支持负责人 / Reliability Operator",
      detail: "复盘响应时效、故障处理、未关闭问题、客户满意度和服务改进项。"
    },
    {
      label: "扩容机会",
      owner: "Founder / 客户成功",
      detail: "识别新增场景、更多用户、私有化需求、续费信号和需要创始人介入的机会。"
    }
  ];
  const demoCustomerSuccessMonthlyReviewExport = [
    "LingBase 客户成功月度复盘",
    "",
    "一、使用情况",
    "- 活跃项目：",
    "- API 调用或关键使用量：",
    "- 核心用户：",
    "- 使用变化：",
    "",
    "二、价值交付",
    "- 完成业务闭环：",
    "- 客户认可：",
    "- 节省时间或成本：",
    "- 降低风险：",
    "",
    "三、服务质量",
    "- 支持响应：",
    "- 故障或异常：",
    "- 未关闭问题：",
    "- 改进动作：",
    "",
    "四、扩容机会与下月计划",
    "- 新增场景：",
    "- 续费或扩容信号：",
    "- 需要客户确认：",
    "- 下月负责人动作：",
    "",
    ...demoCustomerSuccessMonthlyReview.map((item, index) =>
      `${index + 1}. ${item.label}\n负责人：${item.owner}\n复盘重点：${item.detail}`
    )
  ].join("\n");
  const demoCustomerSuccessExpansionBrief = [
    {
      label: "新增场景",
      owner: "客户成功 / 客户业务负责人",
      detail: "记录客户本月提出的新业务场景、使用痛点、关联部门和预计业务价值。"
    },
    {
      label: "更多用户",
      owner: "销售负责人 / 客户项目负责人",
      detail: "判断是否适合扩大到更多团队、角色、门店、子公司或外部协作方。"
    },
    {
      label: "私有化需求",
      owner: "Engineering Lead / 客户 IT",
      detail: "识别内网部署、审计、数据边界、系统集成和客户安全评审需求。"
    },
    {
      label: "商业时机",
      owner: "Founder / 销售负责人",
      detail: "确认预算窗口、决策链变化、报价时机、创始人跟进动作和不推进风险。"
    }
  ];
  const demoCustomerSuccessExpansionBriefExport = [
    "LingBase 客户成功扩容机会简报",
    "",
    "一、新增场景",
    "- 场景名称：",
    "- 业务部门：",
    "- 当前痛点：",
    "- 预计价值：",
    "",
    "二、更多用户",
    "- 可扩展团队：",
    "- 新增角色：",
    "- 使用边界：",
    "- 培训或支持需求：",
    "",
    "三、私有化或集成需求",
    "- 数据边界：",
    "- 内网或审计要求：",
    "- 系统集成对象：",
    "- 安全评审状态：",
    "",
    "四、商业跟进",
    "- 预算窗口：",
    "- 决策人：",
    "- 推荐报价或范围：",
    "- 创始人跟进动作：",
    "",
    ...demoCustomerSuccessExpansionBrief.map((item, index) =>
      `${index + 1}. ${item.label}\n负责人：${item.owner}\n简报重点：${item.detail}`
    )
  ].join("\n");
  const demoCustomerSuccessRenewalRiskBrief = [
    {
      label: "使用下降",
      owner: "客户成功",
      detail: "识别活跃项目、API 调用、核心用户或关键场景的下降趋势和触发原因。"
    },
    {
      label: "支持未闭环",
      owner: "支持负责人 / Reliability Operator",
      detail: "列出未关闭问题、重复故障、响应超时、客户不满和需要升级的服务缺口。"
    },
    {
      label: "价值证明不足",
      owner: "销售负责人 / 客户业务负责人",
      detail: "判断客户是否看不到业务价值、节省效果、风险降低或管理层认可。"
    },
    {
      label: "预算风险",
      owner: "Founder / 销售负责人",
      detail: "确认预算窗口、采购流程、竞品影响、合同风险和续费恢复动作。"
    }
  ];
  const demoCustomerSuccessRenewalRiskBriefExport = [
    "LingBase 客户成功续费风险简报",
    "",
    "一、使用下降",
    "- 下降指标：",
    "- 影响用户：",
    "- 触发原因：",
    "- 是否需要客户访谈：",
    "",
    "二、支持未闭环",
    "- 未关闭问题：",
    "- 重复故障：",
    "- 响应风险：",
    "- 升级负责人：",
    "",
    "三、价值证明不足",
    "- 客户未感知价值：",
    "- 缺少的数据或案例：",
    "- 需要补充的复盘材料：",
    "- 管理层沟通动作：",
    "",
    "四、预算与恢复动作",
    "- 预算窗口：",
    "- 采购或合同风险：",
    "- 竞品或替代方案：",
    "- 恢复动作和截止时间：",
    "",
    ...demoCustomerSuccessRenewalRiskBrief.map((item, index) =>
      `${index + 1}. ${item.label}\n负责人：${item.owner}\n风险重点：${item.detail}`
    )
  ].join("\n");
  const demoCustomerSuccessRecoveryPlan = [
    {
      label: "使用恢复",
      owner: "客户成功 / 客户项目负责人",
      detail: "安排关键用户回访、场景重启、使用培训和下周最低活跃目标。"
    },
    {
      label: "支持闭环",
      owner: "支持负责人 / Reliability Operator",
      detail: "关闭未解决问题，明确故障复盘、修复验收、响应承诺和升级路径。"
    },
    {
      label: "价值证明",
      owner: "销售负责人 / 客户业务负责人",
      detail: "补齐业务价值数据、节省案例、风险降低证据和管理层可读复盘材料。"
    },
    {
      label: "高层沟通",
      owner: "Founder / 销售负责人",
      detail: "安排创始人或负责人沟通，确认续费障碍、预算窗口、决策人和保护动作。"
    }
  ];
  const demoCustomerSuccessRecoveryPlanExport = [
    "LingBase 客户成功挽回计划",
    "",
    "一、使用恢复",
    "- 关键用户：",
    "- 需要重启的场景：",
    "- 培训或陪跑动作：",
    "- 下周最低活跃目标：",
    "",
    "二、支持闭环",
    "- 未解决问题：",
    "- 修复负责人：",
    "- 验收方式：",
    "- 对客户承诺：",
    "",
    "三、价值证明",
    "- 需要补齐的数据：",
    "- 可展示案例：",
    "- 管理层材料：",
    "- 价值复盘时间：",
    "",
    "四、高层沟通与续费保护",
    "- 需要参与的人：",
    "- 续费障碍：",
    "- 预算窗口：",
    "- 下一次决策动作：",
    "",
    ...demoCustomerSuccessRecoveryPlan.map((item, index) =>
      `${index + 1}. ${item.label}\n负责人：${item.owner}\n挽回动作：${item.detail}`
    )
  ].join("\n");
  const demoCustomerChurnWarningRules = [
    {
      label: "使用预警",
      owner: "客户成功",
      detail: "连续两周活跃项目、API 调用、核心用户或关键场景明显下降时触发。"
    },
    {
      label: "支持预警",
      owner: "支持负责人 / Reliability Operator",
      detail: "关键问题超过约定时间未关闭、重复故障出现或客户明确表达不满时触发。"
    },
    {
      label: "互动预警",
      owner: "销售负责人 / 客户成功",
      detail: "客户负责人不参加复盘、不回复关键确认或决策链出现降温时触发。"
    },
    {
      label: "商业预警",
      owner: "Founder / 销售负责人",
      detail: "价值证明不足、预算窗口延后、采购流程停滞或竞品介入时触发。"
    }
  ];
  const demoCustomerChurnWarningRulesExport = [
    "LingBase 客户流失预警规则",
    "",
    "一、使用预警",
    "- 触发信号：活跃项目 / API 调用 / 核心用户 / 关键场景下降",
    "- 观察周期：",
    "- 当前证据：",
    "- 触发后动作：启动客户成功挽回计划",
    "",
    "二、支持预警",
    "- 触发信号：未关闭问题 / 重复故障 / 响应超时 / 客户不满",
    "- 影响范围：",
    "- 升级负责人：",
    "- 触发后动作：进入支持闭环和故障复盘",
    "",
    "三、互动预警",
    "- 触发信号：不参会 / 不回复 / 决策人缺席 / 项目优先级下降",
    "- 关键联系人：",
    "- 恢复动作：",
    "- 触发后动作：安排负责人或创始人沟通",
    "",
    "四、商业预警",
    "- 触发信号：价值证明不足 / 预算延后 / 采购停滞 / 竞品介入",
    "- 商业影响：",
    "- 需要补强：",
    "- 触发后动作：补齐价值证明和续费保护动作",
    "",
    ...demoCustomerChurnWarningRules.map((item, index) =>
      `${index + 1}. ${item.label}\n负责人：${item.owner}\n触发规则：${item.detail}`
    )
  ].join("\n");
  const commercialLaunchInternalChecklist = [
    {
      label: "产品就绪",
      owner: "Product Operator / Engineering Lead",
      detail: "确认核心项目、API 密钥、认证、数据表、存储、SDK、Dashboard 和文档可稳定演示。"
    },
    {
      label: "生产验证",
      owner: "Reliability Operator",
      detail: "确认 Docker E2E、备份恢复、日志监控、限流、权限边界和生产环境变量。"
    },
    {
      label: "支持运营",
      owner: "客户成功 / 支持负责人",
      detail: "确认工单入口、响应节奏、故障升级、客户成功复盘、流失预警和挽回计划。"
    },
    {
      label: "销售资产",
      owner: "销售负责人 / Founder",
      detail: "确认演示脚本、内测邀请、报价边界、商用交付材料、案例话术和续费扩容动作。"
    },
    {
      label: "创始人审批",
      owner: "Founder",
      detail: "确认域名备案、服务商、定价、合同、收款开票、公开定位和上线窗口。"
    }
  ];
  const commercialLaunchInternalChecklistExport = [
    "LingBase 商用上线内部检查清单",
    "",
    "一、产品就绪",
    "- 核心功能可演示：",
    "- SDK / Quickstart：",
    "- Dashboard 关键流程：",
    "- 文档和交接材料：",
    "",
    "二、生产验证",
    "- Docker E2E：",
    "- 备份恢复：",
    "- 日志监控：",
    "- 权限和限流：",
    "",
    "三、支持运营",
    "- 工单入口：",
    "- 响应节奏：",
    "- 故障升级：",
    "- 客户成功复盘：",
    "",
    "四、销售资产",
    "- 演示脚本：",
    "- 内测邀请：",
    "- 报价边界：",
    "- 商用和转化材料：",
    "",
    "五、需要创始人审批",
    "- 域名 / 备案：",
    "- 服务商 / 密钥：",
    "- 定价 / 合同 / 收款开票：",
    "- 公开定位 / 上线窗口：",
    "",
    ...commercialLaunchInternalChecklist.map((item, index) =>
      `${index + 1}. ${item.label}\n负责人：${item.owner}\n检查重点：${item.detail}`
    )
  ].join("\n");
  const firstCustomerPilotSop = [
    {
      label: "线索进入",
      owner: "销售负责人 / Founder",
      detail: "记录客户来源、联系人、业务场景、AI 应用后端需求、预算信号和下一次沟通时间。"
    },
    {
      label: "客户筛选",
      owner: "Product Operator / 客户成功",
      detail: "判断客户是否有真实项目、明确数据边界、商用负责人、验收指标和付费可能。"
    },
    {
      label: "演示推进",
      owner: "销售负责人 / Engineering Lead",
      detail: "安排 10 分钟演示，记录痛点、技术问题、采购顾虑、商用范围和决策链。"
    },
    {
      label: "商用交付",
      owner: "Founder / 交付负责人",
      detail: "锁定商用范围、周期、负责人、周复盘节奏、验收指标、风险边界和报价口径。"
    },
    {
      label: "验收转化",
      owner: "客户成功 / 销售负责人",
      detail: "准备验收证据，判断扩容、续费、私有化部署或风险修复，并安排下一次商业动作。"
    }
  ];
  const firstCustomerPilotSopExport = [
    "LingBase 首批客户商用 SOP",
    "",
    "一、线索进入",
    "- 客户来源：",
    "- 联系人和角色：",
    "- AI 应用或后端需求：",
    "- 下一次沟通时间：",
    "",
    "二、客户筛选",
    "- 是否有真实项目：",
    "- 商用负责人：",
    "- 数据边界：",
    "- 验收指标：",
    "",
    "三、演示推进",
    "- 演示时间：",
    "- 演示重点：",
    "- 客户痛点：",
    "- 决策链和顾虑：",
    "",
    "四、商用交付",
    "- 商用范围：",
    "- 商用周期：",
    "- 双方负责人：",
    "- 周复盘节奏：",
    "",
    "五、验收转化",
    "- 验收证据：",
    "- 推荐转化路径：",
    "- 未关闭风险：",
    "- 下一步商业动作：",
    "",
    ...firstCustomerPilotSop.map((item, index) =>
      `${index + 1}. ${item.label}\n负责人：${item.owner}\n执行重点：${item.detail}`
    )
  ].join("\n");
  const salesDemoScriptPackage = [
    {
      label: "开场定位",
      owner: "Founder / 销售负责人",
      detail: "用 60 秒说明 LingBase 是面向中国团队的 AI 应用后端底座，重点解决可落地、可交付、可运营。"
    },
    {
      label: "客户确认",
      owner: "销售负责人",
      detail: "确认客户当前 AI 项目、数据边界、上线压力、团队角色、已有工具和最急的交付阻塞。"
    },
    {
      label: "演示路径",
      owner: "Engineering Lead / Product Operator",
      detail: "按项目创建、数据服务、认证权限、自动化总控台、交付模板和本地化运营材料顺序演示。"
    },
    {
      label: "异议处理",
      owner: "Founder / 客户成功",
      detail: "回应国内可用性、私有化、数据安全、价格、迁移成本和是否能替代现有工具的顾虑。"
    },
    {
      label: "下一步收口",
      owner: "销售负责人 / Founder",
      detail: "把客户反馈转成商用范围、验收指标、商用交付报价、双方负责人和下次会议时间。"
    }
  ];
  const salesDemoScriptPackageExport = [
    "LingBase 销售演示脚本包",
    "",
    "一、60 秒开场",
    "我们做的是面向中国团队的 AI 应用后端底座。不是只给开发者一个数据库，而是把认证、数据、自动化运营、交付模板和 AI 员工总控台放在一起，让 AI 应用能更快从演示走到真实交付。",
    "",
    "二、客户确认问题",
    "- 你们现在最想落地的 AI 应用是什么？",
    "- 数据、权限、部署、运营里最卡的是哪一环？",
    "- 这个项目有没有明确上线时间和负责人？",
    "- 如果商用成功，验收指标是什么？",
    "",
    "三、现场演示路径",
    "- 项目和 API 能力：创建项目、接口、密钥和状态总览",
    "- 数据和权限：表结构、认证、安全边界和本地化部署口径",
    "- 运营控制台：队列、运行记录、审批门槛和交接日志",
    "- 商业交付：上线清单、客户商用 SOP、客户成功预警和复制模板",
    "",
    "四、常见异议回应",
    "- 国内可用性：优先支持国内可达模型、私有化和服务商替换",
    "- 数据安全：按项目隔离、密钥管控、审计记录和可部署边界",
    "- 成本顾虑：先做商用交付，用明确验收指标判断是否扩容",
    "- 替代疑问：不是复制海外通用后端平台，而是融合中国客户交付、AI 员工和运营闭环",
    "",
    "五、下一步收口",
    "- 商用范围：",
    "- 验收指标：",
    "- 商用周期：",
    "- 双方负责人：",
    "- 下次会议时间：",
    "- 需要创始人确认：",
    "",
    ...salesDemoScriptPackage.map((item, index) =>
      `${index + 1}. ${item.label}\n负责人：${item.owner}\n执行重点：${item.detail}`
    )
  ].join("\n");
  const firstDealPilotProposalPackage = [
    {
      label: "商用范围",
      owner: "销售负责人 / Product Operator",
      detail: "把客户需求收敛成 1 个核心业务场景、2 到 3 个关键能力和明确不做的边界。"
    },
    {
      label: "成功指标",
      owner: "客户成功 / Founder",
      detail: "定义验收指标、业务证据、上线时间、客户负责人和每周复盘要看的数据。"
    },
    {
      label: "交付排期",
      owner: "Engineering Lead / 交付负责人",
      detail: "拆成准备、配置、联调、演示、试运行、验收 6 个阶段，并写明双方输入物。"
    },
    {
      label: "价格锚点",
      owner: "Founder / 销售负责人",
      detail: "给出商用交付价格、包含内容、超出范围计费、续费路径和扩容口径。"
    },
    {
      label: "审批收口",
      owner: "Founder",
      detail: "列出需要创始人确认的报价、承诺、交付风险、客户可公开程度和合同下一步。"
    }
  ];
  const firstDealPilotProposalPackageExport = [
    "LingBase 首单商用交付方案包",
    "",
    "一、商用范围",
    "- 核心业务场景：",
    "- 本次交付能力：",
    "- 明确不做的边界：",
    "- 客户现有系统或数据来源：",
    "",
    "二、成功指标",
    "- 验收指标：",
    "- 业务证据：",
    "- 上线时间：",
    "- 客户负责人：",
    "- 每周复盘数据：",
    "",
    "三、交付排期",
    "- 准备阶段：",
    "- 配置阶段：",
    "- 联调阶段：",
    "- 演示阶段：",
    "- 试运行阶段：",
    "- 验收阶段：",
    "",
    "四、价格锚点",
    "- 商用交付价格：",
    "- 包含内容：",
    "- 超出范围计费：",
    "- 续费路径：",
    "- 扩容口径：",
    "",
    "五、审批收口",
    "- 需要创始人确认的报价：",
    "- 需要创始人确认的交付承诺：",
    "- 未关闭风险：",
    "- 是否可作为案例：",
    "- 合同或付款下一步：",
    "",
    ...firstDealPilotProposalPackage.map((item, index) =>
      `${index + 1}. ${item.label}\n负责人：${item.owner}\n执行重点：${item.detail}`
    )
  ].join("\n");
  const firstDealContractPaymentChecklist = [
    {
      label: "合同条款",
      owner: "Founder / 法务顾问",
      detail: "确认主体信息、服务范围、交付边界、知识产权、保密、违约、终止和争议处理。"
    },
    {
      label: "发票流程",
      owner: "财务负责人 / Founder",
      detail: "确认开票主体、税号、发票类型、开票时间、付款账户和客户内部付款流程。"
    },
    {
      label: "付款触发",
      owner: "销售负责人 / 客户成功",
      detail: "写清预付款、启动条件、验收付款、逾期处理、暂停交付和续费触发条件。"
    },
    {
      label: "交付承诺",
      owner: "Engineering Lead / 交付负责人",
      detail: "对齐交付物、响应时限、数据边界、排除事项、验收证据和风险升级路径。"
    },
    {
      label: "审批归档",
      owner: "Founder",
      detail: "归档合同版本、报价、客户确认、付款截图、发票记录、交付承诺和上线审批。"
    }
  ];
  const firstDealContractPaymentChecklistExport = [
    "LingBase 首单合同与收款检查清单",
    "",
    "一、合同条款",
    "- 合同主体：",
    "- 服务范围：",
    "- 交付边界：",
    "- 知识产权：",
    "- 保密条款：",
    "- 违约和终止：",
    "",
    "二、发票流程",
    "- 开票主体：",
    "- 客户税号：",
    "- 发票类型：",
    "- 开票时间：",
    "- 收款账户：",
    "- 客户内部付款流程：",
    "",
    "三、付款触发",
    "- 预付款比例或金额：",
    "- 启动条件：",
    "- 验收付款条件：",
    "- 逾期处理：",
    "- 暂停交付条件：",
    "- 续费触发条件：",
    "",
    "四、交付承诺",
    "- 交付物：",
    "- 响应时限：",
    "- 数据边界：",
    "- 排除事项：",
    "- 验收证据：",
    "- 风险升级路径：",
    "",
    "五、审批归档",
    "- 合同版本：",
    "- 报价版本：",
    "- 客户确认记录：",
    "- 付款截图或银行回单：",
    "- 发票记录：",
    "- 创始人最终确认：",
    "",
    ...firstDealContractPaymentChecklist.map((item, index) =>
      `${index + 1}. ${item.label}\n负责人：${item.owner}\n检查重点：${item.detail}`
    )
  ].join("\n");
  const filteredDemoReadinessChecks = demoReadiness?.checks.filter((check) =>
    demoReadinessFilter === "all" ? true : check.status === demoReadinessFilter
  ).sort((left, right) => {
    const priorityOrder = { high: 0, medium: 1, low: 2 };
    return priorityOrder[left.recoveryAction.priority] - priorityOrder[right.recoveryAction.priority];
  }) ?? [];
  const filteredDemoReadinessHistory = demoReadiness?.history.filter((entry) =>
    demoReadinessFilter === "all" ? true : entry.status === demoReadinessFilter
  ) ?? [];
  const demoPrepOwnerFilterOptions: Array<{ label: string; value: DemoPrepOwnerFilter }> = [
    { label: "全部负责人", value: "all" },
    ...Array.from(new Set(demoReadiness?.prepChecklist.map((item) => item.ownerRole) ?? [])).map((ownerRole) => ({
      label: ownerRole,
      value: ownerRole
    }))
  ];
  const filteredDemoPrepChecklist = demoReadiness?.prepChecklist.filter((item) =>
    (demoPrepFilter === "all" ? true : item.state === demoPrepFilter) &&
    (demoPrepOwnerFilter === "all" ? true : item.ownerRole === demoPrepOwnerFilter)
  ) ?? [];
  const activeDemoPrepFilterLabel = demoPrepFilterOptions.find((option) => option.value === demoPrepFilter)?.label ?? "当前筛选";
  const activeDemoPrepOwnerFilterLabel = demoPrepOwnerFilterOptions.find((option) => option.value === demoPrepOwnerFilter)?.label ?? "当前负责人";
  const demoPrepChecklistExport = demoReadiness ? [
    `演示前清单（${activeDemoPrepFilterLabel} / ${activeDemoPrepOwnerFilterLabel} ${filteredDemoPrepChecklist.length}/${demoReadiness.prepChecklist.length}）`,
    ...filteredDemoPrepChecklist.map((item, index) =>
      `${index + 1}. ${prepStateLabel[item.state]} / ${recoveryPriorityLabel[item.priority]} / ${item.label}: ${item.action}\n负责人：${item.ownerRole}\n责任重点：${item.ownerFocus}\n状态说明：${item.stateDetail}\n命令或提示：${item.command}\nRunbook：${item.docPath}`
    )
  ].join("\n") : "";
  const groupedDemoPrepChecklistExport = demoReadiness ? [
    `演示前清单按负责人分组（${activeDemoPrepFilterLabel} / ${activeDemoPrepOwnerFilterLabel} ${filteredDemoPrepChecklist.length}/${demoReadiness.prepChecklist.length}）`,
    ...demoPrepOwnerFilterOptions
      .filter((option) => option.value !== "all")
      .map((option) => {
        const ownerItems = filteredDemoPrepChecklist.filter((item) => item.ownerRole === option.value);

        if (ownerItems.length === 0) {
          return "";
        }

        return [
          "",
          `${option.label}（${ownerItems.length}项）`,
          ...ownerItems.map((item, index) =>
            `${index + 1}. ${prepStateLabel[item.state]} / ${recoveryPriorityLabel[item.priority]} / ${item.label}\n责任重点：${item.ownerFocus}\n处理动作：${item.action}\n状态说明：${item.stateDetail}\n命令或提示：${item.command}\nRunbook：${item.docPath}`
          )
        ].join("\n");
      })
      .filter(Boolean)
  ].join("\n") : "";
  const showDemoReadinessBlockers = demoReadinessFilter === "all" || demoReadinessFilter === "blocked";
  const showDemoReadinessWarnings = demoReadinessFilter === "all" || demoReadinessFilter === "warning";

  return (
    <section className="control-console">
      <div className="panel control-hero">
        <div className="panel-heading">
          <div>
            <p>AI 团队执行中心</p>
            <h2>项目总控台</h2>
          </div>
          <PlayCircle size={22} />
        </div>
        <div className="control-metrics">
          <MetricTile
            label="自动执行"
            value={props.automationStatus?.mode.toUpperCase() ?? "LOCAL"}
            detail={props.automationStatus?.cadence ?? "本地演示数据"}
          />
          <MetricTile
            label="可自动做"
            value={`${props.automationStatus?.health.availableCapabilities ?? capabilities.filter((capability) => capability.status === "available").length}`}
            detail="当前 AI 员工可自行推进的能力"
          />
          <MetricTile
            label="需你拍板"
            value={`${props.automationStatus?.health.approvalRequests ?? approvalRequests.length}`}
            detail="需要负责人确认的事项"
          />
          <MetricTile
            label="受阻"
            value={`${props.automationStatus?.health.blockedItems ?? queue.filter((item) => item.status === "blocked").length}`}
            detail="等待环境、账号或审批的事项"
          />
          <MetricTile label="提醒" value={`${activeWarnings.length}`} detail="上线前需要处理的运行项" />
        </div>
        <div className="control-command">
          <code>{automationCommand}</code>
          <button type="button" disabled={props.disabled} onClick={() => void props.copyText(automationCommand)}>
            复制指令
          </button>
        </div>
        {props.automationStatus ? (
          <div className="control-summary">
            <span>最近完成：{props.automationStatus.lastCompletedCommit}</span>
            <span>下一步：{props.automationStatus.nextRecommendedAction}</span>
          </div>
        ) : null}
        {demoReadiness ? (
          <div className={`demo-readiness ${demoReadiness.status}`}>
            <div className="demo-readiness-title">
              <div>
                <small>演示状态</small>
                <strong>{demoReadiness.title}</strong>
                <span>{demoReadiness.summary}</span>
              </div>
              <div className="demo-readiness-actions">
                <em>{demoReadiness.status}</em>
                <button type="button" disabled={props.disabled} onClick={() => void props.copyText(demoReadinessHandoff)}>
                  复制交接摘要
                </button>
              </div>
            </div>
            {demoExecutiveSummary ? (
              <div className="demo-executive-summary">
                <div>
                  <small>执行摘要</small>
                  <strong>{demoExecutiveSummary.headline}</strong>
                  <span>{demoExecutiveSummary.topRisk}</span>
                </div>
                <div className="demo-executive-metrics">
                  <span>待处理 {demoExecutiveSummary.pendingCount}</span>
                  <span>待复验 {demoExecutiveSummary.recheckCount}</span>
                  <span>已就绪 {demoExecutiveSummary.readyCount}</span>
                </div>
                <div className="demo-executive-owner">
                  <small>下一负责人</small>
                  <strong>{demoExecutiveSummary.nextOwner}</strong>
                </div>
                <button type="button" disabled={props.disabled} onClick={() => void props.copyText(demoExecutiveSummaryExport)}>
                  复制执行摘要
                </button>
              </div>
            ) : null}
            {demoRiskExplanation ? (
              <div className={`demo-risk-explanation ${demoRiskExplanation.level}`}>
                <div>
                  <small>风险解释</small>
                  <strong>{demoRiskExplanation.plainReason}</strong>
                  <span>{demoRiskExplanation.customerImpact}</span>
                </div>
                <div>
                  <small>降级方案</small>
                  <span>{demoRiskExplanation.downgradePath}</span>
                </div>
                <div>
                  <small>审批边界</small>
                  <span>{demoRiskExplanation.approvalNeeded}</span>
                </div>
                <div>
                  <small>客户话术</small>
                  {demoRiskExplanation.talkingPoints.map((point) => (
                    <span key={point}>{point}</span>
                  ))}
                </div>
                <div className="demo-risk-actions">
                  <em>{demoRiskExplanation.ownerRole}</em>
                  <button type="button" disabled={props.disabled} onClick={() => void props.copyText(demoTalkingPointsExport)}>
                    复制客户话术
                  </button>
                </div>
              </div>
            ) : null}
            {demoFollowUpActions.length > 0 ? (
              <div className="demo-follow-up">
                <div className="demo-follow-up-title">
                  <small>会后行动</small>
                  <button type="button" disabled={props.disabled} onClick={() => void props.copyText(demoFollowUpExport)}>
                    复制会后行动
                  </button>
                </div>
                {demoFollowUpActions.map((action) => (
                  <article key={`${action.ownerRole}-${action.title}`} className="demo-follow-up-item">
                    <strong>{action.title}</strong>
                    <span>{action.ownerRole} - {action.timing}</span>
                    <small>{action.action}</small>
                    <small>{action.customerNote}</small>
                  </article>
                ))}
              </div>
            ) : null}
            {demoDebriefTemplate ? (
              <div className="demo-debrief">
                <div className="demo-debrief-title">
                  <small>{demoDebriefTemplate.title}</small>
                  <div className="demo-debrief-actions">
                    <button type="button" disabled={props.disabled} onClick={() => void props.copyText(demoDebriefExport)}>
                      复制复盘模板
                    </button>
                    <button type="button" disabled={props.disabled} onClick={() => void props.copyText(demoDebriefPackageExport)}>
                      复制复盘包
                    </button>
                    <button type="button" disabled={props.disabled} onClick={() => void props.copyText(demoDebriefRouteExport)}>
                      复制分发路线
                    </button>
                  </div>
                </div>
                <div className="demo-debrief-package-summary" aria-label="演示复盘包摘要">
                  {demoDebriefPackageSummary.map((item) => (
                    <span key={item.label}>
                      <small>{item.label}</small>
                      <strong>{item.value}</strong>
                    </span>
                  ))}
                </div>
                <div className="demo-debrief-owner-routes" aria-label="演示复盘包分发路线">
                  {demoDebriefOwnerRoutes.map((route) => (
                    <article key={route.title}>
                      <small>{route.title}</small>
                      <strong>{route.owner}</strong>
                      <span>{route.recipient}</span>
                      <em>{route.action}</em>
                    </article>
                  ))}
                </div>
                <div className="demo-customer-recap">
                  <div>
                    <small>客户会后纪要</small>
                    <strong>演示后可直接发送给客户的跟进草稿</strong>
                    <span>包含演示范围、当前边界、会后事项和生产承诺边界。</span>
                  </div>
                  <button type="button" disabled={props.disabled} onClick={() => void props.copyText(demoCustomerRecapDraft)}>
                    复制客户纪要
                  </button>
                  <button type="button" disabled={props.disabled} onClick={() => void props.copyText(demoRecapChecklistExport)}>
                    复制检查清单
                  </button>
                  <button type="button" disabled={props.disabled} onClick={() => void props.copyText(demoApprovalHandoffExport)}>
                    复制审批交接
                  </button>
                </div>
                <div className="demo-recap-send-checklist" aria-label="客户纪要发送前检查清单">
                  {demoRecapSendChecklist.map((item) => (
                    <span key={item.label}>
                      <small>{item.label}</small>
                      <strong>{item.detail}</strong>
                    </span>
                  ))}
                </div>
                <div className="demo-approval-handoff" aria-label="演示审批交接摘要">
                  {demoApprovalHandoffSummary.map((item) => (
                    <article key={item.label}>
                      <small>{item.label}</small>
                      <strong>{item.owner}</strong>
                      <span>{item.decision}</span>
                      <em>{item.blocker}</em>
                    </article>
                  ))}
                </div>
                <div className="demo-next-meeting-agenda" aria-label="下一次客户会议议程">
                  <div>
                    <small>下一次客户会议</small>
                    <strong>把纪要、审批和验证阻塞转成会议议程</strong>
                    <span>适合发给客户项目负责人、销售、实施和客户 IT 一起确认。</span>
                  </div>
                  <button type="button" disabled={props.disabled} onClick={() => void props.copyText(demoNextMeetingAgendaExport)}>
                    复制会议议程
                  </button>
                </div>
                <div className="demo-next-meeting-items">
                  {demoNextMeetingAgenda.map((item) => (
                    <article key={item.topic}>
                      <small>{item.topic}</small>
                      <strong>{item.owner}</strong>
                      <span>{item.outcome}</span>
                    </article>
                  ))}
                </div>
                <div className="demo-next-meeting-invite">
                  <div>
                    <small>会议邀约草稿</small>
                    <strong>可直接发给客户项目负责人和客户 IT</strong>
                    <span>包含会议目标、建议参会人和会前确认材料。</span>
                  </div>
                  <button type="button" disabled={props.disabled} onClick={() => void props.copyText(demoNextMeetingInviteDraft)}>
                    复制会议邀约
                  </button>
                </div>
                <div className="demo-next-meeting-prep">
                  <div>
                    <small>会前准备清单</small>
                    <strong>开会前团队必须准备的材料</strong>
                    <span>覆盖验证路径、客户场景、环境权限和会议材料。</span>
                  </div>
                  <button type="button" disabled={props.disabled} onClick={() => void props.copyText(demoNextMeetingPrepExport)}>
                    复制准备清单
                  </button>
                </div>
                <div className="demo-next-meeting-prep-items">
                  {demoNextMeetingPrepChecklist.map((item) => (
                    <article key={item.label}>
                      <small>{item.label}</small>
                      <strong>{item.owner}</strong>
                      <span>{item.detail}</span>
                    </article>
                  ))}
                </div>
                <div className="demo-validation-owner-matrix">
                  <div>
                    <small>验证责任人矩阵</small>
                    <strong>每个验证动作都绑定主责、协同和交付物</strong>
                    <span>适合会前同步给内部团队和客户侧项目负责人，减少验证会现场临时找人。</span>
                  </div>
                  <button type="button" disabled={props.disabled} onClick={() => void props.copyText(demoValidationOwnerMatrixExport)}>
                    复制责任矩阵
                  </button>
                </div>
                <div className="demo-validation-owner-items">
                  {demoValidationOwnerMatrix.map((item) => (
                    <article key={item.task}>
                      <small>{item.task}</small>
                      <strong>主责：{item.primary}</strong>
                      <span>协同：{item.support}</span>
                      <em>{item.deliverable}</em>
                    </article>
                  ))}
                </div>
                <div className="demo-validation-decision-log">
                  <div>
                    <small>客户验证决策记录</small>
                    <strong>把批准、待补充和阻塞事项留在同一张会后记录里</strong>
                    <span>适合会后发给创始人、销售、实施和客户侧项目负责人同步。</span>
                  </div>
                  <button type="button" disabled={props.disabled} onClick={() => void props.copyText(demoValidationDecisionLogExport)}>
                    复制决策记录
                  </button>
                </div>
                <div className="demo-validation-decision-items">
                  {demoValidationDecisionLog.map((item) => (
                    <article key={item.decision}>
                      <small>{item.status}</small>
                      <strong>{item.decision}</strong>
                      <span>负责人：{item.owner}</span>
                      <em>{item.nextStep}</em>
                    </article>
                  ))}
                </div>
                <div className="demo-validation-follow-up">
                  <div>
                    <small>会后跟进追踪器</small>
                    <strong>把每个会后动作绑定负责人、截止时间和客户侧下一步</strong>
                    <span>适合销售、实施、工程和客户成功每天同步验证推进状态。</span>
                  </div>
                  <button type="button" disabled={props.disabled} onClick={() => void props.copyText(demoValidationFollowUpExport)}>
                    复制跟进追踪
                  </button>
                </div>
                <div className="demo-validation-follow-up-items">
                  {demoValidationFollowUpTracker.map((item) => (
                    <article key={item.action}>
                      <small>{item.due}</small>
                      <strong>{item.action}</strong>
                      <span>负责人：{item.owner}</span>
                      <em>{item.customerNext}</em>
                    </article>
                  ))}
                </div>
                <div className="demo-follow-up-risk-escalation">
                  <div>
                    <small>跟进风险升级</small>
                    <strong>逾期、阻塞和需审批事项直接升级到对应负责人</strong>
                    <span>适合每天站会或客户群同步前检查，避免验证事项沉没。</span>
                  </div>
                  <button type="button" disabled={props.disabled} onClick={() => void props.copyText(demoFollowUpRiskEscalationExport)}>
                    复制升级表
                  </button>
                </div>
                <div className="demo-follow-up-risk-items">
                  {demoFollowUpRiskEscalations.map((item) => (
                    <article key={item.risk}>
                      <small>{item.risk}</small>
                      <strong>{item.trigger}</strong>
                      <span>升级给：{item.escalateTo}</span>
                      <em>{item.action}</em>
                    </article>
                  ))}
                </div>
                <div className="demo-escalation-owner-briefing">
                  <div>
                    <small>升级负责人简报</small>
                    <strong>每个负责人只看自己要审批、解阻和沟通的内容</strong>
                    <span>适合会后发给创始人、客户 IT、交付负责人和销售负责人快速对齐。</span>
                  </div>
                  <button type="button" disabled={props.disabled} onClick={() => void props.copyText(demoEscalationOwnerBriefingExport)}>
                    复制负责人简报
                  </button>
                </div>
                <div className="demo-escalation-owner-items">
                  {demoEscalationOwnerBriefings.map((item) => (
                    <article key={item.owner}>
                      <small>{item.owner}</small>
                      <strong>{item.focus}</strong>
                      <span>确认：{item.approve}</span>
                      <em>沟通：{item.communicate}</em>
                    </article>
                  ))}
                </div>
                <div className="demo-customer-pilot-readiness">
                  <div>
                    <small>客户商用就绪摘要</small>
                    <strong>把客户下一步归到商用、私有化准备、再验证或暂缓推进</strong>
                    <span>适合会后给团队和客户侧项目负责人确认下一步路径。</span>
                  </div>
                  <button type="button" disabled={props.disabled} onClick={() => void props.copyText(demoCustomerPilotReadinessExport)}>
                    复制就绪摘要
                  </button>
                </div>
                <div className="demo-customer-pilot-readiness-items">
                  {demoCustomerPilotReadinessSummary.map((item) => (
                    <article key={item.path}>
                      <small>{item.status}</small>
                      <strong>{item.path}</strong>
                      <span>{item.criteria}</span>
                      <em>{item.nextAction}</em>
                    </article>
                  ))}
                </div>
                <div className="demo-pilot-launch-checklist">
                  <div>
                    <small>商用启动清单</small>
                    <strong>把商用判断落到范围、指标、节奏和回滚标准</strong>
                    <span>适合商用启动前给客户项目负责人和内部交付团队逐项确认。</span>
                  </div>
                  <button type="button" disabled={props.disabled} onClick={() => void props.copyText(demoPilotLaunchChecklistExport)}>
                    复制启动清单
                  </button>
                </div>
                <div className="demo-pilot-launch-items">
                  {demoPilotLaunchChecklist.map((item) => (
                    <article key={item.item}>
                      <small>{item.item}</small>
                      <strong>{item.owner}</strong>
                      <span>{item.requirement}</span>
                      <em>{item.doneWhen}</em>
                    </article>
                  ))}
                </div>
                <div className="demo-pilot-success-scorecard">
                  <div>
                    <small>商用成功评分卡</small>
                    <strong>用业务、可靠性、支持响应和客户信心判断商用是否成功</strong>
                    <span>适合商用复盘时给客户侧负责人、Founder 和交付团队统一口径。</span>
                  </div>
                  <button type="button" disabled={props.disabled} onClick={() => void props.copyText(demoPilotSuccessScorecardExport)}>
                    复制评分卡
                  </button>
                </div>
                <div className="demo-pilot-success-items">
                  {demoPilotSuccessScorecard.map((item) => (
                    <article key={item.signal}>
                      <small>{item.signal}</small>
                      <strong>{item.target}</strong>
                      <span>负责人：{item.owner}</span>
                      <em>{item.evidence}</em>
                    </article>
                  ))}
                </div>
                <div className="demo-pilot-expansion-recommendation">
                  <div>
                    <small>商用扩展建议</small>
                    <strong>把成功商用转成扩大使用、商用交付或私有化规划</strong>
                    <span>适合商用复盘后给 Founder、销售和客户成功确认商业下一步。</span>
                  </div>
                  <button type="button" disabled={props.disabled} onClick={() => void props.copyText(demoPilotExpansionRecommendationExport)}>
                    复制扩展建议
                  </button>
                </div>
                <div className="demo-pilot-expansion-items">
                  {demoPilotExpansionRecommendations.map((item) => (
                    <article key={item.path}>
                      <small>{item.path}</small>
                      <strong>{item.trigger}</strong>
                      <span>负责人：{item.owner}</span>
                      <em>{item.recommendation}</em>
                    </article>
                  ))}
                </div>
                <div className="demo-paid-pilot-offer-brief">
                  <div>
                    <small>商用交付报价简报</small>
                    <strong>把范围、价格边界、成功条款和审批门槛打包给销售</strong>
                    <span>适合从成功商用转入商务确认前，先完成内部报价和交付边界对齐。</span>
                  </div>
                  <button type="button" disabled={props.disabled} onClick={() => void props.copyText(demoPaidPilotOfferBriefExport)}>
                    复制报价简报
                  </button>
                </div>
                <div className="demo-paid-pilot-offer-items">
                  {demoPaidPilotOfferBrief.map((item) => (
                    <article key={item.item}>
                      <small>{item.item}</small>
                      <strong>{item.owner}</strong>
                      <span>{item.detail}</span>
                    </article>
                  ))}
                </div>
                <div className="demo-paid-pilot-approval-checklist">
                  <div>
                    <small>商用交付审批清单</small>
                    <strong>销售对外发范围、价格、条款和交付承诺前先过内部审批</strong>
                    <span>适合报价前给 Founder、销售、客户成功和交付负责人逐项确认。</span>
                  </div>
                  <button type="button" disabled={props.disabled} onClick={() => void props.copyText(demoPaidPilotApprovalChecklistExport)}>
                    复制审批清单
                  </button>
                </div>
                <div className="demo-paid-pilot-approval-items">
                  {demoPaidPilotApprovalChecklist.map((item) => (
                    <article key={item.approval}>
                      <small>{item.approval}</small>
                      <strong>{item.owner}</strong>
                      <span>{item.requirement}</span>
                      <em>{item.gate}</em>
                    </article>
                  ))}
                </div>
                <div className="demo-paid-pilot-customer-message">
                  <div>
                    <small>商用交付客户消息</small>
                    <strong>审批完成后给客户确认范围、条款、下一步和决策请求</strong>
                    <span>适合销售在正式报价前发送给客户项目负责人做口径确认。</span>
                  </div>
                  <button type="button" disabled={props.disabled} onClick={() => void props.copyText(demoPaidPilotCustomerMessage)}>
                    复制客户消息
                  </button>
                </div>
                <div className="demo-paid-pilot-customer-message-preview">
                  <article>
                    <small>消息内容</small>
                    <strong>商用交付方案确认</strong>
                    <span>覆盖商用范围、成功指标、双方确认事项和客户决策请求。</span>
                    <em>客户确认后，再发送正式报价、交付计划和启动会议时间。</em>
                  </article>
                </div>
                <div className="demo-paid-pilot-kickoff-agenda">
                  <div>
                    <small>商用交付启动会议议程</small>
                    <strong>客户接受后锁定参会人、范围、时间线、指标和检查点</strong>
                    <span>适合启动会前发给客户项目负责人、客户 IT 和内部交付团队。</span>
                  </div>
                  <button type="button" disabled={props.disabled} onClick={() => void props.copyText(demoPaidPilotKickoffAgendaExport)}>
                    复制启动议程
                  </button>
                </div>
                <div className="demo-paid-pilot-kickoff-items">
                  {demoPaidPilotKickoffAgenda.map((item) => (
                    <article key={item.topic}>
                      <small>{item.topic}</small>
                      <strong>{item.owner}</strong>
                      <span>{item.outcome}</span>
                    </article>
                  ))}
                </div>
                <div className="demo-paid-pilot-kickoff-recap">
                  <div>
                    <small>商用交付启动会纪要</small>
                    <strong>会后沉淀范围、负责人、时间线、指标、风险和下一检查点</strong>
                    <span>适合启动会结束后发给客户项目负责人和内部交付团队确认，避免口头承诺丢失。</span>
                  </div>
                  <button type="button" disabled={props.disabled} onClick={() => void props.copyText(demoPaidPilotKickoffRecapExport)}>
                    复制启动纪要
                  </button>
                </div>
                <div className="demo-paid-pilot-kickoff-recap-items">
                  {demoPaidPilotKickoffRecap.map((item) => (
                    <article key={item.label}>
                      <small>{item.label}</small>
                      <strong>{item.owner}</strong>
                      <span>{item.detail}</span>
                    </article>
                  ))}
                </div>
                <div className="demo-paid-pilot-weekly-review">
                  <div>
                    <small>商用交付周复盘</small>
                    <strong>每周追踪进展、阻塞、指标、负责人动作和客户信心</strong>
                    <span>适合客户成功、交付和销售在每周复盘后同步给创始人和客户项目负责人。</span>
                  </div>
                  <button type="button" disabled={props.disabled} onClick={() => void props.copyText(demoPaidPilotWeeklyReviewExport)}>
                    复制周复盘
                  </button>
                </div>
                <div className="demo-paid-pilot-weekly-review-items">
                  {demoPaidPilotWeeklyReview.map((item) => (
                    <article key={item.label}>
                      <small>{item.label}</small>
                      <strong>{item.owner}</strong>
                      <span>{item.detail}</span>
                    </article>
                  ))}
                </div>
                <div className="demo-paid-pilot-risk-escalation-weekly-report">
                  <div>
                    <small>商用交付风险升级周报</small>
                    <strong>把阻塞事项、影响范围、决策请求和恢复动作定期上报</strong>
                    <span>适合每周发给创始人、客户项目负责人和交付负责人，保证风险有人决策、有人恢复。</span>
                  </div>
                  <button type="button" disabled={props.disabled} onClick={() => void props.copyText(demoPaidPilotRiskEscalationWeeklyReportExport)}>
                    复制风险周报
                  </button>
                </div>
                <div className="demo-paid-pilot-risk-escalation-weekly-report-items">
                  {demoPaidPilotRiskEscalationWeeklyReport.map((item) => (
                    <article key={item.label}>
                      <small>{item.label}</small>
                      <strong>{item.owner}</strong>
                      <span>{item.detail}</span>
                    </article>
                  ))}
                </div>
                <div className="demo-paid-pilot-acceptance-prep-checklist">
                  <div>
                    <small>商用交付验收准备清单</small>
                    <strong>验收前整理证据、指标、签字条件、残余风险和转化下一步</strong>
                    <span>适合客户验收会前发给销售、客户成功、交付和客户项目负责人对齐。</span>
                  </div>
                  <button type="button" disabled={props.disabled} onClick={() => void props.copyText(demoPaidPilotAcceptancePrepChecklistExport)}>
                    复制验收清单
                  </button>
                </div>
                <div className="demo-paid-pilot-acceptance-prep-checklist-items">
                  {demoPaidPilotAcceptancePrepChecklist.map((item) => (
                    <article key={item.label}>
                      <small>{item.label}</small>
                      <strong>{item.owner}</strong>
                      <span>{item.detail}</span>
                    </article>
                  ))}
                </div>
                <div className="demo-paid-pilot-conversion-recommendation">
                  <div>
                    <small>商用交付转化建议</small>
                    <strong>验收后判断扩容、续费、私有化部署或风险修复</strong>
                    <span>适合验收会后给创始人、销售和客户成功判断下一步商业动作。</span>
                  </div>
                  <button type="button" disabled={props.disabled} onClick={() => void props.copyText(demoPaidPilotConversionRecommendationExport)}>
                    复制转化建议
                  </button>
                </div>
                <div className="demo-paid-pilot-conversion-recommendation-items">
                  {demoPaidPilotConversionRecommendation.map((item) => (
                    <article key={item.label}>
                      <small>{item.label}</small>
                      <strong>{item.owner}</strong>
                      <span>{item.detail}</span>
                    </article>
                  ))}
                </div>
                <div className="demo-paid-pilot-customer-success-handoff">
                  <div>
                    <small>商用交付客户成功交接包</small>
                    <strong>转化后交接客户负责人、支持节奏、持续指标和开放风险</strong>
                    <span>适合销售完成转化后交给客户成功、支持和交付团队长期运营。</span>
                  </div>
                  <button type="button" disabled={props.disabled} onClick={() => void props.copyText(demoPaidPilotCustomerSuccessHandoffExport)}>
                    复制交接包
                  </button>
                </div>
                <div className="demo-paid-pilot-customer-success-handoff-items">
                  {demoPaidPilotCustomerSuccessHandoff.map((item) => (
                    <article key={item.label}>
                      <small>{item.label}</small>
                      <strong>{item.owner}</strong>
                      <span>{item.detail}</span>
                    </article>
                  ))}
                </div>
                <div className="demo-customer-success-monthly-review">
                  <div>
                    <small>客户成功月度复盘</small>
                    <strong>每月复盘使用情况、价值交付、服务质量和扩容机会</strong>
                    <span>适合客户转化后长期运营，给客户成功、销售、支持和创始人同步经营信号。</span>
                  </div>
                  <button type="button" disabled={props.disabled} onClick={() => void props.copyText(demoCustomerSuccessMonthlyReviewExport)}>
                    复制月度复盘
                  </button>
                </div>
                <div className="demo-customer-success-monthly-review-items">
                  {demoCustomerSuccessMonthlyReview.map((item) => (
                    <article key={item.label}>
                      <small>{item.label}</small>
                      <strong>{item.owner}</strong>
                      <span>{item.detail}</span>
                    </article>
                  ))}
                </div>
                <div className="demo-customer-success-expansion-brief">
                  <div>
                    <small>客户成功扩容机会简报</small>
                    <strong>把新增场景、更多用户、私有化需求和商业时机交给销售跟进</strong>
                    <span>适合月度复盘后同步给创始人、销售负责人和客户成功，推动扩容或续费。</span>
                  </div>
                  <button type="button" disabled={props.disabled} onClick={() => void props.copyText(demoCustomerSuccessExpansionBriefExport)}>
                    复制扩容简报
                  </button>
                </div>
                <div className="demo-customer-success-expansion-brief-items">
                  {demoCustomerSuccessExpansionBrief.map((item) => (
                    <article key={item.label}>
                      <small>{item.label}</small>
                      <strong>{item.owner}</strong>
                      <span>{item.detail}</span>
                    </article>
                  ))}
                </div>
                <div className="demo-customer-success-renewal-risk-brief">
                  <div>
                    <small>客户成功续费风险简报</small>
                    <strong>提前暴露使用下降、支持未闭环、价值证明不足和预算风险</strong>
                    <span>适合月度复盘后同步给客户成功、销售和创始人，提前做续费恢复。</span>
                  </div>
                  <button type="button" disabled={props.disabled} onClick={() => void props.copyText(demoCustomerSuccessRenewalRiskBriefExport)}>
                    复制续费风险
                  </button>
                </div>
                <div className="demo-customer-success-renewal-risk-brief-items">
                  {demoCustomerSuccessRenewalRiskBrief.map((item) => (
                    <article key={item.label}>
                      <small>{item.label}</small>
                      <strong>{item.owner}</strong>
                      <span>{item.detail}</span>
                    </article>
                  ))}
                </div>
                <div className="demo-customer-success-recovery-plan">
                  <div>
                    <small>客户成功挽回计划</small>
                    <strong>把续费风险转成使用恢复、支持闭环、价值证明和高层沟通动作</strong>
                    <span>适合客户出现流失苗头后，由客户成功、支持、销售和创始人联合执行。</span>
                  </div>
                  <button type="button" disabled={props.disabled} onClick={() => void props.copyText(demoCustomerSuccessRecoveryPlanExport)}>
                    复制挽回计划
                  </button>
                </div>
                <div className="demo-customer-success-recovery-plan-items">
                  {demoCustomerSuccessRecoveryPlan.map((item) => (
                    <article key={item.label}>
                      <small>{item.label}</small>
                      <strong>{item.owner}</strong>
                      <span>{item.detail}</span>
                    </article>
                  ))}
                </div>
                <div className="demo-customer-churn-warning-rules">
                  <div>
                    <small>客户流失预警规则</small>
                    <strong>在流失前用使用、支持、互动和商业信号提前触发挽回</strong>
                    <span>适合客户成功每周巡检，发现苗头后直接启动续费风险简报和挽回计划。</span>
                  </div>
                  <button type="button" disabled={props.disabled} onClick={() => void props.copyText(demoCustomerChurnWarningRulesExport)}>
                    复制预警规则
                  </button>
                </div>
                <div className="demo-customer-churn-warning-rules-items">
                  {demoCustomerChurnWarningRules.map((item) => (
                    <article key={item.label}>
                      <small>{item.label}</small>
                      <strong>{item.owner}</strong>
                      <span>{item.detail}</span>
                    </article>
                  ))}
                </div>
                <div className="commercial-launch-internal-checklist">
                  <div>
                    <small>商用上线内部检查清单</small>
                    <strong>上线前集中检查产品、生产、支持、销售和创始人审批项</strong>
                    <span>适合每天收口上线状态，把 AI 可推进事项和需要负责人拍板的事项分清楚。</span>
                  </div>
                  <button type="button" disabled={props.disabled} onClick={() => void props.copyText(commercialLaunchInternalChecklistExport)}>
                    复制上线清单
                  </button>
                </div>
                <div className="commercial-launch-internal-checklist-items">
                  {commercialLaunchInternalChecklist.map((item) => (
                    <article key={item.label}>
                      <small>{item.label}</small>
                      <strong>{item.owner}</strong>
                      <span>{item.detail}</span>
                    </article>
                  ))}
                </div>
                <div className="first-customer-pilot-sop">
                  <div>
                    <small>首批客户商用 SOP</small>
                    <strong>把线索进入、客户筛选、演示、商用交付和验收转化变成标准动作</strong>
                    <span>适合第一个客户开始商用前复制给销售、客户成功、交付和创始人执行。</span>
                  </div>
                  <button type="button" disabled={props.disabled} onClick={() => void props.copyText(firstCustomerPilotSopExport)}>
                    复制商用 SOP
                  </button>
                </div>
                <div className="first-customer-pilot-sop-items">
                  {firstCustomerPilotSop.map((item) => (
                    <article key={item.label}>
                      <small>{item.label}</small>
                      <strong>{item.owner}</strong>
                      <span>{item.detail}</span>
                    </article>
                  ))}
                </div>
                <div className="sales-demo-script-package">
                  <div>
                    <small>销售演示脚本包</small>
                    <strong>把开场定位、客户确认、现场演示、异议处理和下一步收口固定下来</strong>
                    <span>适合创始人或销售在首次演示前复制，确保每次演示都能转成商用动作。</span>
                  </div>
                  <button type="button" disabled={props.disabled} onClick={() => void props.copyText(salesDemoScriptPackageExport)}>
                    复制演示脚本
                  </button>
                </div>
                <div className="sales-demo-script-package-items">
                  {salesDemoScriptPackage.map((item) => (
                    <article key={item.label}>
                      <small>{item.label}</small>
                      <strong>{item.owner}</strong>
                      <span>{item.detail}</span>
                    </article>
                  ))}
                </div>
                <div className="first-deal-pilot-proposal-package">
                  <div>
                    <small>首单商用交付方案包</small>
                    <strong>把商用范围、成功指标、交付排期、价格锚点和创始人审批固定下来</strong>
                    <span>适合演示结束后复制给客户或内部团队，快速进入首单商用谈判。</span>
                  </div>
                  <button type="button" disabled={props.disabled} onClick={() => void props.copyText(firstDealPilotProposalPackageExport)}>
                    复制商用方案
                  </button>
                </div>
                <div className="first-deal-pilot-proposal-package-items">
                  {firstDealPilotProposalPackage.map((item) => (
                    <article key={item.label}>
                      <small>{item.label}</small>
                      <strong>{item.owner}</strong>
                      <span>{item.detail}</span>
                    </article>
                  ))}
                </div>
                <div className="first-deal-contract-payment-checklist">
                  <div>
                    <small>首单合同与收款检查清单</small>
                    <strong>把合同条款、发票流程、付款触发、交付承诺和审批归档逐项确认</strong>
                    <span>适合首单签约前复制给创始人、销售、财务和交付负责人，避免成交后补漏洞。</span>
                  </div>
                  <button type="button" disabled={props.disabled} onClick={() => void props.copyText(firstDealContractPaymentChecklistExport)}>
                    复制合同收款清单
                  </button>
                </div>
                <div className="first-deal-contract-payment-checklist-items">
                  {firstDealContractPaymentChecklist.map((item) => (
                    <article key={item.label}>
                      <small>{item.label}</small>
                      <strong>{item.owner}</strong>
                      <span>{item.detail}</span>
                    </article>
                  ))}
                </div>
                {demoDebriefTemplate.sections.map((section) => (
                  <article key={section.heading} className="demo-debrief-section">
                    <strong>{section.heading}</strong>
                    {section.prompts.map((prompt) => (
                      <span key={prompt}>{prompt}</span>
                    ))}
                  </article>
                ))}
              </div>
            ) : null}
            <div className="demo-readiness-filter" role="group" aria-label="Demo readiness filter">
              {demoReadinessFilterOptions.map((option) => {
                const count = option.value === "all" ? demoReadiness.checks.length :
                  demoReadiness.checks.filter((check) => check.status === option.value).length;

                return (
                  <button
                    key={option.value}
                    type="button"
                    className={demoReadinessFilter === option.value ? "active" : ""}
                    onClick={() => setDemoReadinessFilter(option.value)}
                  >
                    {option.label} {count}
                  </button>
                );
              })}
            </div>
            <div className="demo-readiness-grid">
              {filteredDemoReadinessChecks.length === 0 ? <EmptyState text="当前筛选没有匹配的演示状态检查。" /> : null}
              {filteredDemoReadinessChecks.map((check) => (
                <article key={check.label} className={`demo-readiness-check ${check.status}`}>
                  <strong>{check.label}</strong>
                  <span>{check.detail}</span>
                  <small>{check.nextAction}</small>
                  <div className="demo-readiness-recovery">
                    <div>
                      <em>{recoveryPriorityLabel[check.recoveryAction.priority]}</em>
                      <span>{check.recoveryAction.reason}</span>
                      <code>{check.recoveryAction.docPath}</code>
                    </div>
                    <button
                      type="button"
                      disabled={props.disabled}
                      onClick={() => void props.copyText([
                        `恢复动作：${check.recoveryAction.label}`,
                        `优先级：${recoveryPriorityLabel[check.recoveryAction.priority]}`,
                        `原因：${check.recoveryAction.reason}`,
                        `检查项：${check.label}`,
                        `状态：${check.status}`,
                        `建议：${check.nextAction}`,
                        `命令或提示：${check.recoveryAction.command}`,
                        `Runbook：${check.recoveryAction.docPath}`
                      ].join("\n"))}
                    >
                      {check.recoveryAction.label}
                    </button>
                  </div>
                </article>
              ))}
            </div>
            {demoReadiness.prepChecklist.length > 0 ? (
              <div className="demo-prep-checklist">
                <div className="demo-prep-title">
                  <small>演示前清单</small>
                  <div className="demo-prep-actions">
                    <button
                      type="button"
                      disabled={props.disabled || filteredDemoPrepChecklist.length === 0}
                      onClick={() => void props.copyText(demoPrepChecklistExport)}
                    >
                      复制当前筛选
                    </button>
                    <button
                      type="button"
                      disabled={props.disabled || filteredDemoPrepChecklist.length === 0}
                      onClick={() => void props.copyText(groupedDemoPrepChecklistExport)}
                    >
                      按负责人导出
                    </button>
                  </div>
                </div>
                <div className="demo-prep-filter" role="group" aria-label="Demo prep checklist filter">
                  {demoPrepFilterOptions.map((option) => {
                    const count = demoReadiness.prepChecklist.filter((item) =>
                      (option.value === "all" ? true : item.state === option.value) &&
                      (demoPrepOwnerFilter === "all" ? true : item.ownerRole === demoPrepOwnerFilter)
                    ).length;

                    return (
                      <button
                        key={option.value}
                        type="button"
                        className={demoPrepFilter === option.value ? "active" : ""}
                        onClick={() => setDemoPrepFilter(option.value)}
                      >
                        {option.label} {count}
                      </button>
                    );
                  })}
                </div>
                <div className="demo-prep-filter" role="group" aria-label="Demo prep owner filter">
                  {demoPrepOwnerFilterOptions.map((option) => {
                    const count = demoReadiness.prepChecklist.filter((item) =>
                      (demoPrepFilter === "all" ? true : item.state === demoPrepFilter) &&
                      (option.value === "all" ? true : item.ownerRole === option.value)
                    ).length;

                    return (
                      <button
                        key={option.value}
                        type="button"
                        className={demoPrepOwnerFilter === option.value ? "active" : ""}
                        onClick={() => setDemoPrepOwnerFilter(option.value)}
                      >
                        {option.label} {count}
                      </button>
                    );
                  })}
                </div>
                {filteredDemoPrepChecklist.length === 0 ? <EmptyState text="当前筛选没有匹配的演示前清单项。" /> : null}
                {filteredDemoPrepChecklist.map((item, index) => (
                  <article key={`${item.label}-${item.priority}`} className={`demo-prep-item ${item.priority}`}>
                    <strong>{index + 1}. {item.label}</strong>
                    <span>{prepStateLabel[item.state]} - {recoveryPriorityLabel[item.priority]}</span>
                    <em>{item.ownerRole}</em>
                    <small>{item.ownerFocus}</small>
                    <small>{item.stateDetail}</small>
                    <small>{item.action}</small>
                    <code>{item.command}</code>
                  </article>
                ))}
              </div>
            ) : null}
            {(showDemoReadinessBlockers && demoReadiness.blockers.length > 0) || (showDemoReadinessWarnings && demoReadiness.warnings.length > 0) ? (
              <div className="demo-readiness-notes">
                {showDemoReadinessBlockers && demoReadiness.blockers.length > 0 ? (
                  <div>
                    <small>阻塞</small>
                    {demoReadiness.blockers.map((blocker) => (
                      <span key={blocker}>{blocker}</span>
                    ))}
                  </div>
                ) : null}
                {showDemoReadinessWarnings && demoReadiness.warnings.length > 0 ? (
                  <div>
                    <small>提醒</small>
                    {demoReadiness.warnings.map((warning) => (
                      <span key={warning}>{warning}</span>
                    ))}
                  </div>
                ) : null}
              </div>
            ) : null}
            {demoReadiness.history.length > 0 ? (
              <div className="demo-readiness-history">
                <small>最近快照</small>
                {filteredDemoReadinessHistory.length === 0 ? <EmptyState text="当前筛选没有匹配的历史快照。" /> : null}
                {filteredDemoReadinessHistory.map((entry) => (
                  <div key={`${entry.checkedAt}-${entry.summary}`} className={`demo-readiness-history-row ${entry.status}`}>
                    <strong>{entry.status}</strong>
                    <span>{entry.summary}</span>
                    <em>{entry.blockers} 阻塞 / {entry.warnings} 提醒</em>
                    <small>{new Date(entry.checkedAt).toLocaleString()}</small>
                  </div>
                ))}
              </div>
            ) : null}
          </div>
        ) : null}
      </div>

      <section className="grid">
        <div className="panel">
          <div className="panel-heading">
            <div>
              <p>团队</p>
              <h2>AI 员工</h2>
            </div>
            <Bot size={20} />
          </div>
          <div className="stack">
            {staff.map((member) => (
              <article key={member.role} className="project-item">
                <div>
                  <strong>{member.role}</strong>
                  <span>{member.owner} - {member.focus}</span>
                </div>
                <em>{member.status}</em>
              </article>
            ))}
          </div>
        </div>

        <div className="panel">
          <div className="panel-heading">
            <div>
              <p>执行</p>
              <h2>任务队列</h2>
            </div>
            <ListChecks size={20} />
          </div>
          <div className="stack">
            {queue.map((item) => (
              <article key={item.label} className={`queue-item ${item.status}`}>
                <CheckCircle2 size={18} />
                <div>
                  <strong>{item.label}</strong>
                  <span>{item.detail}</span>
                </div>
                <em>{item.status}</em>
              </article>
            ))}
          </div>
        </div>
      </section>

      <div className="panel">
        <div className="panel-heading">
          <div>
            <p>自动化</p>
            <h2>可执行能力</h2>
          </div>
          <Activity size={20} />
        </div>
        <div className="capability-grid">
          {capabilities.length === 0 ? <EmptyState text="API 可用后会加载 AI 员工能力状态。" /> : null}
          {capabilities.map((capability) => (
            <article key={capability.id} className={`capability-item ${capability.status}`}>
              <strong>{capability.label}</strong>
              <span>{capability.detail}</span>
              <em>{capability.status}</em>
            </article>
          ))}
        </div>
      </div>

      <div className="panel">
        <div className="panel-heading">
          <div>
            <p>Service checks</p>
            <h2>Operating Surface</h2>
          </div>
          <TerminalSquare size={20} />
        </div>
        <div className="service-grid">
          {serviceChecks.length === 0 ? <EmptyState text="Service checks will load after the API is available." /> : null}
          {serviceChecks.map((check) => (
            <article key={check.id} className={`service-check ${check.status}`}>
              <strong>{check.label}</strong>
              <span>{check.detail}</span>
              <small>{check.nextAction}</small>
              <em>{check.status}</em>
            </article>
          ))}
        </div>
      </div>

      <div className="panel">
        <div className="panel-heading">
          <div>
            <p>Operating playbooks</p>
            <h2>AI Workflows</h2>
          </div>
          <ListChecks size={20} />
        </div>
        <div className="playbook-grid">
          {playbooks.length === 0 ? <EmptyState text="Operating playbooks will load after the API is available." /> : null}
          {playbooks.map((playbook) => (
            <article key={playbook.id} className={`playbook-item ${playbook.status}`}>
              <div className="playbook-title">
                <div>
                  <strong>{playbook.title}</strong>
                  <span>{playbook.trigger}</span>
                </div>
                <em>{playbook.status}</em>
              </div>
              <small>{playbook.owner}</small>
              <ol>
                {playbook.steps.map((step) => (
                  <li key={step}>{step}</li>
                ))}
              </ol>
            </article>
          ))}
        </div>
      </div>

      <div className="panel">
        <div className="panel-heading">
          <div>
            <p>Launch readiness</p>
            <h2>China Market Checklist</h2>
          </div>
          <Shield size={20} />
        </div>
        <div className="launch-grid">
          {launchReadiness.length === 0 ? <EmptyState text="Launch readiness will load after the API is available." /> : null}
          {launchReadiness.map((item) => (
            <article key={item.id} className={`launch-item ${item.status}`}>
              <div>
                <strong>{item.area}</strong>
                <span>{item.detail}</span>
                <small>{item.nextAction}</small>
              </div>
              <div className="launch-meta">
                <em>{item.status}</em>
                <small>{item.owner}</small>
              </div>
            </article>
          ))}
        </div>
      </div>

      <div className="panel">
        <div className="panel-heading">
          <div>
            <p>Deployment paths</p>
            <h2>Delivery Profiles</h2>
          </div>
          <TerminalSquare size={20} />
        </div>
        <div className="deployment-grid">
          {deploymentProfiles.length === 0 ? <EmptyState text="Deployment profiles will load after the API is available." /> : null}
          {deploymentProfiles.map((profile) => (
            <article key={profile.id} className={`deployment-item ${profile.status}`}>
              <div className="deployment-title">
                <div>
                  <strong>{profile.name}</strong>
                  <span>{profile.fit}</span>
                </div>
                <em>{profile.status}</em>
              </div>
              <ul>
                {profile.requirements.map((requirement) => (
                  <li key={requirement}>{requirement}</li>
                ))}
              </ul>
              <small>{profile.nextAction}</small>
            </article>
          ))}
        </div>
      </div>

      <div className="panel">
        <div className="panel-heading">
          <div>
            <p>Customer focus</p>
            <h2>China Segments</h2>
          </div>
          <Bot size={20} />
        </div>
        <div className="segment-grid">
          {customerSegments.length === 0 ? <EmptyState text="Customer segments will load after the API is available." /> : null}
          {customerSegments.map((segment) => (
            <article key={segment.id} className={`segment-item ${segment.status}`}>
              <div className="segment-title">
                <strong>{segment.name}</strong>
                <em>{segment.status}</em>
              </div>
              <span>{segment.pain}</span>
              <small>{segment.promise}</small>
              <p>{segment.nextAction}</p>
            </article>
          ))}
        </div>
      </div>

      <div className="panel">
        <div className="panel-heading">
          <div>
            <p>Commercial packaging</p>
            <h2>Offer Packages</h2>
          </div>
          <ListChecks size={20} />
        </div>
        <div className="offer-grid">
          {offerPackages.length === 0 ? <EmptyState text="Offer packages will load after the API is available." /> : null}
          {offerPackages.map((offer) => (
            <article key={offer.id} className={`offer-item ${offer.status}`}>
              <div className="offer-title">
                <div>
                  <strong>{offer.name}</strong>
                  <span>{offer.targetSegment}</span>
                </div>
                <em>{offer.status}</em>
              </div>
              <ul>
                {offer.deliverables.map((deliverable) => (
                  <li key={deliverable}>{deliverable}</li>
                ))}
              </ul>
              <small>{offer.pricingNote}</small>
              <p>{offer.nextAction}</p>
            </article>
          ))}
        </div>
      </div>

      <div className="panel">
        <div className="panel-heading">
          <div>
            <p>Growth operations</p>
            <h2>Go-to-market Actions</h2>
          </div>
          <Activity size={20} />
        </div>
        <div className="gtm-grid">
          {goToMarketActions.length === 0 ? <EmptyState text="Go-to-market actions will load after the API is available." /> : null}
          {goToMarketActions.map((action) => (
            <article key={action.id} className={`gtm-item ${action.status}`}>
              <div className="gtm-title">
                <div>
                  <strong>{action.channel}</strong>
                  <span>{action.owner}</span>
                </div>
                <em>{action.status}</em>
              </div>
              <small>{action.objective}</small>
              <p>{action.nextAction}</p>
            </article>
          ))}
        </div>
      </div>

      <div className="panel">
        <div className="panel-heading">
          <div>
            <p>Sales enablement</p>
            <h2>Draftable Assets</h2>
          </div>
          <ListChecks size={20} />
        </div>
        <div className="asset-grid">
          {salesAssets.length === 0 ? <EmptyState text="Sales assets will load after the API is available." /> : null}
          {salesAssets.map((asset) => (
            <article key={asset.id} className={`asset-item ${asset.status}`}>
              <div className="asset-title">
                <div>
                  <strong>{asset.title}</strong>
                  <span>{asset.linkedAction}</span>
                </div>
                <em>{asset.status}</em>
              </div>
              <small>{asset.format} - {asset.owner}</small>
              <p>{asset.nextAction}</p>
            </article>
          ))}
        </div>
      </div>

      <div className="panel">
        <div className="panel-heading">
          <div>
            <p>Smoke checks</p>
            <h2>验收命令</h2>
          </div>
          <TerminalSquare size={20} />
        </div>
        <div className="smoke-filter-row" role="group" aria-label="Smoke check filter">
          {smokeFilterOptions.map((option) => {
            const count = smokeChecks.filter((check) => {
              if (option.value === "all") {
                return true;
              }
              if (option.value === "blocked") {
                return check.status === "blocked";
              }
              return check.lastResult.status === option.value;
            }).length;

            return (
              <button
                key={option.value}
                type="button"
                className={smokeFilter === option.value ? "active" : ""}
                onClick={() => setSmokeFilter(option.value)}
              >
                {option.label} {count}
              </button>
            );
          })}
        </div>
        <div className="smoke-grid">
          {smokeChecks.length === 0 ? <EmptyState text="Smoke checks will load after the API is available." /> : null}
          {smokeChecks.length > 0 && filteredSmokeChecks.length === 0 ? <EmptyState text="当前筛选没有匹配的 smoke check。" /> : null}
          {filteredSmokeChecks.map((check) => (
            <article key={check.id} className={`smoke-item ${check.status}`}>
              {(() => {
                const handoffText = [
                  `${check.title}: ${check.lastResult.status}`,
                  check.lastResult.summary,
                  check.lastResult.detail,
                  `Recovery: ${check.remediation.summary}`,
                  ...check.remediation.nextSteps.map((step, index) => `${index + 1}. ${step}`),
                  `Escalation: ${check.remediation.escalation}`,
                  `Command: ${check.command}`,
                  `Runbook: ${check.docPath}`
                ].join("\n");
                const showRemediation = check.lastResult.status !== "passed";

                return (
                  <>
                    <div className="smoke-title">
                      <div>
                        <strong>{check.title}</strong>
                        <span>{check.purpose}</span>
                      </div>
                      <em>{check.status}</em>
                    </div>
                    <div className={`smoke-result ${check.lastResult.status}`}>
                      <strong>{check.lastResult.status}</strong>
                      <span>{check.lastResult.summary}</span>
                      <small>{check.lastResult.checkedAt ? new Date(check.lastResult.checkedAt).toLocaleString() : "No recorded run yet"}</small>
                      <p>{check.lastResult.detail}</p>
                    </div>
                    {showRemediation ? (
                      <div className="smoke-remediation">
                        <div>
                          <strong>恢复指引</strong>
                          <span>{check.remediation.summary}</span>
                        </div>
                        <ol>
                          {check.remediation.nextSteps.map((step) => (
                            <li key={step}>{step}</li>
                          ))}
                        </ol>
                        <small>{check.remediation.escalation}</small>
                      </div>
                    ) : null}
                    {check.history.length > 0 ? (
                      <div className="smoke-history">
                        <small>最近记录</small>
                        {check.history.map((entry) => (
                          <div key={`${entry.checkedAt}-${entry.status}`} className={`smoke-history-row ${entry.status}`}>
                            <strong>{entry.status}</strong>
                            <span>{entry.summary}</span>
                            <em>{new Date(entry.checkedAt).toLocaleString()}</em>
                          </div>
                        ))}
                      </div>
                    ) : null}
                    <div className="control-command compact">
                      <code>{check.command}</code>
                      <button type="button" disabled={props.disabled} onClick={() => void props.copyText(check.command)}>
                        复制
                      </button>
                    </div>
                    <div className="smoke-runbook-actions">
                      <code>{check.docPath}</code>
                      <button type="button" disabled={props.disabled} onClick={() => void props.copyText(check.docPath)}>
                        复制 Runbook
                      </button>
                      <button type="button" disabled={props.disabled} onClick={() => void props.copyText(handoffText)}>
                        复制交接摘要
                      </button>
                    </div>
                    <div className="smoke-columns">
                      <div>
                        <small>通过标准</small>
                        <ul>
                          {check.passCriteria.map((criterion) => (
                            <li key={criterion}>{criterion}</li>
                          ))}
                        </ul>
                      </div>
                      <div>
                        <small>人工路径</small>
                        <ol>
                          {check.manualSteps.map((step) => (
                            <li key={step}>{step}</li>
                          ))}
                        </ol>
                      </div>
                    </div>
                  </>
                );
              })()}
            </article>
          ))}
        </div>
      </div>

      <div className="panel">
        <div className="panel-heading">
          <div>
            <p>Forge history</p>
            <h2>Recent Automation</h2>
          </div>
          <TerminalSquare size={20} />
        </div>
        <div className="stack">
          {recentRuns.length === 0 ? <EmptyState text="Forge history will load after the API is available." /> : null}
          {recentRuns.map((run) => (
            <article key={run.id} className="run-item">
              <div>
                <strong>{run.summary}</strong>
                <span>{new Date(run.completedAt).toLocaleString()}</span>
              </div>
              <code>{run.commit}</code>
              <em>{run.verification}</em>
            </article>
          ))}
        </div>
      </div>

      <section className="grid">
        <div className="panel">
          <div className="panel-heading">
            <div>
              <p>Human gates</p>
              <h2>Founder Approval</h2>
            </div>
            <Shield size={20} />
          </div>
          <div className="stack">
            {approvalRequests.length > 0 ? (
              <>
                {approvalRequests.map((request) => (
                  <article key={request.id} className={`approval-request ${request.priority}`}>
                    <div>
                      <strong>{request.title}</strong>
                      <span>{request.reason}</span>
                      <small>{request.blockedAction}</small>
                    </div>
                    <em>{request.priority}</em>
                  </article>
                ))}
              </>
            ) : null}
            {approvalGates.map((gate) => (
              <article key={gate} className="project-item">
                <div>
                  <strong>{gate}</strong>
                  <span>AI staff will pause and request approval.</span>
                </div>
                <em>approval</em>
              </article>
            ))}
          </div>
        </div>

        <div className="panel">
          <div className="panel-heading">
            <div>
              <p>Runtime posture</p>
              <h2>Automation Safety</h2>
            </div>
            <Activity size={20} />
          </div>
          <div className="stack">
            {props.runtimeStatus ? (
              <>
                <article className="project-item">
                  <div>
                    <strong>Auth delivery</strong>
                    <span>{props.runtimeStatus.auth.deliveryProvider}</span>
                  </div>
                  <em>{props.runtimeStatus.auth.returnTestTokens ? "test tokens" : "locked"}</em>
                </article>
                <article className="project-item">
                  <div>
                    <strong>Rate limit</strong>
                    <span>{props.runtimeStatus.rateLimit.provider}</span>
                  </div>
                  <em>runtime</em>
                </article>
                <article className="project-item">
                  <div>
                    <strong>SMS provider</strong>
                    <span>{props.runtimeStatus.sms.provider}</span>
                  </div>
                  <em>{props.runtimeStatus.sms.configured ? "ready" : "off"}</em>
                </article>
                {activeWarnings.length === 0 ? <EmptyState text="No runtime warnings reported." /> : null}
                {activeWarnings.map((warning) => (
                  <article key={warning} className="project-item">
                    <div>
                      <strong>Production note</strong>
                      <span>{warning}</span>
                    </div>
                    <em>watch</em>
                  </article>
                ))}
              </>
            ) : (
              <EmptyState text="Start the API to load live runtime safety status." />
            )}
          </div>
        </div>
      </section>
    </section>
  );
}

function MetricTile(props: { label: string; value: string; detail: string }) {
  return (
    <article className="metric-tile">
      <span>{props.label}</span>
      <strong>{props.value}</strong>
      <em>{props.detail}</em>
    </article>
  );
}

function RuntimeStatusStrip(props: { runtimeStatus: RuntimeStatusResponse }) {
  const authMode = props.runtimeStatus.auth.returnTestTokens ? "测试令牌开启" : "测试令牌关闭";
  const summary = launchSummary(buildLaunchChecks(props.runtimeStatus));
  const controlPlaneMode = props.runtimeStatus.controlPlane.tokenConfigured ? "控制面已保护" : "控制面本地开放";
  const writebackPolicy = props.runtimeStatus.forgeRunner.writebackPolicy;
  const benchmark = props.runtimeStatus.forgeRunner.capabilityBenchmark;
  const statusText = summary.blocked > 0
    ? `${summary.blocked} 项上线阻塞`
    : summary.warning > 0
      ? `${summary.warning} 项建议修复`
      : "上线配置已收敛";

  return (
    <section className={summary.status === "ready" ? "runtime-strip" : "runtime-strip warning"}>
      <Shield size={18} />
      <span>认证 {authMode}</span>
      <span>{controlPlaneMode}</span>
      <span>通知通道 {props.runtimeStatus.auth.deliveryProvider}</span>
      <span>SMS {props.runtimeStatus.sms.provider}</span>
      <span>支付宝 {props.runtimeStatus.billing.alipayConfigured ? "ready" : "off"}</span>
      <span>微信支付 {props.runtimeStatus.billing.wechatPayConfigured ? "ready" : "pending"}</span>
      <span>
        Forge 写回 {writebackPolicy.allowedPathPrefixes.length} 路径 / {writebackPolicy.requiredCommands.length} 命令
      </span>
      <span>
        AI 编码 {forgeBenchmarkLevelLabel(benchmark.level)} {benchmark.score}
      </span>
      {props.runtimeStatus.auth.deliveryProvider === "webhook" ? (
        <span>Webhook {props.runtimeStatus.auth.deliveryWebhookConfigured ? "已配置" : "未配置"}</span>
      ) : null}
      {props.runtimeStatus.auth.deliveryProvider === "webhook" ? (
        <span>重试 {props.runtimeStatus.auth.deliveryWebhookMaxAttempts} 次</span>
      ) : null}
      <span>
        限流 {props.runtimeStatus.rateLimit.provider} {props.runtimeStatus.rateLimit.authEmailMax}/
        {Math.round(props.runtimeStatus.rateLimit.authEmailWindowMs / 1000)}s
      </span>
      <strong>{statusText}</strong>
    </section>
  );
}

function ConnectionDiagnostics(props: {
  checks: DiagnosticCheck[];
  onRun: () => void;
  disabled: boolean;
}) {
  const failedCount = props.checks.filter((check) => check.status === "failed").length;
  const warningCount = props.checks.filter((check) => check.status === "warning").length;

  return (
    <section className="diagnostics-panel">
      <div>
        <span>连接诊断</span>
        <strong>
          {props.checks.length === 0
            ? "遇到连接问题时先跑一次诊断"
            : failedCount > 0
              ? `${failedCount} 个阻塞项`
              : warningCount > 0
                ? `${warningCount} 个提醒项`
                : "连接状态正常"}
        </strong>
        <p>自动检查 API 网关、运行配置、项目服务和登录状态，不会创建或修改任何数据。</p>
      </div>
      <button type="button" disabled={props.disabled} onClick={props.onRun}>
        诊断连接
      </button>
      {props.checks.length > 0 ? (
        <div className="diagnostics-grid">
          {props.checks.map((check) => (
            <article key={check.label} className={`diagnostic-check ${check.status}`}>
              <div>
                <span>{check.label}</span>
                <strong>{check.status === "passed" ? "正常" : check.status === "warning" ? "提醒" : "阻塞"}</strong>
              </div>
              <p>{check.detail}</p>
              <small>{check.nextAction}</small>
            </article>
          ))}
        </div>
      ) : null}
    </section>
  );
}

function PlatformAccountPanel(props: {
  session: PlatformSession | null;
  email: string;
  password: string;
  signupEmail: string;
  signupPassword: string;
  adminEmail: string;
  adminPassword: string;
  adminPlan: "free" | "paid" | "private" | "enterprise";
  setEmail: (value: string) => void;
  setPassword: (value: string) => void;
  setSignupEmail: (value: string) => void;
  setSignupPassword: (value: string) => void;
  setAdminEmail: (value: string) => void;
  setAdminPassword: (value: string) => void;
  setAdminPlan: (value: "free" | "paid" | "private" | "enterprise") => void;
  onSignIn: (event: FormEvent<HTMLFormElement>) => void;
  onPublicSignup: (event: FormEvent<HTMLFormElement>) => void;
  onSignOut: () => void;
  onCreateAccount: (event: FormEvent<HTMLFormElement>) => void;
  freeProjectLimit: number;
  freeMonthlyTokenLimit: number;
  publicSignupEnabled: boolean;
  projectCount: number;
  isInternalOperator: boolean;
  disabled: boolean;
}) {
  const quotaLabel = `${Math.min(props.projectCount, props.freeProjectLimit)} / ${props.freeProjectLimit}`;
  const tokenLimitLabel = props.freeMonthlyTokenLimit > 0
    ? `${props.freeMonthlyTokenLimit.toLocaleString("zh-CN")} tokens / 月`
    : "未开放";

  if (props.session) {
    return (
      <section className="account-bar">
        <div>
          <span>账号</span>
          <strong>{props.session.account.email}</strong>
        </div>
        <div>
          <span>套餐</span>
          <strong>{props.session.account.plan}</strong>
        </div>
        <div>
          <span>项目</span>
          <strong>{quotaLabel}</strong>
        </div>
        <div>
          <span>AI 额度</span>
          <strong>{tokenLimitLabel}</strong>
        </div>
        <button type="button" onClick={props.onSignOut} disabled={props.disabled}>退出登录</button>
      </section>
    );
  }

  return (
    <section className="account-panel">
      <div className="account-login-copy">
        <span>平台账号</span>
        <strong>{props.publicSignupEnabled ? "登录或创建账号" : "登录项目工作区"}</strong>
        <p>
          {props.publicSignupEnabled
            ? "已有账号直接登录；新账号在下方创建，成功后会自动进入工作台。"
            : "当前仅支持已分配账号登录，项目数量和 AI 中转额度按已确认的客户范围执行。"}
        </p>
      </div>
      <form onSubmit={props.onSignIn} className="account-form">
        <label className="account-field">
          <span>登录邮箱</span>
          <input
            type="email"
            value={props.email}
            onChange={(event) => props.setEmail(event.target.value)}
            placeholder="you@example.com"
            autoComplete="email"
          />
        </label>
        <label className="account-field">
          <span>密码</span>
          <input
            type="password"
            value={props.password}
            onChange={(event) => props.setPassword(event.target.value)}
            placeholder="输入密码"
            autoComplete="current-password"
          />
        </label>
        <button type="submit" disabled={props.disabled || !props.email || !props.password}>
          <span>登录</span>
          <ArrowRight size={16} />
        </button>
      </form>
      <div className="account-invite-note">
        <CheckCircle2 size={18} />
        <span>账号状态</span>
        <strong>{props.publicSignupEnabled ? "账号创建已开放" : "仅限已分配账号登录"}</strong>
        <p>
          {props.publicSignupEnabled
            ? "填写邮箱和至少 8 位密码即可创建账号，创建成功后自动进入项目工作台。"
            : "如你已经购买或正在接入项目，请使用负责人分配的账号登录。"}
        </p>
      </div>
      {props.publicSignupEnabled ? (
        <form onSubmit={props.onPublicSignup} className="account-signup-form">
          <div>
            <span>创建账号</span>
            <strong>新用户注册</strong>
            <p>密码至少 8 位。创建成功后会自动进入项目工作台。</p>
          </div>
          <label className="account-field">
            <span>注册邮箱</span>
            <input
              type="email"
              value={props.signupEmail}
              onChange={(event) => props.setSignupEmail(event.target.value)}
              placeholder="new@example.com"
              autoComplete="email"
            />
          </label>
          <label className="account-field">
            <span>注册密码</span>
            <input
              type="password"
              value={props.signupPassword}
              onChange={(event) => props.setSignupPassword(event.target.value)}
              placeholder="至少 8 位密码"
              autoComplete="new-password"
            />
          </label>
          <button type="submit" disabled={props.disabled || !props.signupEmail || props.signupPassword.length < 8}>
            <span>创建账号</span>
            <FolderPlus size={16} />
          </button>
        </form>
      ) : null}
      {props.isInternalOperator ? (
        <form onSubmit={props.onCreateAccount} className="account-admin-form">
          <div>
            <span>Admin</span>
            <strong>Create account</strong>
          </div>
          <input
            type="email"
            value={props.adminEmail}
            onChange={(event) => props.setAdminEmail(event.target.value)}
            placeholder="new-user@example.com"
            autoComplete="off"
          />
          <input
            type="password"
            value={props.adminPassword}
            onChange={(event) => props.setAdminPassword(event.target.value)}
            placeholder="At least 8 characters"
            autoComplete="new-password"
          />
          <select
            value={props.adminPlan}
            onChange={(event) => props.setAdminPlan(event.target.value as typeof props.adminPlan)}
          >
            <option value="free">free</option>
            <option value="paid">paid</option>
            <option value="private">private</option>
            <option value="enterprise">enterprise</option>
          </select>
          <button type="submit" disabled={props.disabled || !props.adminEmail || props.adminPassword.length < 8}>
            Create
          </button>
        </form>
      ) : null}
    </section>
  );
}

function formatCny(amountCents: number) {
  return new Intl.NumberFormat("zh-CN", {
    style: "currency",
    currency: "CNY",
    maximumFractionDigits: 0
  }).format(amountCents / 100);
}

function formatNumber(value: number): string {
  if (value >= 1000000) {
    return (value / 1000000).toFixed(1) + 'M';
  }
  if (value >= 1000) {
    return (value / 1000).toFixed(1) + 'K';
  }
  return value.toString();
}

function PilotLeadsPanel(props: {
  leads: PilotLead[];
  onRefresh: () => void;
  onUpdateLead: (leadId: string, input: { status?: PilotLeadStatus; score?: number; notes?: string }) => void;
  onPrepareOnboarding: (lead: PilotLead) => void;
  onOpenPanel: (panel: Panel) => void;
  copyText: (value: string) => Promise<void>;
  disabled: boolean;
}) {
  const [statusFilter, setStatusFilter] = useState<PilotLeadStatus | "all">("all");
  const [searchTerm, setSearchTerm] = useState("");
  const [expandedLeadId, setExpandedLeadId] = useState<string | null>(null);
  const statusLabel: Record<PilotLeadStatus, string> = {
    new: "新线索",
    qualified: "已筛选",
    contacted: "已联系",
    won: "已成交",
    lost: "暂不合适"
  };
  const statusCounts = props.leads.reduce<Record<PilotLeadStatus, number>>(
    (counts, lead) => {
      counts[lead.status] += 1;
      return counts;
    },
    { new: 0, qualified: 0, contacted: 0, won: 0, lost: 0 }
  );
  const activeLeads = props.leads.filter((lead) => !["won", "lost"].includes(lead.status));
  const qualifiedRate = props.leads.length === 0 ? 0 : Math.round(((statusCounts.qualified + statusCounts.contacted + statusCounts.won) / props.leads.length) * 100);
  const conversionRate = props.leads.length === 0 ? 0 : Math.round((statusCounts.won / props.leads.length) * 100);
  const filteredLeads = props.leads.filter((lead) => {
    const matchesStatus = statusFilter === "all" || lead.status === statusFilter;
    const query = searchTerm.trim().toLowerCase();
    const matchesSearch = !query || [
      lead.name,
      lead.company,
      lead.contact,
      lead.projectType,
      lead.currentStage,
      lead.mainPain,
      lead.notes
    ].filter(Boolean).some((value) => String(value).toLowerCase().includes(query));

    return matchesStatus && matchesSearch;
  });
  const leadFitScore = (lead: PilotLead) => {
    if (typeof lead.score === "number") {
      return lead.score;
    }

    let score = 0;
    const pain = lead.mainPain.toLowerCase();
    const stage = lead.currentStage.toLowerCase();
    if (lead.company || lead.name) score += 20;
    if (/(上线|收费|客户|商用|内测|交付|production|pilot|paid)/i.test(stage)) score += 30;
    if (/(ai|认证|登录|文件|存储|oss|短信|邮件|支付|api|后端|数据)/i.test(pain)) score += 30;
    if (lead.contact.includes("@") || /\d{6,}/.test(lead.contact)) score += 20;
    return Math.min(score, 100);
  };
  const leadNextAction = (lead: PilotLead) => {
    if (lead.status === "new") return "10 分钟内回复，确认 5 个资格问题。";
    if (lead.status === "qualified") return "约 20 分钟沟通，锁定第一周接入范围。";
    if (lead.status === "contacted") return "发送一页商用范围，确认付款或启动会。";
    if (lead.status === "won") return "安排 30 分钟启动会，按客户开通 SOP 执行。";
    return "暂不推进，保留真实项目再次出现时复访。";
  };
  const buildLeadReply = (lead: PilotLead) => [
    "收到。我先确认几个点，判断 Basevora 适不适合你这个项目：",
    "",
    "1. 这个项目是 AI 应用、小程序、SaaS、内部工具，还是客户私有化项目？",
    "2. 现在处在 Demo、内测、客户商用，还是准备上线收费？",
    "3. 最卡的是数据表、登录认证、文件存储、AI 调用、短信邮件、支付，还是上线交付流程？",
    "4. 有没有明确负责人和两周内希望看到的结果？",
    "5. 如果跑通后你们会继续用于真实项目，还是只是先看看？",
    "",
    `我看到你提交的主要痛点是：${lead.mainPain}`
  ].join("\n");
  const buildCallBrief = (lead: PilotLead) => [
    "Basevora 20 分钟商用沟通提纲",
    "",
    `客户：${lead.company || lead.name || lead.contact}`,
    `项目类型：${lead.projectType}`,
    `当前阶段：${lead.currentStage}`,
    `主要痛点：${lead.mainPain}`,
    `建议评分：${leadFitScore(lead)}/100`,
    "",
    "0-3 分钟：确认项目和当前阻塞。",
    "3-8 分钟：确认需要项目、API Key、数据表、认证、存储、AI 中转、短信邮件、支付中的哪些能力。",
    "8-13 分钟：定义第一周范围。",
    "13-17 分钟：定义成功标准和客户需要提供的配合项。",
    "17-20 分钟：决定下一步，发送商用范围、付款链接或暂缓。"
  ].join("\n");
  const buildPilotScope = (lead: PilotLead) => [
    "Basevora 30 天商用范围确认",
    "",
    `客户：${lead.company || lead.name || lead.contact}`,
    `联系方式：${lead.contact}`,
    `项目类型：${lead.projectType}`,
    `当前阶段：${lead.currentStage}`,
    "",
    "一、商用目标",
    `- 围绕「${lead.mainPain}」跑通一个真实业务项目的后端与交付链路。`,
    "",
    "二、第一周接入范围",
    "- 创建 Basevora 项目和项目 API Key。",
    "- 确认需要接入的数据表、用户认证、文件存储、AI 中转、短信邮件或支付能力。",
    "- 用一个真实页面或服务端接口完成首轮联调。",
    "",
    "三、不包含范围",
    "- 不包含无限定制业务开发。",
    "- 不包含 24/7 SLA、停机赔偿、等保或审计认证承诺。",
    "- 不代持客户云账号、域名账号、支付商户号或长期密钥。",
    "",
    "四、成功指标",
    "- 客户能创建项目并使用 API Key 调用 Basevora。",
    "- 至少一个核心能力完成真实项目联调。",
    "- 双方确认下一步是继续商用、付费续用、私有化评估或暂停。",
    "",
    "五、双方配合",
    "- 客户侧：提供项目负责人、第一周业务场景、必要的第三方配置。",
    "- Basevora：提供平台开通、接入指导、商用范围内的问题处理。",
    "",
    "六、付款和启动",
    "- 付款方式：支付宝付款链接或双方确认的线下方式。",
    "- 启动条件：付款完成或书面确认后安排 30 分钟启动会。"
  ].join("\n");
  const buildPaymentMessage = (lead: PilotLead) => [
    `我这边按「${lead.company || lead.name || lead.contact}」这个项目的 30 天商用范围生成付款链接。`,
    "",
    "付款完成后，我们约一次 30 分钟启动会，把商用目标、账号、数据边界、交付节奏和第一周任务确认下来。",
    "",
    "本轮先按约定范围跑通真实项目，不包含无限定制开发、24/7 SLA、等保审计认证和客户第三方账号代持。",
    "",
    "付款链接："
  ].join("\n");
  const buildKickoffChecklist = (lead: PilotLead) => [
    "Basevora 商用启动会清单",
    "",
    `客户：${lead.company || lead.name || lead.contact}`,
    `项目类型：${lead.projectType}`,
    `主要痛点：${lead.mainPain}`,
    "",
    "1. 确认商用目标和成功指标。",
    "2. 确认第一周要接入的项目和业务页面。",
    "3. 确认需要 Basevora 提供哪些能力：项目、API Key、数据表、认证、文件、AI 中转、短信、邮件、支付。",
    "4. 确认客户侧要提供哪些配置：域名、备案、OSS、短信、邮件、支付、模型中转或测试账号。",
    "5. 确认不包含的能力和不承诺的边界。",
    "6. 确认每周复盘时间。",
    "7. 确认客户侧负责人和 Basevora 负责人。",
    "8. 确认风险、回滚方式和下一次验收节点。"
  ].join("\n");
  const buildOnboardingPack = (lead: PilotLead) => [
    "Basevora 客户开通交接包",
    "",
    `客户：${lead.company || lead.name || lead.contact}`,
    `联系方式：${lead.contact}`,
    `项目类型：${lead.projectType}`,
    `当前阶段：${lead.currentStage}`,
    `主要痛点：${lead.mainPain}`,
    "",
    "一、开通顺序",
    "1. 创建平台账号，计划选择 paid。",
    "2. 创建客户项目，生成默认项目 API Key。",
    "3. 复制 API Base URL、Project ID、服务端 API Key 给实施负责人，仅放服务端。",
    "4. 按客户场景确认数据表、Auth、OSS、AI 中转、短信邮件、支付是否需要启用。",
    "5. 生成付款链接或确认线下付款。",
    "6. 召开 30 分钟启动会，锁定第一周目标和验收标准。",
    "",
    "二、客户侧需要准备",
    "- 项目负责人和技术联系人。",
    "- 业务页面或接口说明。",
    "- 如果需要短信、邮件、OSS、支付或域名，提供对应账号配置并确认谁持有密钥。",
    "- 是否使用真实用户数据，如果使用，需要先确认数据边界。",
    "",
    "三、Basevora 不代持",
    "- 不长期代持客户云账号、域名账号、支付商户号或上游模型密钥。",
    "- 不把未完成配置的微信支付、合规审计或 SLA 写成已承诺能力。",
    "",
    "四、启动会验收口径",
    "- 第一周至少跑通一个真实项目链路。",
    "- 双方确认继续商用、续费、私有化评估或暂停。"
  ].join("\n");
  const buildScopeSentNote = (lead: PilotLead) => [
    "已发送商用范围，下一步确认付款链接或启动会。",
    `商用目标：围绕「${lead.mainPain}」跑通真实项目接入。`
  ].join("\n");
  const leadActionsExport = [
    "Basevora 今日线索跟进",
    `活跃线索：${activeLeads.length}`,
    `待首回：${statusCounts.new}`,
    `待约沟通：${statusCounts.qualified}`,
    `待发范围/付款：${statusCounts.contacted}`,
    "",
    ...activeLeads.slice(0, 10).map((lead, index) =>
      `${index + 1}. ${lead.company || lead.name || lead.contact}，${statusLabel[lead.status]}，评分 ${leadFitScore(lead)}/100，下一步：${leadNextAction(lead)}`
    )
  ].join("\n");

  return (
    <section className="panel leads-panel">
      <div className="panel-heading">
        <div>
          <p>Lead operations</p>
          <h2>客户跟进</h2>
        </div>
        <button type="button" className="text-button" disabled={props.disabled} onClick={props.onRefresh}>
          刷新
        </button>
      </div>

      <div className="lead-ops-hero">
        <div>
          <span>Today pipeline</span>
          <strong>{activeLeads.length} 条活跃线索</strong>
          <p>优先处理新线索和已筛选线索，把每一次回复推进到明确的沟通、范围或付款动作。</p>
        </div>
        <button type="button" className="secondary" disabled={props.disabled} onClick={() => void props.copyText(leadActionsExport)}>
          复制今日跟进清单
        </button>
      </div>

      <div className="leads-summary">
        {(["new", "qualified", "contacted", "won", "lost"] as PilotLeadStatus[]).map((status) => (
          <span key={status}>
            <strong>{statusCounts[status]}</strong>
            {statusLabel[status]}
          </span>
        ))}
        <span>
          <strong>{qualifiedRate}%</strong>
          有效线索率
        </span>
        <span>
          <strong>{conversionRate}%</strong>
          成交率
        </span>
      </div>

      <div className="lead-toolbar">
        <div className="lead-filter-group">
          {(["all", "new", "qualified", "contacted", "won", "lost"] as Array<PilotLeadStatus | "all">).map((status) => (
            <button
              key={status}
              type="button"
              className={statusFilter === status ? "active" : ""}
              disabled={props.disabled}
              onClick={() => setStatusFilter(status)}
            >
              {status === "all" ? "全部" : statusLabel[status]}
            </button>
          ))}
        </div>
        <input
          value={searchTerm}
          disabled={props.disabled}
          onChange={(event) => setSearchTerm(event.target.value)}
          placeholder="搜索公司、联系方式、痛点或备注"
        />
      </div>

      {props.leads.length === 0 ? (
        <EmptyState text="外部开通入口关闭后，线索只来自负责人录入或已确认客户沟通。先看联系渠道、项目阶段和主要痛点，再决定是否约启动沟通。" />
      ) : null}

      {props.leads.length > 0 && filteredLeads.length === 0 ? (
        <EmptyState text="当前筛选条件下没有线索。" />
      ) : null}

      <div className="lead-list">
        {filteredLeads.map((lead) => (
          <article key={lead.id} className="lead-item">
            <div className="lead-main">
              <div>
                <span className={`status-pill ${lead.status === "won" ? "ready" : lead.status === "lost" ? "pending" : ""}`}>
                  {statusLabel[lead.status]}
                </span>
                <span className={`lead-score ${leadFitScore(lead) >= 80 ? "hot" : leadFitScore(lead) >= 50 ? "warm" : ""}`}>
                  {leadFitScore(lead)}/100
                </span>
                <h3>{lead.company || lead.name || lead.contact}</h3>
                <p>{lead.mainPain}</p>
              </div>
              <dl>
                <div><dt>联系</dt><dd>{lead.contact}</dd></div>
                <div><dt>类型</dt><dd>{lead.projectType}</dd></div>
                <div><dt>阶段</dt><dd>{lead.currentStage}</dd></div>
                <div><dt>来源</dt><dd>{lead.sourcePath ?? "public form"}</dd></div>
                <div><dt>时间</dt><dd>{new Date(lead.createdAt).toLocaleString("zh-CN")}</dd></div>
              </dl>
              <div className="lead-next-action">
                <small>下一步</small>
                <strong>{leadNextAction(lead)}</strong>
                {lead.notes ? <p>{lead.notes}</p> : null}
              </div>
              {expandedLeadId === lead.id ? (
                <>
                  <div className="lead-close-kit">
                    <div>
                      <small>Close kit</small>
                      <strong>成交闭环</strong>
                      <p>按顺序复制范围、付款话术和启动会清单，发送后把线索标记到对应阶段。</p>
                    </div>
                    <div className="lead-close-actions">
                      <button type="button" disabled={props.disabled} onClick={() => void props.copyText(buildPilotScope(lead))}>
                        复制商用范围
                      </button>
                      <button
                        type="button"
                        disabled={props.disabled}
                        onClick={() => props.onUpdateLead(lead.id, { status: "contacted", score: Math.max(leadFitScore(lead), 80), notes: buildScopeSentNote(lead) })}
                      >
                        标记已发范围
                      </button>
                      <button type="button" disabled={props.disabled} onClick={() => void props.copyText(buildPaymentMessage(lead))}>
                        复制付款话术
                      </button>
                      <button type="button" disabled={props.disabled} onClick={() => void props.copyText(buildKickoffChecklist(lead))}>
                        复制启动会清单
                      </button>
                    </div>
                  </div>
                  <div className="lead-onboarding-kit">
                    <div>
                      <small>Onboarding</small>
                      <strong>真实用户开通向导</strong>
                      <p>成交后按账号、项目、密钥、能力检查、付款、启动会的顺序开通，避免漏项。</p>
                    </div>
                    <ol>
                      <li>创建平台账号，优先用客户邮箱，计划选择 paid。</li>
                      <li>创建客户项目并生成项目 API Key。</li>
                      <li>复制 Base URL、Project ID 和服务端密钥，提醒只放服务端。</li>
                      <li>检查 Auth、OSS、AI 中转、短信邮件、支付是否按范围启用。</li>
                      <li>生成付款链接，付款后安排 30 分钟启动会。</li>
                    </ol>
                    <div className="lead-onboarding-actions">
                      <button type="button" disabled={props.disabled} onClick={() => props.onPrepareOnboarding(lead)}>
                        预填开通表单
                      </button>
                      <button type="button" disabled={props.disabled} onClick={() => void props.copyText(buildOnboardingPack(lead))}>
                        复制开通交接包
                      </button>
                      <button type="button" disabled={props.disabled} onClick={() => props.onOpenPanel("billing")}>
                        去生成付款链接
                      </button>
                    </div>
                  </div>
                </>
              ) : null}
            </div>
            <div className="lead-actions">
              <select
                value={lead.status}
                disabled={props.disabled}
                onChange={(event) =>
                  props.onUpdateLead(lead.id, { status: event.target.value as PilotLeadStatus })
                }
              >
                {(["new", "qualified", "contacted", "won", "lost"] as PilotLeadStatus[]).map((status) => (
                  <option key={status} value={status}>{statusLabel[status]}</option>
                ))}
              </select>
              <button type="button" disabled={props.disabled} onClick={() => props.onUpdateLead(lead.id, { status: "contacted" })}>
                标记已联系
              </button>
              <button type="button" className="secondary" disabled={props.disabled} onClick={() => props.onUpdateLead(lead.id, { status: "qualified", score: Math.max(leadFitScore(lead), 80), notes: leadNextAction({ ...lead, status: "qualified" }) })}>
                适合商用
              </button>
              <button type="button" className="secondary" disabled={props.disabled} onClick={() => props.onUpdateLead(lead.id, { status: "won", score: 100 })}>
                标记成交
              </button>
              <button
                type="button"
                className="secondary"
                disabled={props.disabled}
                onClick={() => setExpandedLeadId((current) => (current === lead.id ? null : lead.id))}
              >
                {expandedLeadId === lead.id ? "收起闭环" : "成交闭环"}
              </button>
              <button type="button" className="text-button" disabled={props.disabled} onClick={() => void props.copyText(buildLeadReply(lead))}>
                复制首回
              </button>
              <button type="button" className="text-button" disabled={props.disabled} onClick={() => void props.copyText(buildCallBrief(lead))}>
                复制沟通提纲
              </button>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}

function BillingPanel(props: {
  packages: BillingPackage[];
  orders: BillingOrder[];
  latestCheckout: BillingCheckout | null;
  runtimeStatus: RuntimeStatusResponse | null;
  aiUsageSummary: AiRelayUsageSummary | null;
  isSignedIn: boolean;
  onCreateCheckout: (packageId: string, provider: BillingPaymentProvider, options?: BillingCheckoutOptions) => void;
  onRefreshOrders: () => void;
  copyText: (value: string) => Promise<void>;
  disabled: boolean;
}) {
  const alipayReady = Boolean(props.runtimeStatus?.billing.alipayConfigured);
  const wechatReady = Boolean(props.runtimeStatus?.billing.wechatPayConfigured);
  const pilotScopeTemplate = [
    "Basevora 30 天商用交付范围",
    "",
    "客户：",
    "项目：",
    "负责人：",
    "商用周期：30 天",
    "商用金额：",
    "",
    "一、商用目标",
    "- ",
    "",
    "二、本轮范围",
    "- ",
    "",
    "三、不包含范围",
    "- ",
    "",
    "四、成功指标",
    "- ",
    "",
    "五、双方负责人",
    "- 客户侧：",
    "- Basevora：",
    "",
    "六、付款和启动",
    "- 付款方式：支付宝付款链接",
    "- 启动条件：付款完成后安排启动会",
    "- 启动会时间："
  ].join("\n");
  const paymentMessageTemplate = [
    "我这边先按我们确认的 30 天商用范围生成付款链接。",
    "",
    "付款完成后，我们约一次 30 分钟启动会，把商用目标、账号、数据边界、交付节奏和第一周任务确认下来。",
    "",
    "付款链接："
  ].join("\n");
  const kickoffChecklistTemplate = [
    "商用启动会清单",
    "",
    "1. 确认商用目标和成功指标",
    "2. 确认第一周要接入的项目",
    "3. 确认账号、域名、短信、邮件、OSS、AI 中转或支付的配置边界",
    "4. 确认不包含的能力",
    "5. 确认每周复盘时间",
    "6. 确认客户侧负责人和 Basevora 负责人",
    "7. 确认风险和回滚方式"
  ].join("\n");
  const weeklyReviewTemplate = [
    "Basevora 商用交付周复盘",
    "",
    "本周目标：",
    "已完成：",
    "阻塞：",
    "客户侧需要配合：",
    "Basevora 下周动作：",
    "是否影响商用成功指标："
  ].join("\n");
  const orderStatusLabel: Record<BillingOrder["status"], string> = {
    pending: "待支付",
    paid: "已支付",
    closed: "已关闭",
    failed: "失败"
  };

  return (
    <section className="billing-layout">
      <div className="panel billing-main">
        <div className="panel-heading">
          <div>
            <p>Commercial checkout</p>
            <h2>收款</h2>
          </div>
          <CreditCard size={20} />
        </div>

        <div className="billing-status-row">
          <span className={alipayReady ? "status-pill ready" : "status-pill"}>支付宝 {alipayReady ? "可用" : "未配置"}</span>
          <span className={wechatReady ? "status-pill ready" : "status-pill pending"}>微信支付 {wechatReady ? "可用" : "待启用"}</span>
          <span className={props.isSignedIn ? "status-pill ready" : "status-pill pending"}>
            平台账号 {props.isSignedIn ? "已登录" : "待登录"}
          </span>
        </div>

        {!props.isSignedIn ? <EmptyState text="先登录平台账号，再为客户生成付款链接和订单记录。" /> : null}
        {props.packages.length === 0 ? <EmptyState text="正在等待 API 返回可售套餐。" /> : null}

        <div className="billing-packages">
          {props.packages.map((billingPackage) => (
            <article key={billingPackage.id} className="billing-package">
              <div>
                <span>{billingPackage.id.includes("founder") ? "Founder delivery" : "Commercial delivery"}</span>
                <strong>{billingPackage.name}</strong>
                <p>{billingPackage.description}</p>
              </div>
              <div className="billing-price-row">
                <strong>{formatCny(billingPackage.amountCents)}</strong>
                <button
                  type="button"
                  disabled={props.disabled || !props.isSignedIn || !alipayReady}
                  onClick={() => props.onCreateCheckout(billingPackage.id, "alipay")}
                >
                  生成支付宝链接
                </button>
              </div>
            </article>
          ))}
        </div>

        {props.latestCheckout ? (
          <article className="billing-checkout">
            <div>
              <span>最新付款链接</span>
              <strong>{formatCny(props.latestCheckout.order.amountCents)} · {orderStatusLabel[props.latestCheckout.order.status]}</strong>
              <code>{props.latestCheckout.order.outTradeNo}</code>
            </div>
            <div className="button-row">
              {props.latestCheckout.payment.paymentUrl ? (
                <button
                  type="button"
                  disabled={props.disabled}
                  onClick={() => window.open(props.latestCheckout!.payment.paymentUrl, "_blank", "noopener,noreferrer")}
                >
                  <ExternalLink size={16} />
                  打开支付页
                </button>
              ) : null}
              <button
                type="button"
                className="secondary"
                disabled={props.disabled}
                onClick={() => void props.copyText(props.latestCheckout?.order.outTradeNo ?? "")}
              >
                复制订单号
              </button>
            </div>
          </article>
        ) : null}
      </div>

      <div className="panel billing-orders">
        <div className="panel-heading">
          <div>
            <p>Orders</p>
            <h2>最近订单</h2>
          </div>
          <button type="button" className="text-button" disabled={props.disabled || !props.isSignedIn} onClick={props.onRefreshOrders}>
            刷新
          </button>
        </div>

        {props.orders.length === 0 ? <EmptyState text="生成付款链接后，订单会出现在这里。" /> : null}
        <div className="billing-order-list">
          {props.orders.map((order) => (
            <article key={order.id} className="billing-order">
              <div>
                <strong>{formatCny(order.amountCents)}</strong>
                <span>{order.provider === "alipay" ? "支付宝" : "微信支付"} · {orderStatusLabel[order.status]}</span>
                <code>{order.outTradeNo}</code>
              </div>
              <em>{new Date(order.createdAt).toLocaleString("zh-CN")}</em>
            </article>
          ))}
        </div>
      </div>

      <div className="panel usage-stats-panel">
        <div className="panel-heading">
          <div>
            <p>Usage Stats</p>
            <h2>用量统计</h2>
          </div>
          <BarChart3 size={20} />
        </div>
        <div className="usage-grid">
          <article className="usage-card">
            <strong>AI 调用</strong>
            <span className="muted">本月 AI Relay 请求次数</span>
            <em className="usage-value">{props.aiUsageSummary?.requestCount ?? 0} 次</em>
          </article>
          <article className="usage-card">
            <strong>Token 用量</strong>
            <span className="muted">预估 Token 总数</span>
            <em className="usage-value">{formatNumber(props.aiUsageSummary?.totalTokensEstimate ?? 0)}</em>
          </article>
          <article className="usage-card">
            <strong>成功率</strong>
            <span className="muted">成功请求占比</span>
            <em className="usage-value">
              {props.aiUsageSummary?.requestCount
                ? Math.round(((props.aiUsageSummary.successCount / props.aiUsageSummary.requestCount) * 100)) + '%'
                : '0%'}
            </em>
          </article>
          <article className="usage-card">
            <strong>存储空间</strong>
            <span className="muted">待实现接</span>
            <em className="usage-value muted">即将上线</em>
          </article>
        </div>

        {/* 配额进度条 */}
        {(() => {
          const requestCount = props.aiUsageSummary?.requestCount ?? 0;
          const freeLimit = 1000; // 假设免费额度为1000次
          const usagePercent = Math.min((requestCount / freeLimit) * 100, 100);
          let barClass = 'quota-bar-fill';
          if (usagePercent >= 80) barClass += ' danger';
          else if (usagePercent >= 60) barClass += ' warning';

          return (
            <div className="quota-progress">
              <div className="quota-progress-header">
                <strong>AI 调用配额使用</strong>
                <span>{requestCount} / {freeLimit} 次</span>
              </div>
              <div className="quota-bar-container">
                <div className={barClass} style={{ width: `${usagePercent}%` }} />
              </div>
              <div className="quota-info">
                <span>已用 {usagePercent.toFixed(1)}%</span>
                <span>剩余 {freeLimit - requestCount} 次</span>
              </div>
            </div>
          );
        })()}

        {/* 成功率环形图 */}
        {(() => {
          const requestCount = props.aiUsageSummary?.requestCount ?? 0;
          const successCount = props.aiUsageSummary?.successCount ?? 0;
          const successRate = requestCount > 0 ? (successCount / requestCount) * 100 : 0;
          const failedRate = 100 - successRate;
          const circumference = 2 * Math.PI * 45; // r=45
          const successArc = (successRate / 100) * circumference;
          const failedArc = (failedRate / 100) * circumference;

          return (
            <div className="ring-chart-container">
              <div className="ring-chart">
                <svg width="120" height="120" viewBox="0 0 120 120">
                  <defs>
                    <linearGradient id="gradient-primary" x1="0%" y1="0%" x2="100%" y2="100%">
                      <stop offset="0%" stopColor="oklch(72% 0.18 155)" />
                      <stop offset="100%" stopColor="oklch(65% 0.16 165)" />
                    </linearGradient>
                  </defs>
                  <circle className="ring-chart-bg" cx="60" cy="60" r="45" />
                  <circle
                    className="ring-chart-fill"
                    cx="60"
                    cy="60"
                    r="45"
                    strokeDasharray={`${successArc} ${circumference}`}
                  />
                </svg>
                <div className="ring-chart-text">
                  <strong>{successRate.toFixed(1)}%</strong>
                  <span>成功率</span>
                </div>
              </div>
              <div className="ring-chart-legend">
                <div className="legend-item">
                  <div className="legend-color success" />
                  <span>成功: {successCount} 次 ({successRate.toFixed(1)}%)</span>
                </div>
                <div className="legend-item">
                  <div className="legend-color failed" />
                  <span>失败: {requestCount - successCount} 次 ({failedRate.toFixed(1)}%)</span>
                </div>
              </div>
            </div>
          );
        })()}

        <p className="muted" style={{ marginTop: '12px', fontSize: '13px' }}>
          提示：SMS、存储、数据库行数等用量统计正在开发中。
        </p>
      </div>

      <div className="panel pilot-close-panel">
        <div className="panel-heading">
          <div>
            <p>Commercial launch</p>
            <h2>团队商用成交助手</h2>
          </div>
          <ListChecks size={20} />
        </div>
        <div className="pilot-close-flow">
          {[
            ["筛选", "确认真实项目、负责人、交付痛点和 30 天目标。"],
            ["定范围", "只承诺本轮要跑通的后端、AI 中转、存储、短信或支付链路。"],
            ["收款", "在本页生成支付宝付款链接，付款后再启动交付。"],
            ["复盘", "每周记录完成项、阻塞和是否影响成功指标。"]
          ].map(([label, detail]) => (
            <article key={label}>
              <strong>{label}</strong>
              <span>{detail}</span>
            </article>
          ))}
        </div>
        <div className="pilot-close-actions">
          <button type="button" disabled={props.disabled} onClick={() => void props.copyText(pilotScopeTemplate)}>
            复制商用范围
          </button>
          <button type="button" disabled={props.disabled} onClick={() => void props.copyText(paymentMessageTemplate)}>
            复制付款话术
          </button>
          <button type="button" disabled={props.disabled} onClick={() => void props.copyText(kickoffChecklistTemplate)}>
            复制启动清单
          </button>
          <button type="button" disabled={props.disabled} onClick={() => void props.copyText(weeklyReviewTemplate)}>
            复制周复盘
          </button>
        </div>
      </div>
    </section>
  );
}

function BillingGoalPanel(props: {
  packages: BillingPackage[];
  orders: BillingOrder[];
  latestCheckout: BillingCheckout | null;
  runtimeStatus: RuntimeStatusResponse | null;
  isSignedIn: boolean;
  selectedPackageId: string;
  setSelectedPackageId: (value: string) => void;
  onCreateCheckout: (packageId: string, provider: BillingPaymentProvider, options?: BillingCheckoutOptions) => void;
  onRefreshOrders: () => void;
  setActivePanel: (panel: Panel) => void;
  copyText: (value: string) => Promise<void>;
  disabled: boolean;
}) {
  const alipayReady = Boolean(props.runtimeStatus?.billing.alipayConfigured);
  const wechatReady = Boolean(props.runtimeStatus?.billing.wechatPayConfigured);
  const billingReady = alipayReady || wechatReady;
  const selectedPackage =
    props.packages.find((billingPackage) => billingPackage.id === props.selectedPackageId) ??
    props.packages.find((billingPackage) => billingPackage.id === "team_trial_30d") ??
    props.packages[0];
  const checkoutPackage = props.packages.find(
    (billingPackage) => billingPackage.id === props.latestCheckout?.order.packageId
  );
  const handoffPackage = checkoutPackage ?? selectedPackage;
  const selectedProvider: BillingPaymentProvider = alipayReady ? "alipay" : "wechat";
  const selectedProviderLabel = selectedProvider === "alipay" ? "支付宝" : "微信支付";
  const latestPaymentUrl = props.latestCheckout?.payment.paymentUrl ?? props.latestCheckout?.payment.codeUrl ?? "";
  const canOpenPaymentPage = Boolean(props.latestCheckout?.payment.paymentUrl);
  const canCreateCheckout = Boolean(props.isSignedIn && selectedPackage && billingReady);
  const orderStatusLabel: Record<BillingOrder["status"], string> = {
    pending: "待支付",
    paid: "已支付",
    closed: "已关闭",
    failed: "失败"
  };
  const latestStatus = props.latestCheckout ? orderStatusLabel[props.latestCheckout.order.status] : "待生成";
  const handoffAmount = props.latestCheckout?.order.amountCents ?? handoffPackage?.amountCents;
  const paymentMessage = [
    "我这边已经生成 Basevora 商用付款链接。",
    "",
    `套餐：${handoffPackage?.name ?? "团队商用版"}`,
    `金额：${typeof handoffAmount === "number" ? formatCny(handoffAmount) : "待确认"}`,
    `付款链接：${latestPaymentUrl || "待生成"}`,
    "",
    "付款完成后，我们安排一次 30 分钟启动会，确认商用目标、负责人、接入边界和第一周任务。"
  ].join("\n");
  const kickoffChecklist = [
    "Basevora 商用启动清单",
    "",
    "1. 确认商用目标和成功指标",
    "2. 确认客户侧负责人和 Basevora 负责人",
    "3. 确认第一周要接入的项目、账号和服务端凭证",
    "4. 确认支付、短信、邮件、存储、AI 中转等配置边界",
    "5. 确认不包含范围、回滚方式和每周复盘时间"
  ].join("\n");
  const scopeBrief = [
    "Basevora 30 天商用交付范围",
    "",
    "客户：",
    "项目：",
    `套餐：${handoffPackage?.name ?? "待选择"}`,
    `金额：${typeof handoffAmount === "number" ? formatCny(handoffAmount) : "待确认"}`,
    "",
    "本轮目标：",
    "- ",
    "",
    "本轮范围：",
    "- ",
    "",
    "验收指标：",
    "- ",
    "",
    "启动条件：客户完成付款后安排启动会。"
  ].join("\n");
  const steps = [
    {
      label: "1",
      title: "登录平台账号",
      done: props.isSignedIn,
      detail: props.isSignedIn ? "平台账号已登录，可以生成订单。" : "先登录或注册平台账号，订单会归属到这个账号。",
      action: "去登录",
      onAction: () => props.setActivePanel("overview"),
      disabled: props.disabled
    },
    {
      label: "2",
      title: "确认支付通道",
      done: billingReady,
      detail: billingReady ? `${selectedProviderLabel}通道可用，可以生成商用付款链接。` : "上线前需要至少配置一个支付通道。",
      action: "看配置",
      onAction: () => props.setActivePanel("settings"),
      disabled: props.disabled
    },
    {
      label: "3",
      title: "选择商用套餐",
      done: Boolean(selectedPackage),
      detail: selectedPackage ? `${selectedPackage.name}，${formatCny(selectedPackage.amountCents)}。` : "等待 API 返回可售套餐。",
      action: "看套餐",
      onAction: () => props.setActivePanel("billing"),
      disabled: props.disabled
    },
    {
      label: "4",
      title: "生成付款链接",
      done: Boolean(latestPaymentUrl),
      detail: latestPaymentUrl ? `订单已生成，状态：${latestStatus}。` : "点击生成后，付款链接和订单号会留在当前页。",
      action: "生成链接",
      onAction: () => {
        if (selectedPackage) {
          props.onCreateCheckout(selectedPackage.id, selectedProvider, { openPaymentPage: false });
        }
      },
      disabled: props.disabled || !canCreateCheckout
    },
    {
      label: "5",
      title: "复制给客户",
      done: Boolean(latestPaymentUrl),
      detail: latestPaymentUrl ? "付款话术已带上套餐、金额和链接。" : "生成链接后，再复制付款说明发给客户。",
      action: "复制话术",
      onAction: () => void props.copyText(paymentMessage),
      disabled: props.disabled || !latestPaymentUrl
    }
  ];
  const completedCount = steps.filter((step) => step.done).length;
  const progressPercent = Math.round((completedCount / steps.length) * 100);
  const nextStep = steps.find((step) => !step.done);

  return (
    <section className="billing-goal">
      <div className="billing-goal-hero panel">
        <div>
          <p>Commercial checkout</p>
          <h2>开始商用收款</h2>
          <span>
            目标不是先研究账单系统，而是完成一条能发给客户的收款链路：选套餐、生成付款链接、复制话术，再进入启动会。
          </span>
        </div>
        <div className="billing-goal-progress">
          <div className="activation-progress" aria-label={`收款任务进度 ${progressPercent}%`}>
            <span style={{ width: `${progressPercent}%` }} />
          </div>
          <strong>{completedCount}/{steps.length} 完成</strong>
          <button
            type="button"
            disabled={nextStep?.disabled ?? props.disabled}
            onClick={nextStep?.onAction ?? (() => props.setActivePanel("billing"))}
          >
            {nextStep?.action ?? "打开收款"}
            <ArrowRight size={15} />
          </button>
        </div>
      </div>

      <div className="task-step-list billing-step-list">
        {steps.map((step) => (
          <article key={step.title} className={step.done ? "task-step done" : "task-step"}>
            <div className="task-step-index">{step.done ? "✓" : step.label}</div>
            <div>
              <strong>{step.title}</strong>
              <span>{step.detail}</span>
            </div>
            {!step.done ? (
              <button type="button" disabled={step.disabled} onClick={step.onAction}>
                {step.action}
              </button>
            ) : null}
          </article>
        ))}
      </div>

      <div className="billing-goal-grid">
        <section className="panel">
          <div className="panel-heading">
            <div>
              <p>Package</p>
              <h2>选择要收款的套餐</h2>
            </div>
            <CreditCard size={20} />
          </div>
          <div className="billing-status-row">
            <span className={props.isSignedIn ? "status-pill ready" : "status-pill pending"}>
              平台账号 {props.isSignedIn ? "已登录" : "待登录"}
            </span>
            <span className={alipayReady ? "status-pill ready" : "status-pill pending"}>
              支付宝 {alipayReady ? "可用" : "未配置"}
            </span>
            <span className={wechatReady ? "status-pill ready" : "status-pill pending"}>
              微信支付 {wechatReady ? "可用" : "待启用"}
            </span>
          </div>
          <div className="billing-goal-form">
            <label>
              <span>商用套餐</span>
              <select
                value={selectedPackage?.id ?? ""}
                disabled={props.disabled || props.packages.length === 0}
                onChange={(event) => props.setSelectedPackageId(event.target.value)}
              >
                {props.packages.length === 0 ? <option value="">等待套餐加载</option> : null}
                {props.packages.map((billingPackage) => (
                  <option key={billingPackage.id} value={billingPackage.id}>
                    {billingPackage.name} · {formatCny(billingPackage.amountCents)}
                  </option>
                ))}
              </select>
            </label>
            {selectedPackage ? (
              <article className="billing-goal-package">
                <span>推荐先跑 30 天商用交付</span>
                <strong>{selectedPackage.name} · {formatCny(selectedPackage.amountCents)}</strong>
                <p>{selectedPackage.description}</p>
              </article>
            ) : (
              <EmptyState text="正在等待 API 返回可售套餐。" />
            )}
            <div className="billing-action-row">
              <button type="button" disabled={props.disabled || !canCreateCheckout} onClick={steps[3]!.onAction}>
                生成{selectedProviderLabel}链接
              </button>
              <button type="button" disabled={props.disabled || !props.isSignedIn} onClick={props.onRefreshOrders}>
                刷新订单
              </button>
            </div>
          </div>
          {!props.isSignedIn ? (
            <EmptyState
              text="先登录平台账号，再生成付款链接。"
              actionLabel="回到首页登录"
              onAction={() => props.setActivePanel("overview")}
              disabled={props.disabled}
            />
          ) : null}
          {props.isSignedIn && !billingReady ? (
            <EmptyState
              text="支付通道还未配置。上线商用前需要补齐支付宝或微信支付配置。"
              actionLabel="查看项目设置"
              onAction={() => props.setActivePanel("settings")}
              disabled={props.disabled}
            />
          ) : null}
        </section>

        <section className="panel billing-goal-result">
          <div className="panel-heading">
            <div>
              <p>Checkout</p>
              <h2>{latestPaymentUrl ? "付款链接已生成" : "等待生成付款链接"}</h2>
            </div>
            <Activity size={20} />
          </div>
          {props.latestCheckout ? (
            <div className="billing-result-card ready">
              <CheckCircle2 size={18} />
              <div>
                <strong>{formatCny(props.latestCheckout.order.amountCents)} · {latestStatus}</strong>
                <span>{props.latestCheckout.order.provider === "alipay" ? "支付宝" : "微信支付"}订单号：{props.latestCheckout.order.outTradeNo}</span>
              </div>
            </div>
          ) : (
            <EmptyState text="点击生成链接后，订单号、付款链接和复制话术会显示在这里。" />
          )}
          <div className="billing-payment-output">
            <span>付款链接</span>
            <code>{latestPaymentUrl || "还没有付款链接。"}</code>
          </div>
          <div className="billing-action-row">
            <button type="button" disabled={props.disabled || !latestPaymentUrl} onClick={() => void props.copyText(latestPaymentUrl)}>
              复制链接
            </button>
            <button
              type="button"
              disabled={props.disabled || !canOpenPaymentPage}
              onClick={() => window.open(props.latestCheckout?.payment.paymentUrl, "_blank", "noopener,noreferrer")}
            >
              <ExternalLink size={15} />
              打开支付页
            </button>
          </div>
          <div className="billing-goal-order-list">
            {props.orders.slice(0, 3).map((order) => (
              <article key={order.id}>
                <strong>{formatCny(order.amountCents)}</strong>
                <span>{order.provider === "alipay" ? "支付宝" : "微信支付"} · {orderStatusLabel[order.status]}</span>
                <code>{order.outTradeNo}</code>
              </article>
            ))}
          </div>
        </section>
      </div>

      <section className="panel billing-handoff">
        <div>
          <p>Ready to send</p>
          <h2>{latestPaymentUrl ? "可以把付款说明发给客户" : "先生成商用付款链接"}</h2>
          <span>
            交接时只发客户能理解的三件事：套餐和金额、付款链接、付款后启动会。内部范围和验收指标单独沉淀，避免口头承诺失控。
          </span>
        </div>
        <div className="billing-handoff-list">
          <span>{handoffPackage ? `套餐：${handoffPackage.name}` : "套餐待选择"}</span>
          <span>{typeof handoffAmount === "number" ? `金额：${formatCny(handoffAmount)}` : "金额待确认"}</span>
          <span>{billingReady ? `通道：${selectedProviderLabel}` : "支付通道待配置"}</span>
          <span>{props.latestCheckout ? `订单：${latestStatus}` : "订单待生成"}</span>
        </div>
        <div className="billing-copy-card">
          <div className="template-sdk-heading">
            <strong>客户付款话术</strong>
            <button type="button" disabled={props.disabled} onClick={() => void props.copyText(paymentMessage)}>
              <Copy size={14} />
              复制
            </button>
          </div>
          <pre>{paymentMessage}</pre>
        </div>
        <div className="billing-copy-card">
          <div className="template-sdk-heading">
            <strong>启动和范围</strong>
            <button type="button" disabled={props.disabled} onClick={() => void props.copyText(`${scopeBrief}\n\n${kickoffChecklist}`)}>
              <Copy size={14} />
              复制
            </button>
          </div>
          <pre>{scopeBrief}</pre>
        </div>
      </section>
    </section>
  );
}

function OnboardingGuidePanel(props: {
  selectedProject: LingBaseProject | undefined;
  hasRuntimeKey: boolean;
  tableCount: number;
  authUserCount: number;
  bucketCount: number;
  defaultTableName: string;
  aiRelayReady: boolean;
  alipayReady: boolean;
  setActivePanel: (panel: Panel) => void;
  copyText: (value: string) => Promise<void>;
  disabled: boolean;
}) {
  const projectId = props.selectedProject?.id ?? "your-project-id";
  const tableName = props.defaultTableName || "app_todos";
  const sdkInstallSnippet = "npm install @lingbase/sdk-js";
  const apiKeySnippet = [
    "import { createClient } from \"@lingbase/sdk-js\";",
    "",
    "const lingbase = createClient({",
    "  baseUrl: \"https://basevora.tokenaicloud.com/api\",",
    "  apiKey: process.env.LINGBASE_API_KEY",
    "});"
  ].join("\n");
  const querySnippet = [
    `const rows = await lingbase.from("${projectId}", "${tableName}").select({ limit: 20 });`,
    "console.log(rows);"
  ].join("\n");
  const aiRelaySnippet = [
    `const completion = await lingbase.createChatCompletion("${projectId}", {`,
    "  model: \"deepseek-chat\",",
    "  messages: [{ role: \"user\", content: \"用一句话总结我的产品\" }]",
    "});"
  ].join("\n");
  const steps = [
    {
      label: "1",
      title: "创建项目",
      done: Boolean(props.selectedProject),
      detail: props.selectedProject ? `当前项目：${props.selectedProject.name}` : "先创建一个业务项目，后续所有密钥、表、认证和文件都挂在项目下面。",
      panel: "quickstart" as Panel,
      action: "去创建项目"
    },
    {
      label: "2",
      title: "拿到服务端凭证",
      done: props.hasRuntimeKey,
      detail: props.hasRuntimeKey ? "服务端凭证已验证，可以安全调用项目能力。" : "创建或粘贴项目密钥，再点验证。它只放在服务端，用来保护你的项目。",
      panel: "keys" as Panel,
      action: "管理密钥"
    },
    {
      label: "3",
      title: "生成业务数据表",
      done: props.tableCount > 0,
      detail: props.tableCount > 0 ? `已加载 ${props.tableCount} 张表。` : "用数据模板，从门店会员、私域订单、工单或知识库场景开始。",
      panel: "ai" as Panel,
      action: "用模板建表"
    },
    {
      label: "4",
      title: "跑通认证和文件",
      done: props.authUserCount > 0 || props.bucketCount > 0,
      detail: `认证用户 ${props.authUserCount} 个，文件桶 ${props.bucketCount} 个。先跑一个验证码/账号登录，再测上传下载。`,
      panel: props.authUserCount > 0 ? "storage" as Panel : "auth" as Panel,
      action: props.authUserCount > 0 ? "测试文件" : "测试认证"
    },
    {
      label: "5",
      title: "接入 AI 对话",
      done: props.aiRelayReady,
      detail: props.aiRelayReady ? "AI 中转已可用，前端不需要暴露模型密钥。" : "AI 通道暂未就绪时，不要把上游模型密钥给前端。",
      panel: "apiDocs" as Panel,
      action: "查看调用示例"
    },
    {
      label: "6",
      title: "生成付款链接",
      done: props.alipayReady,
      detail: props.alipayReady ? "支付宝收款链路已配置，可为商用交付生成付款链接。" : "先完成支付配置，再开放商用交付付款。",
      panel: "billingGoal" as Panel,
      action: "生成付款链接"
    }
  ];
  const nextStep = steps.find((step) => !step.done) ?? steps[steps.length - 1]!;
  const primers = [
    {
      title: "项目",
      detail: "一个真实业务或客户环境。密钥、数据表、认证用户和文件都挂在同一个项目下。"
    },
    {
      title: "服务端凭证",
      detail: "也叫 API 密钥。开发人员放在后端环境变量里，普通用户只需要知道它是项目的安全钥匙。"
    },
    {
      title: "数据表",
      detail: "业务数据的结构，例如会员、订单、工单、知识库。可以用模板先生成一套可演示表。"
    },
    {
      title: "交付检查",
      detail: "客户验收前确认 URL、登录、数据、认证、文件、AI 中转、备份和付款链路是否可用。"
    }
  ];

  return (
    <section className="onboarding-guide">
      <div className="guide-hero panel">
        <div>
          <p>新手教程</p>
          <h2>照着这 6 步做出第一个可用后端</h2>
          <span>
            不需要先理解所有概念。先建项目、拿服务端凭证、生成业务数据，再验证登录、文件、AI 和付款链接。
          </span>
        </div>
        <button type="button" disabled={props.disabled} onClick={() => props.setActivePanel(nextStep.panel)}>
          下一步：{nextStep.action}
          <ArrowRight size={17} />
        </button>
      </div>

      <div className="guide-primer">
        {primers.map((item) => (
          <article key={item.title}>
            <strong>{item.title}</strong>
            <span>{item.detail}</span>
          </article>
        ))}
      </div>

      <div className="guide-steps">
        {steps.map((step) => (
          <article key={step.title} className={step.done ? "guide-step done" : "guide-step"}>
            <div className="guide-step-index">{step.done ? "✓" : step.label}</div>
            <div>
              <strong>{step.title}</strong>
              <span>{step.detail}</span>
            </div>
            <button type="button" disabled={props.disabled} onClick={() => props.setActivePanel(step.panel)}>
              {step.action}
            </button>
          </article>
        ))}
      </div>

      <div className="guide-copy-grid">
        <article className="panel guide-copy-card">
          <div className="panel-heading">
            <div>
              <p>Install</p>
              <h2>安装 SDK</h2>
            </div>
            <button type="button" className="text-button" disabled={props.disabled} onClick={() => void props.copyText(sdkInstallSnippet)}>
              复制
            </button>
          </div>
          <pre>{sdkInstallSnippet}</pre>
        </article>
        <article className="panel guide-copy-card">
          <div className="panel-heading">
            <div>
              <p>Client</p>
              <h2>初始化客户端</h2>
            </div>
            <button type="button" className="text-button" disabled={props.disabled} onClick={() => void props.copyText(apiKeySnippet)}>
              复制
            </button>
          </div>
          <pre>{apiKeySnippet}</pre>
        </article>
        <article className="panel guide-copy-card">
          <div className="panel-heading">
            <div>
              <p>Database</p>
              <h2>读取数据</h2>
            </div>
            <button type="button" className="text-button" disabled={props.disabled} onClick={() => void props.copyText(querySnippet)}>
              复制
            </button>
          </div>
          <pre>{querySnippet}</pre>
        </article>
        <article className="panel guide-copy-card">
          <div className="panel-heading">
            <div>
              <p>AI relay</p>
              <h2>调用 AI 中转</h2>
            </div>
            <button type="button" className="text-button" disabled={props.disabled} onClick={() => void props.copyText(aiRelaySnippet)}>
              复制
            </button>
          </div>
          <pre>{aiRelaySnippet}</pre>
        </article>
      </div>
    </section>
  );
}

function ProjectPanel(props: {
  projectName: string;
  setProjectName: (value: string) => void;
  handleCreateProject: (event: FormEvent<HTMLFormElement>) => void;
  projects: LingBaseProject[];
  newApiKey: CreatedProjectApiKey | null;
  copyText: (value: string) => Promise<void>;
  disabled: boolean;
}) {
  return (
    <div className="panel">
      <div className="panel-heading">
        <div>
          <p>业务项目</p>
          <h2>创建中国业务项目</h2>
        </div>
        <FolderPlus size={20} />
      </div>
      <form onSubmit={props.handleCreateProject} className="form-row">
        <input
          value={props.projectName}
          onChange={(event) => props.setProjectName(event.target.value)}
          placeholder="例如：门店会员小程序"
        />
        <button type="submit" disabled={props.disabled}>创建</button>
      </form>
      <div className="stack" style={{ marginTop: '8px' }}>
        <button
          type="button"
          className="secondary"
          disabled={props.disabled}
          onClick={() => {
            props.setProjectName("示例：门店会员系统");
            // 自动触发表单提交
            setTimeout(() => {
              const form = document.querySelector<HTMLFormElement>('form.form-row');
              if (form) form.requestSubmit();
            }, 100);
          }}
        >
          ✨ 创建示例项目（预填充表和示例数据）
        </button>
      </div>
      <div className="project-list">
        {props.newApiKey ? (
          <article className="secret-box">
            <div>
              <strong>新的 API 密钥</strong>
              <span>请立即复制，原始密钥只显示一次。</span>
            </div>
            <code>{props.newApiKey.rawKey}</code>
            <button type="button" disabled={props.disabled} onClick={() => void props.copyText(props.newApiKey!.rawKey)}>复制密钥</button>
          </article>
        ) : null}
        {props.projects.map((project) => (
          <article key={project.id} className="project-item">
            <div>
              <strong>{project.name}</strong>
              <span>{project.id}</span>
            </div>
            <button type="button" disabled={props.disabled} onClick={() => void props.copyText(project.id)}>复制 ID</button>
          </article>
        ))}
      </div>
    </div>
  );
}

function ApiKeyPanel(props: {
  apiKeyInput: string;
  setApiKeyInput: (value: string) => void;
  apiKeys: ProjectApiKey[];
  keyStatus: string;
  handleCreateKey: (event: FormEvent<HTMLFormElement>) => void;
  handleVerifyKey: () => void;
  setActivePanel: (panel: Panel) => void;
  copyText: (value: string) => Promise<void>;
  hasProject: boolean;
  disabled: boolean;
}) {
  return (
    <div className="panel">
      <div className="panel-heading">
        <div>
          <p>服务端接入</p>
          <h2>API 密钥</h2>
        </div>
        <KeyRound size={20} />
      </div>
      <form onSubmit={props.handleCreateKey} className="form-row">
        <input value="控制台调试密钥" readOnly />
        <button type="submit" disabled={props.disabled || !props.hasProject}>创建</button>
      </form>
      <div className="stack">
        <input
          value={props.apiKeyInput}
          onChange={(event) => props.setApiKeyInput(event.target.value)}
          placeholder="粘贴原始 API 密钥"
        />
        <button type="button" disabled={props.disabled} onClick={() => void props.copyText(props.apiKeyInput)}>复制密钥</button>
        <button type="button" disabled={props.disabled || !props.hasProject || !props.apiKeyInput} onClick={props.handleVerifyKey}>验证密钥</button>
        <p className="muted">{props.keyStatus}</p>
        {!props.hasProject ? (
          <EmptyState
            text="先创建或选择项目，再管理 API 密钥。"
            hint="API 密钥用于服务端调用 Basevora 接口，每个项目可以有多个密钥。"
            actionLabel="去创建项目"
            onAction={() => props.setActivePanel("quickstart")}
            disabled={props.disabled}
          />
        ) : null}
        {props.hasProject && props.apiKeys.length === 0 ? (
          <EmptyState
            text="当前项目还没有 API 密钥。"
            hint="点击上面的「创建」按钮生成第一个密钥，然后复制保存（只显示一次）。"
            actionLabel="创建第一个密钥"
            onAction={props.handleCreateKey as any}
            disabled={props.disabled}
          />
        ) : null}
        {props.apiKeys.map((key) => (
          <article key={key.id} className="project-item">
            <div>
              <strong>{key.name}</strong>
              <span>{key.prefix}</span>
            </div>
            <em>{key.lastUsedAt ? "used" : "new"}</em>
          </article>
        ))}
      </div>
    </div>
  );
}

function AuthGoalPanel(props: {
  selectedProject: LingBaseProject | undefined;
  hasRuntimeKey: boolean;
  email: string;
  password: string;
  phoneNumber: string;
  phoneCode: string;
  setEmail: (value: string) => void;
  setPassword: (value: string) => void;
  setPhoneNumber: (value: string) => void;
  setPhoneCode: (value: string) => void;
  users: AuthUser[];
  session: AuthSession | null;
  handleSignUp: (event: FormEvent<HTMLFormElement>) => void;
  handleSignIn: () => void;
  handleRequestPhoneCode: () => void;
  handleConfirmPhoneCode: () => void;
  setActivePanel: (panel: Panel) => void;
  disabled: boolean;
}) {
  const hasProject = Boolean(props.selectedProject);
  const hasUser = props.users.length > 0;
  const hasSignedIn = Boolean(props.session);
  const hasPhoneVerifiedUser = props.users.some((user) => Boolean(user.phoneVerifiedAt));
  const steps = [
    {
      label: "1",
      title: "准备项目",
      done: hasProject,
      detail: hasProject ? `当前项目：${props.selectedProject?.name}` : "先创建一个业务项目，登录能力会挂在这个项目下。",
      action: "创建项目",
      panel: "quickstart" as Panel
    },
    {
      label: "2",
      title: "验证服务端凭证",
      done: props.hasRuntimeKey,
      detail: props.hasRuntimeKey ? "服务端凭证已验证，可以安全调用认证接口。" : "创建或粘贴项目 API 密钥，并验证它能访问当前项目。",
      action: "验证凭证",
      panel: "keys" as Panel
    },
    {
      label: "3",
      title: "创建测试用户",
      done: hasUser,
      detail: hasUser ? `已创建 ${props.users.length} 个测试用户。` : "用邮箱和密码创建一个测试账号，确认注册流程可用。",
      action: "填写测试账号",
      panel: "authGoal" as Panel
    },
    {
      label: "4",
      title: "完成一次登录",
      done: hasSignedIn,
      detail: hasSignedIn ? "登录成功，已经拿到用户会话。" : "用同一个测试账号登录，确认前端可以进入用户态。",
      action: "登录测试",
      panel: "authGoal" as Panel
    }
  ];
  const completedCount = steps.filter((step) => step.done).length;
  const progressPercent = Math.round((completedCount / steps.length) * 100);
  const nextStep = steps.find((step) => !step.done);
  const canTestAuth = hasProject && props.hasRuntimeKey;

  return (
    <section className="auth-goal">
      <div className="auth-goal-hero panel">
        <div>
          <p>Login setup</p>
          <h2>让用户能注册登录</h2>
          <span>
            目标是跑通一个真实账号：创建测试用户，完成一次登录，再确认短信验证码是否需要纳入本轮交付。
          </span>
        </div>
        <div className="auth-goal-progress">
          <div className="activation-progress" aria-label={`登录任务进度 ${progressPercent}%`}>
            <span style={{ width: `${progressPercent}%` }} />
          </div>
          <strong>{completedCount}/{steps.length} 完成</strong>
          <button
            type="button"
            disabled={props.disabled}
            onClick={() => props.setActivePanel(nextStep?.panel ?? "auth")}
          >
            {nextStep?.action ?? "打开完整认证面板"}
            <ArrowRight size={15} />
          </button>
        </div>
      </div>

      <div className="task-step-list">
        {steps.map((step) => (
          <article key={step.title} className={step.done ? "task-step done" : "task-step"}>
            <div className="task-step-index">{step.done ? "✓" : step.label}</div>
            <div>
              <strong>{step.title}</strong>
              <span>{step.detail}</span>
            </div>
            {!step.done && step.panel !== "authGoal" ? (
              <button type="button" disabled={props.disabled} onClick={() => props.setActivePanel(step.panel)}>
                {step.action}
              </button>
            ) : null}
          </article>
        ))}
      </div>

      <div className="auth-goal-grid">
        <section className="panel">
          <div className="panel-heading">
            <div>
              <p>Email login</p>
              <h2>创建并登录测试用户</h2>
            </div>
            <Shield size={20} />
          </div>
          <form onSubmit={props.handleSignUp} className="stack">
            <input value={props.email} onChange={(event) => props.setEmail(event.target.value)} placeholder="测试邮箱" />
            <input value={props.password} onChange={(event) => props.setPassword(event.target.value)} placeholder="测试密码" />
            <div className="button-row">
              <button type="submit" disabled={props.disabled || !canTestAuth}>创建测试用户</button>
              <button type="button" disabled={props.disabled || !canTestAuth} onClick={props.handleSignIn}>登录测试</button>
              <button type="button" className="secondary" disabled={props.disabled} onClick={() => props.setActivePanel("auth")}>
                完整认证面板
              </button>
            </div>
          </form>
          {!hasProject ? (
            <EmptyState
              text="还没有项目。先创建项目，再回来测试注册登录。"
              actionLabel="去创建项目"
              onAction={() => props.setActivePanel("quickstart")}
              disabled={props.disabled}
            />
          ) : null}
          {hasProject && !props.hasRuntimeKey ? (
            <EmptyState
              text="项目已准备好。先验证服务端凭证，再创建测试用户。"
              actionLabel="验证凭证"
              onAction={() => props.setActivePanel("keys")}
              disabled={props.disabled}
            />
          ) : null}
          {props.session ? (
            <div className="auth-goal-result">
              <CheckCircle2 size={18} />
              <div>
                <strong>登录已跑通</strong>
                <span>会话已生成，可以把登录能力接到会员中心、客户门户或小程序。</span>
              </div>
            </div>
          ) : null}
        </section>

        <section className="panel">
          <div className="panel-heading">
            <div>
              <p>Phone login</p>
              <h2>短信验证码检查</h2>
            </div>
          </div>
          <div className="stack">
            <input value={props.phoneNumber} onChange={(event) => props.setPhoneNumber(event.target.value)} placeholder="手机号" />
            <input value={props.phoneCode} onChange={(event) => props.setPhoneCode(event.target.value)} placeholder="验证码" />
            <div className="button-row">
              <button type="button" disabled={props.disabled || !canTestAuth} onClick={props.handleRequestPhoneCode}>发送验证码</button>
              <button type="button" disabled={props.disabled || !canTestAuth || !props.phoneCode} onClick={props.handleConfirmPhoneCode}>确认验证码</button>
            </div>
            <p className="muted">
              首批用户如果只用邮箱登录，可以先不测短信。面向小程序或国内手机号场景时，建议在邀请前跑通一次。
            </p>
            {hasPhoneVerifiedUser ? (
              <div className="auth-goal-result">
                <CheckCircle2 size={18} />
                <div>
                  <strong>短信登录已验证</strong>
                  <span>手机号验证码路径可用于首批用户。</span>
                </div>
              </div>
            ) : null}
          </div>
        </section>
      </div>

      <section className="panel auth-handoff">
        <div>
          <p>Ready to hand off</p>
          <h2>{hasSignedIn ? "可以交给开发或客户测试" : "完成登录测试后再交付"}</h2>
          <span>
            交付时只需要告诉开发：项目 ID、后端保存的服务端凭证、采用邮箱还是短信登录、注册是否开放。
          </span>
        </div>
        <div className="auth-handoff-list">
          <span>{hasProject ? "项目已选" : "待创建项目"}</span>
          <span>{props.hasRuntimeKey ? "凭证已验证" : "待验证凭证"}</span>
          <span>{hasUser ? "测试用户已创建" : "待创建用户"}</span>
          <span>{hasSignedIn ? "登录已成功" : "待登录测试"}</span>
        </div>
      </section>
    </section>
  );
}

function DataGoalPanel(props: {
  selectedProject: LingBaseProject | undefined;
  hasRuntimeKey: boolean;
  tables: AppTable[];
  previewTableName: string;
  previewRows: unknown[];
  guidedTableName: string;
  selectedTemplateTitle: string;
  setSelectedTemplateTitle: (value: string) => void;
  setAppIdea: (value: string) => void;
  handleCreateTemplateTables: (nextPanel?: Panel) => void;
  handlePreviewTable: (tableName: string) => void;
  setActivePanel: (panel: Panel) => void;
  copyText: (value: string) => void;
  disabled: boolean;
}) {
  const hasProject = Boolean(props.selectedProject);
  const selectedTemplate = chinaAppTemplates.find((template) => template.title === props.selectedTemplateTitle);
  const tableNames = new Set(props.tables.map((table) => table.tableName));
  const createdTemplateTables = selectedTemplate
    ? selectedTemplate.tables.filter((table) => tableNames.has(table.tableName))
    : [];
  const templateReady = Boolean(selectedTemplate && createdTemplateTables.length === selectedTemplate.tables.length);
  const seedRowCount = selectedTemplate
    ? Object.values(chinaAppTemplateSeedRows[selectedTemplate.title] ?? {}).reduce((total, rows) => total + rows.length, 0)
    : 0;
  const columnCount = selectedTemplate
    ? selectedTemplate.tables.reduce((total, table) => total + table.columns.length, 0)
    : 0;
  const hasPreview = Boolean(
    selectedTemplate &&
    props.previewTableName === selectedTemplate.sdkHandoff.tableName &&
    props.previewRows.length > 0
  );
  const createDisabled = props.disabled || !hasProject || !props.hasRuntimeKey || !selectedTemplate;
  const previewDisabled = props.disabled || !selectedTemplate || !templateReady;
  const projectId = props.selectedProject?.id ?? "PROJECT_ID";
  const handoffSnippet = selectedTemplate
    ? `const rows = await lingbase
  .from("${projectId}", "${selectedTemplate.sdkHandoff.tableName}")
  .select({ limit: 20 });`
    : "";
  const previewText = hasPreview
    ? JSON.stringify(props.previewRows.slice(0, 5), null, 2)
    : "生成模板表后，点击预览首表，这里会显示前 5 条示例数据。";
  const steps = [
    {
      label: "1",
      title: "准备项目",
      done: hasProject,
      detail: hasProject ? `当前项目：${props.selectedProject?.name}` : "先创建一个项目，业务数据会保存在这个项目下。",
      action: "创建项目",
      onAction: () => props.setActivePanel("quickstart"),
      disabled: props.disabled
    },
    {
      label: "2",
      title: "验证服务端凭证",
      done: props.hasRuntimeKey,
      detail: props.hasRuntimeKey ? "服务端凭证已验证，可以安全写入业务表。" : "创建或粘贴项目密钥，并验证它能访问当前项目。",
      action: "验证凭证",
      onAction: () => props.setActivePanel("keys"),
      disabled: props.disabled || !hasProject
    },
    {
      label: "3",
      title: "选择业务模板",
      done: Boolean(selectedTemplate),
      detail: selectedTemplate ? `已选择 ${selectedTemplate.title}，首表是 ${selectedTemplate.sdkHandoff.tableName}。` : "先选一个最接近客户业务的中文模板。",
      action: "选择模板",
      onAction: () => undefined,
      disabled: true
    },
    {
      label: "4",
      title: "生成表和示例数据",
      done: templateReady,
      detail: templateReady
        ? `已生成 ${createdTemplateTables.length} 张表，可继续预览首表。`
        : selectedTemplate
          ? `将创建 ${selectedTemplate.tables.length} 张表、${columnCount} 个字段和 ${seedRowCount} 条示例数据。`
          : "选择模板后，可以一键生成业务表和示例数据。",
      action: "生成表和示例数据",
      onAction: () => props.handleCreateTemplateTables("dataGoal"),
      disabled: createDisabled
    },
    {
      label: "5",
      title: "预览首表并交接",
      done: hasPreview,
      detail: hasPreview
        ? `已预览 ${props.previewTableName} 的示例数据。`
        : selectedTemplate
          ? `预览 ${selectedTemplate.sdkHandoff.tableName}，确认前端能拿到真实记录。`
          : "模板生成后，预览首表再交给前端调用。",
      action: "预览首表",
      onAction: () => {
        if (selectedTemplate) {
          props.handlePreviewTable(selectedTemplate.sdkHandoff.tableName);
        }
      },
      disabled: previewDisabled
    }
  ];
  const completedCount = steps.filter((step) => step.done).length;
  const progressPercent = Math.round((completedCount / steps.length) * 100);
  const nextStep = steps.find((step) => !step.done);

  return (
    <section className="data-goal">
      <div className="data-goal-hero panel">
        <div>
          <p>数据模板</p>
          <h2>保存业务数据</h2>
          <span>
            先选一个业务场景，Basevora 会准备数据结构和示例记录。普通用户不用理解数据库术语，也能把会员、订单、工单等数据跑起来。
          </span>
        </div>
        <div className="data-goal-progress">
          <div className="activation-progress" aria-label={`数据任务进度 ${progressPercent}%`}>
            <span style={{ width: `${progressPercent}%` }} />
          </div>
          <strong>{completedCount}/{steps.length} 完成</strong>
          <button
            type="button"
            disabled={nextStep?.disabled ?? props.disabled}
            onClick={nextStep?.onAction ?? (() => props.setActivePanel("database"))}
          >
            {nextStep?.action ?? "打开完整数据表"}
            <ArrowRight size={15} />
          </button>
        </div>
      </div>

      <div className="task-step-list data-step-list">
        {steps.map((step) => (
          <article key={step.title} className={step.done ? "task-step done" : "task-step"}>
            <div className="task-step-index">{step.done ? "✓" : step.label}</div>
            <div>
              <strong>{step.title}</strong>
              <span>{step.detail}</span>
            </div>
            {!step.done && step.action !== "选择模板" ? (
              <button type="button" disabled={step.disabled} onClick={step.onAction}>
                {step.action}
              </button>
            ) : null}
          </article>
        ))}
      </div>

      <div className="data-goal-grid">
        <section className="panel">
          <div className="panel-heading">
            <div>
              <p>Business template</p>
              <h2>选择最接近的业务场景</h2>
            </div>
            <Braces size={20} />
          </div>
          <div className="data-template-select">
            {chinaAppTemplates.map((template) => (
              <button
                key={template.title}
                type="button"
                className={props.selectedTemplateTitle === template.title ? "data-template-card active" : "data-template-card"}
                disabled={props.disabled}
                onClick={() => {
                  props.setSelectedTemplateTitle(template.title);
                  props.setAppIdea(template.prompt);
                }}
              >
                <strong>{template.title}</strong>
                <span>{template.scene}</span>
                <em>{template.tables.length} 张表</em>
              </button>
            ))}
          </div>
          {selectedTemplate ? (
            <div className="data-template-plan">
              <strong>{selectedTemplate.title} 会生成这些表</strong>
              <span>{selectedTemplate.tables.map((table) => table.tableName).join(" / ")}</span>
              <ol>
                {selectedTemplate.demoFlow.map((step) => (
                  <li key={step}>{step}</li>
                ))}
              </ol>
            </div>
          ) : (
            <EmptyState text="先选择一个业务模板。模板会自动带出表结构、演示数据和前端交接建议。" />
          )}
        </section>

        <section className="panel data-preview-card">
          <div className="panel-heading">
            <div>
              <p>数据预览</p>
              <h2>{selectedTemplate?.sdkHandoff.tableName ?? "首表预览"}</h2>
            </div>
            <Database size={20} />
          </div>
          <div className="data-action-row">
            <button
              type="button"
              className="data-create-template"
              disabled={createDisabled}
              onClick={() => props.handleCreateTemplateTables("dataGoal")}
            >
              生成表和示例数据
            </button>
            <button
              type="button"
              className="data-preview-table"
              disabled={previewDisabled}
              onClick={() => selectedTemplate ? props.handlePreviewTable(selectedTemplate.sdkHandoff.tableName) : undefined}
            >
              预览首表
            </button>
            <button type="button" disabled={props.disabled} onClick={() => props.setActivePanel("database")}>
              打开完整数据表
            </button>
          </div>
          {selectedTemplate ? (
            <div className={templateReady ? "data-goal-result ready" : "data-goal-result"}>
              <CheckCircle2 size={18} />
              <div>
                <strong>{templateReady ? "业务表已生成" : "等待生成业务表"}</strong>
                <span>
                  {templateReady
                    ? `${createdTemplateTables.length} 张模板表已在当前项目中，可以继续接入前端。`
                    : `将写入 ${selectedTemplate.tables.length} 张表和 ${seedRowCount} 条示例数据。`}
                </span>
              </div>
            </div>
          ) : null}
          <pre className="data-preview-output">{previewText}</pre>
        </section>
      </div>

      <section className="panel data-handoff">
        <div>
          <p>交付准备</p>
          <h2>{hasPreview ? "可以交给前端接入" : "预览首表后再交接"}</h2>
          <span>
            交接时只需要确认项目 ID、服务端凭证保存位置、首表表名和查询目标。前端从这个查询开始，就能把业务列表跑起来。
          </span>
        </div>
        <div className="data-handoff-list">
          <span>{hasProject ? `项目：${props.selectedProject?.name}` : "待创建项目"}</span>
          <span>{props.hasRuntimeKey ? "凭证已验证" : "待验证凭证"}</span>
          <span>{selectedTemplate ? `首表：${selectedTemplate.sdkHandoff.tableName}` : "待选择模板"}</span>
          <span>{hasPreview ? `${props.previewRows.length} 条预览数据` : "待预览数据"}</span>
        </div>
        <div className="data-sdk">
          <div className="template-sdk-heading">
            <strong>SDK 查询示例</strong>
            <button type="button" disabled={props.disabled || !handoffSnippet} onClick={() => props.copyText(handoffSnippet)}>
              <Copy size={14} />
              复制
            </button>
          </div>
          {selectedTemplate ? <p>{selectedTemplate.sdkHandoff.queryGoal}</p> : null}
          <pre>{handoffSnippet || "选择模板并生成表后，这里会出现可复制的查询代码。"}</pre>
        </div>
      </section>
    </section>
  );
}

function AuthPanel(props: {
  email: string;
  password: string;
  resetToken: string;
  verificationToken: string;
  newPassword: string;
  phoneNumber: string;
  phoneCode: string;
  setEmail: (value: string) => void;
  setPassword: (value: string) => void;
  setResetToken: (value: string) => void;
  setVerificationToken: (value: string) => void;
  setNewPassword: (value: string) => void;
  setPhoneNumber: (value: string) => void;
  setPhoneCode: (value: string) => void;
  authConfig: ProjectAuthConfig | null;
  auditLogs: AuthAuditLog[];
  emailPasswordEnabled: boolean;
  signUpEnabled: boolean;
  sessionTtlSeconds: number;
  maxActiveSessionsPerUser: number;
  setEmailPasswordEnabled: (value: boolean) => void;
  setSignUpEnabled: (value: boolean) => void;
  setSessionTtlSeconds: (value: number) => void;
  setMaxActiveSessionsPerUser: (value: number) => void;
  users: AuthUser[];
  session: AuthSession | null;
  handleSignUp: (event: FormEvent<HTMLFormElement>) => void;
  handleSignIn: () => void;
  handleRequestPhoneCode: () => void;
  handleConfirmPhoneCode: () => void;
  handleRefreshSession: () => void;
  handleRequestPasswordReset: () => void;
  handleConfirmPasswordReset: () => void;
  handleRequestEmailVerification: () => void;
  handleConfirmEmailVerification: () => void;
  handleSaveAuthConfig: (event: FormEvent<HTMLFormElement>) => void;
  handleUpdateAuthUser: (user: AuthUser) => void;
  refreshAuthAuditLogs: () => void;
  refreshAuthConfigData: () => void;
  hasProject: boolean;
  hasRuntimeKey: boolean;
  setActivePanel: (panel: Panel) => void;
  disabled: boolean;
}) {
  const authDisabled = props.disabled || !props.hasProject;
  const configDisabled = props.disabled || !props.hasProject || !props.hasRuntimeKey;

  return (
    <section className="grid">
      <div className="panel">
        <div className="panel-heading">
          <div>
            <p>Auth playground</p>
            <h2>Test User</h2>
          </div>
          <Shield size={20} />
        </div>
        <form onSubmit={props.handleSignUp} className="stack">
          <input value={props.email} onChange={(event) => props.setEmail(event.target.value)} />
          <input value={props.password} onChange={(event) => props.setPassword(event.target.value)} />
          <div className="button-row">
            <button type="submit" disabled={authDisabled}>Sign up</button>
            <button type="button" disabled={authDisabled} onClick={props.handleSignIn}>Sign in</button>
            <button type="button" disabled={authDisabled || !props.session} onClick={props.handleRefreshSession}>Refresh</button>
          </div>
        </form>
        {!props.hasProject ? (
          <EmptyState
            text="先创建或选择项目，再测试用户认证。认证用于邮箱登录、短信验证码、密码重置和用户状态管理。"
            actionLabel="去创建项目"
            onAction={() => props.setActivePanel("quickstart")}
            disabled={props.disabled}
          />
        ) : null}
        {props.session ? <code className="inline-code">{props.session.accessToken.slice(0, 48)}...</code> : null}
      </div>
      <div className="panel">
        <div className="panel-heading">
          <div>
            <p>Phone OTP</p>
            <h2>SMS Sign In</h2>
          </div>
        </div>
        <div className="stack">
          <input value={props.phoneNumber} onChange={(event) => props.setPhoneNumber(event.target.value)} placeholder="Phone number" />
          <input value={props.phoneCode} onChange={(event) => props.setPhoneCode(event.target.value)} placeholder="SMS code" />
          <div className="button-row">
            <button type="button" disabled={authDisabled} onClick={props.handleRequestPhoneCode}>Send code</button>
            <button type="button" disabled={authDisabled || !props.phoneCode} onClick={props.handleConfirmPhoneCode}>Confirm code</button>
          </div>
          <p className="muted">Production sends via Tencent Cloud SMS; local mode can return the code directly.</p>
        </div>
      </div>
      <div className="panel">
        <div className="panel-heading">
          <div>
            <p>Provider config</p>
            <h2>Email Password</h2>
          </div>
        </div>
        <form onSubmit={props.handleSaveAuthConfig} className="stack">
          <label className="toggle-row">
            <input
              type="checkbox"
              checked={props.emailPasswordEnabled}
              onChange={(event) => props.setEmailPasswordEnabled(event.target.checked)}
            />
            <span>Email/password enabled</span>
          </label>
          <label className="toggle-row">
            <input
              type="checkbox"
              checked={props.signUpEnabled}
              onChange={(event) => props.setSignUpEnabled(event.target.checked)}
            />
            <span>Sign up enabled</span>
          </label>
          <input
            type="number"
            min={300}
            max={60 * 60 * 24 * 30}
            value={props.sessionTtlSeconds}
            onChange={(event) => props.setSessionTtlSeconds(Number(event.target.value))}
          />
          <input
            type="number"
            min={1}
            max={20}
            value={props.maxActiveSessionsPerUser}
            onChange={(event) => props.setMaxActiveSessionsPerUser(Number(event.target.value))}
          />
          <div className="button-row">
            <button type="button" disabled={configDisabled} onClick={props.refreshAuthConfigData}>Load config</button>
            <button type="submit" disabled={configDisabled}>Save config</button>
          </div>
          <p className="muted">
            {props.authConfig ? `Updated ${new Date(props.authConfig.updatedAt).toLocaleString()}` : "Load config after verifying a project API key."}
          </p>
        </form>
      </div>
      <div className="panel">
        <div className="panel-heading">
          <div>
            <p>Recovery</p>
            <h2>Password Reset</h2>
          </div>
        </div>
        <div className="stack">
          <input value={props.resetToken} onChange={(event) => props.setResetToken(event.target.value)} placeholder="Reset token" />
          <input value={props.newPassword} onChange={(event) => props.setNewPassword(event.target.value)} placeholder="New password" />
          <div className="button-row">
            <button type="button" disabled={authDisabled} onClick={props.handleRequestPasswordReset}>Request reset</button>
            <button type="button" disabled={authDisabled || !props.resetToken} onClick={props.handleConfirmPasswordReset}>Confirm reset</button>
          </div>
          <p className="muted">V0 returns reset tokens directly for local testing only.</p>
        </div>
      </div>
      <div className="panel">
        <div className="panel-heading">
          <div>
            <p>Verification</p>
            <h2>Email Verify</h2>
          </div>
        </div>
        <div className="stack">
          <input value={props.verificationToken} onChange={(event) => props.setVerificationToken(event.target.value)} placeholder="Verification token" />
          <div className="button-row">
            <button type="button" disabled={authDisabled} onClick={props.handleRequestEmailVerification}>Request verify</button>
            <button type="button" disabled={authDisabled || !props.verificationToken} onClick={props.handleConfirmEmailVerification}>Confirm verify</button>
          </div>
          <p className="muted">V0 returns verification tokens directly for local testing only.</p>
        </div>
      </div>
      <div className="panel">
        <div className="panel-heading">
          <div>
            <p>Users</p>
            <h2>{props.users.length} user(s)</h2>
          </div>
        </div>
        <div className="stack">
          {props.users.length === 0 ? (
            <EmptyState
              text="还没有测试用户。"
              hint="先用左侧表单注册一个邮箱用户，或请求短信验证码完成手机号登录。"
              actionLabel="注册第一个用户"
              onAction={() => document.querySelector<HTMLInputElement>('input[placeholder="Email"]')?.focus()}
              disabled={props.disabled}
            />
          ) : null}
          {props.users.map((user) => (
            <article key={user.id} className="project-item">
              <div>
                <strong>{user.phoneNumber ?? user.email}</strong>
                <span>{user.phoneVerifiedAt ? "phone verified" : user.emailVerifiedAt ? "email verified" : "unverified"} · {user.id}</span>
              </div>
              <div className="item-actions">
                <em>{user.status}</em>
                <button
                  type="button"
                  disabled={configDisabled}
                  onClick={() => props.handleUpdateAuthUser(user)}
                >
                  {user.status === "active" ? "Disable" : "Enable"}
                </button>
              </div>
            </article>
          ))}
        </div>
      </div>
      <div className="panel">
        <div className="panel-heading">
          <div>
            <p>Audit</p>
            <h2>{props.auditLogs.length} event(s)</h2>
          </div>
        </div>
        <div className="stack">
          <button type="button" disabled={configDisabled} onClick={props.refreshAuthAuditLogs}>Refresh audit logs</button>
          {props.auditLogs.length === 0 ? (
            <EmptyState
              text="还没有认证审计记录。"
              hint="用户注册、登录、刷新会话、修改状态后会出现在这里，用于安全审计和问题排查。"
            />
          ) : null}
          {props.auditLogs.map((log) => (
            <article key={log.id} className="project-item">
              <div>
                <strong>{log.action}</strong>
                <span>{new Date(log.createdAt).toLocaleString()}</span>
              </div>
              <em>{log.actorType}</em>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}

function DatabasePanel(props: {
  tables: AppTable[];
  todoTitle: string;
  setTodoTitle: (value: string) => void;
  guidedTableName: string;
  previewTableName: string;
  previewRows: unknown[];
  handleCreateTodosTable: () => void;
  handleInsertTodo: (event: FormEvent<HTMLFormElement>) => void;
  handlePreviewTable: (tableName: string) => void;
  refreshDatabaseData: () => void;
  hasProject: boolean;
  hasRuntimeKey: boolean;
  setActivePanel: (panel: Panel) => void;
  disabled: boolean;
}) {
  const databaseDisabled = props.disabled || !props.hasProject || !props.hasRuntimeKey;

  return (
    <section className="grid">
      <div className="panel">
        <div className="panel-heading">
          <div>
            <p>Database</p>
            <h2>app_todos</h2>
          </div>
          <Database size={20} />
        </div>
        <div className="stack">
          <button type="button" disabled={databaseDisabled} onClick={props.handleCreateTodosTable}>Create app_todos</button>
          <form onSubmit={props.handleInsertTodo} className="form-row">
            <input
              value={props.todoTitle}
              onChange={(event) => props.setTodoTitle(event.target.value)}
              placeholder="Todo title"
            />
            <button type="submit" disabled={databaseDisabled}>Insert</button>
          </form>
          <button type="button" disabled={databaseDisabled} onClick={props.refreshDatabaseData}>Refresh rows</button>
          {!props.hasProject ? (
            <EmptyState
              text="先创建或选择项目，再使用数据表。数据表用于保存会员、订单、工单、知识库等业务数据。"
              actionLabel="去创建项目"
              onAction={() => props.setActivePanel("quickstart")}
              disabled={props.disabled}
            />
          ) : null}
          {props.hasProject && !props.hasRuntimeKey ? (
            <EmptyState
              text="先验证项目 API 密钥，再读取或写入数据表。密钥只应该放在服务端。"
              actionLabel="验证密钥"
              onAction={() => props.setActivePanel("keys")}
              disabled={props.disabled}
            />
          ) : null}
        </div>
      </div>
      <div className="panel">
        <div className="panel-heading">
          <div>
            <p>Tables & rows</p>
            <h2>{props.tables.length} table(s)</h2>
          </div>
        </div>
        <div className="stack">
          {props.guidedTableName ? (
            <div className="guided-table">
              <strong>模板演示首表</strong>
              <span>先查看 {props.guidedTableName}，确认模板表和示例数据已经生成。</span>
            </div>
          ) : null}
          {props.tables.length === 0 ? (
            <EmptyState
              text="还没有业务表。建议先去数据模板，用门店会员、私域电商、企业工单或知识库模板生成第一套表。"
              actionLabel="用模板建表"
              onAction={() => props.setActivePanel("ai")}
              disabled={props.disabled}
            />
          ) : null}
          {props.tables.map((table) => (
            <article
              key={table.tableName}
              className={table.tableName === props.guidedTableName ? "project-item highlighted" : "project-item"}
            >
              <div>
                <strong>{table.tableName}</strong>
                <span>{table.columns.length} column(s)</span>
              </div>
              <div className="item-actions">
                <em>{table.tableName === props.guidedTableName ? "首表" : table.tableName === props.previewTableName ? "预览中" : "app"}</em>
                <button type="button" disabled={databaseDisabled} onClick={() => props.handlePreviewTable(table.tableName)}>
                  预览
                </button>
              </div>
            </article>
          ))}
          <div className="row-preview-heading">
            <strong>{props.previewTableName || "No table selected"}</strong>
            <span>{props.previewRows.length} row(s) loaded</span>
          </div>
          <pre className="prompt-output">{JSON.stringify(props.previewRows, null, 2)}</pre>
        </div>
      </div>
    </section>
  );
}

function StoragePanel(props: {
  bucketName: string;
  objectPath: string;
  setBucketName: (value: string) => void;
  setObjectPath: (value: string) => void;
  buckets: StorageBucket[];
  objects: StorageObject[];
  uploadUrl: string;
  uploadHeaders: Record<string, string>;
  downloadUrl: string;
  copyText: (value: string) => Promise<void>;
  handleCreateBucket: (event?: FormEvent<HTMLFormElement>) => void;
  handleCreateUploadUrl: () => void;
  handleConfirmUpload: () => void;
  handleDownloadUrl: () => void;
  hasProject: boolean;
  hasRuntimeKey: boolean;
  setActivePanel: (panel: Panel) => void;
  disabled: boolean;
}) {
  const storageDisabled = props.disabled || !props.hasProject || !props.hasRuntimeKey;
  const uploadCurl = buildUploadCurl(props.uploadUrl, props.uploadHeaders);

  return (
    <section className="grid">
      <div className="panel">
        <div className="panel-heading">
          <div>
            <p>Storage</p>
            <h2>Bucket & URL</h2>
          </div>
          <UploadCloud size={20} />
        </div>
        <form onSubmit={props.handleCreateBucket} className="stack">
          <input value={props.bucketName} onChange={(event) => props.setBucketName(event.target.value)} />
          <input value={props.objectPath} onChange={(event) => props.setObjectPath(event.target.value)} />
          <div className="button-row">
            <button type="submit" disabled={storageDisabled}>Create bucket</button>
            <button type="button" disabled={storageDisabled} onClick={props.handleCreateUploadUrl}>Upload URL</button>
            <button type="button" disabled={storageDisabled} onClick={props.handleConfirmUpload}>Confirm</button>
            <button type="button" disabled={storageDisabled} onClick={props.handleDownloadUrl}>Download URL</button>
          </div>
        </form>
        {!props.hasProject ? (
          <EmptyState
            text="先创建或选择项目，再使用文件存储。文件存储用于客户上传图片、合同、资料和附件。"
            actionLabel="去创建项目"
            onAction={() => props.setActivePanel("quickstart")}
            disabled={props.disabled}
          />
        ) : null}
        {props.hasProject && !props.hasRuntimeKey ? (
          <EmptyState
            text="先验证项目 API 密钥，再创建上传链接和下载链接。"
            actionLabel="验证密钥"
            onAction={() => props.setActivePanel("keys")}
            disabled={props.disabled}
          />
        ) : null}
        {props.uploadUrl ? (
          <div className="stack">
            <pre className="prompt-output">{uploadCurl}</pre>
            <button type="button" disabled={props.disabled} onClick={() => void props.copyText(props.uploadUrl)}>Copy upload URL</button>
          </div>
        ) : null}
        {props.downloadUrl ? (
          <div className="stack">
            <pre className="prompt-output">{props.downloadUrl}</pre>
            <button type="button" disabled={props.disabled} onClick={() => void props.copyText(props.downloadUrl)}>Copy download URL</button>
          </div>
        ) : null}
      </div>
      <div className="panel">
        <div className="panel-heading">
          <div>
            <p>Objects</p>
            <h2>{props.objects.length} object(s)</h2>
          </div>
        </div>
        <div className="stack">
          {props.buckets.length === 0 ? (
            <EmptyState
              text="还没有文件桶。"
              hint="先创建一个 private bucket，再生成上传链接测试文件上传。文件存储用于客户上传图片、合同、资料和附件。"
              actionLabel="创建第一个文件桶"
              onAction={() => document.querySelector<HTMLInputElement>('input[value]')?.focus()}
              disabled={props.disabled}
            />
          ) : null}
          {props.buckets.map((bucket) => (
            <article key={bucket.id} className="project-item">
              <div>
                <strong>{bucket.name}</strong>
                <span>{bucket.id}</span>
              </div>
              <em>{bucket.visibility}</em>
            </article>
          ))}
          {props.objects.map((object) => (
            <article key={object.id} className="project-item">
              <div>
                <strong>{object.path}</strong>
                <span>{object.size} bytes</span>
              </div>
              <em>{object.contentType || "file"}</em>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}

function StorageGoalPanel(props: {
  selectedProject: LingBaseProject | undefined;
  bucketName: string;
  objectPath: string;
  setBucketName: (value: string) => void;
  setObjectPath: (value: string) => void;
  buckets: StorageBucket[];
  objects: StorageObject[];
  uploadUrl: string;
  uploadHeaders: Record<string, string>;
  downloadUrl: string;
  copyText: (value: string) => Promise<void>;
  handleCreateBucket: (event?: FormEvent<HTMLFormElement>) => void;
  handleCreateUploadUrl: () => void;
  handleConfirmUpload: () => void;
  handleDownloadUrl: () => void;
  hasRuntimeKey: boolean;
  setActivePanel: (panel: Panel) => void;
  disabled: boolean;
}) {
  const hasProject = Boolean(props.selectedProject);
  const hasBucket = props.buckets.some((bucket) => bucket.name === props.bucketName);
  const uploadUrlMatchesPath = storagePathInUrl(props.uploadUrl, props.objectPath);
  const downloadUrlMatchesPath = storagePathInUrl(props.downloadUrl, props.objectPath);
  const confirmedObject = props.objects.find((object) => object.path === props.objectPath);
  const hasUploadUrl = Boolean(props.uploadUrl && uploadUrlMatchesPath);
  const hasDownloadUrl = Boolean(props.downloadUrl && downloadUrlMatchesPath);
  const hasConfirmedObject = Boolean(confirmedObject);
  const uploadCurl = buildUploadCurl(props.uploadUrl, props.uploadHeaders);
  const handoffSnippet = `const upload = await lingbase.createUploadUrl("${props.selectedProject?.id ?? "PROJECT_ID"}", {
  bucketName: "${props.bucketName}",
  path: "${props.objectPath}",
  contentType: "image/png"
});

await fetch(upload.url, {
  method: "PUT",
  headers: upload.headers,
  body: file
});

await lingbase.confirmUpload("${props.selectedProject?.id ?? "PROJECT_ID"}", {
  bucketName: "${props.bucketName}",
  path: "${props.objectPath}",
  contentType: "image/png"
});

const download = await lingbase.createDownloadUrl("${props.selectedProject?.id ?? "PROJECT_ID"}", {
  bucketName: "${props.bucketName}",
  path: "${props.objectPath}"
});`;
  const finalStepDone = hasConfirmedObject && hasDownloadUrl;
  const canUseStorage = hasProject && props.hasRuntimeKey;
  const steps = [
    {
      label: "1",
      title: "准备项目",
      done: hasProject,
      detail: hasProject ? `当前项目：${props.selectedProject?.name}` : "先创建项目，文件空间会挂在这个项目下。",
      action: "创建项目",
      onAction: () => props.setActivePanel("quickstart"),
      disabled: props.disabled
    },
    {
      label: "2",
      title: "验证服务端凭证",
      done: props.hasRuntimeKey,
      detail: props.hasRuntimeKey ? "服务端凭证已验证，可以创建上传和下载链接。" : "先验证项目 API 密钥，确保文件操作只在服务端发起。",
      action: "验证凭证",
      onAction: () => props.setActivePanel("keys"),
      disabled: props.disabled || !hasProject
    },
    {
      label: "3",
      title: "创建文件空间",
      done: hasBucket,
      detail: hasBucket ? `${props.bucketName} 已创建。` : "先创建 private bucket，用来保存头像、合同或附件。",
      action: "创建文件空间",
      onAction: () => void props.handleCreateBucket(),
      disabled: props.disabled || !canUseStorage || !props.bucketName
    },
    {
      label: "4",
      title: "生成上传链接",
      done: hasUploadUrl,
      detail: hasUploadUrl ? "上传链接已生成，可交给前端或上传脚本使用。" : "生成一次性上传链接，前端用它把文件传到对象存储。",
      action: "生成上传链接",
      onAction: props.handleCreateUploadUrl,
      disabled: props.disabled || !canUseStorage || !hasBucket || !props.objectPath
    },
    {
      label: "5",
      title: "确认文件并下载",
      done: finalStepDone,
      detail: finalStepDone
        ? `${props.objectPath} 已确认，下载链接已生成。`
        : hasConfirmedObject
          ? "文件已确认，现在生成下载链接。"
          : "文件上传完成后点确认，再生成下载链接验证可访问。",
      action: hasConfirmedObject ? "生成下载链接" : "确认上传",
      onAction: hasConfirmedObject ? props.handleDownloadUrl : props.handleConfirmUpload,
      disabled: props.disabled || !canUseStorage || !hasUploadUrl
    }
  ];
  const completedCount = steps.filter((step) => step.done).length;
  const progressPercent = Math.round((completedCount / steps.length) * 100);
  const nextStep = steps.find((step) => !step.done);

  return (
    <section className="storage-goal">
      <div className="storage-goal-hero panel">
        <div>
          <p>File setup</p>
          <h2>上传图片和附件</h2>
          <span>
            目标是跑通一个真实文件路径：创建文件空间，生成上传链接，确认对象记录，再拿到下载链接交给前端使用。
          </span>
        </div>
        <div className="storage-goal-progress">
          <div className="activation-progress" aria-label={`文件任务进度 ${progressPercent}%`}>
            <span style={{ width: `${progressPercent}%` }} />
          </div>
          <strong>{completedCount}/{steps.length} 完成</strong>
          <button
            type="button"
            disabled={nextStep?.disabled ?? props.disabled}
            onClick={nextStep?.onAction ?? (() => props.setActivePanel("storage"))}
          >
            {nextStep?.action ?? "打开完整文件面板"}
            <ArrowRight size={15} />
          </button>
        </div>
      </div>

      <div className="task-step-list storage-step-list">
        {steps.map((step) => (
          <article key={step.title} className={step.done ? "task-step done" : "task-step"}>
            <div className="task-step-index">{step.done ? "✓" : step.label}</div>
            <div>
              <strong>{step.title}</strong>
              <span>{step.detail}</span>
            </div>
            {!step.done ? (
              <button type="button" disabled={step.disabled} onClick={step.onAction}>
                {step.action}
              </button>
            ) : null}
          </article>
        ))}
      </div>

      <div className="storage-goal-grid">
        <section className="panel">
          <div className="panel-heading">
            <div>
              <p>Storage path</p>
              <h2>设置文件空间和对象路径</h2>
            </div>
            <UploadCloud size={20} />
          </div>
          <form onSubmit={props.handleCreateBucket} className="storage-goal-form">
            <label>
              <span>文件空间</span>
              <input value={props.bucketName} onChange={(event) => props.setBucketName(event.target.value)} />
            </label>
            <label>
              <span>对象路径</span>
              <input value={props.objectPath} onChange={(event) => props.setObjectPath(event.target.value)} />
            </label>
            <div className="storage-action-row">
              <button type="submit" disabled={props.disabled || !canUseStorage || hasBucket}>
                创建文件空间
              </button>
              <button type="button" disabled={props.disabled || !canUseStorage || !hasBucket} onClick={props.handleCreateUploadUrl}>
                生成上传链接
              </button>
              <button type="button" disabled={props.disabled || !canUseStorage || !hasUploadUrl} onClick={props.handleConfirmUpload}>
                确认上传
              </button>
              <button type="button" disabled={props.disabled || !canUseStorage || !hasConfirmedObject} onClick={props.handleDownloadUrl}>
                生成下载链接
              </button>
            </div>
          </form>
          {!hasProject ? (
            <EmptyState
              text="先创建或选择项目，再测试文件上传。"
              actionLabel="去创建项目"
              onAction={() => props.setActivePanel("quickstart")}
              disabled={props.disabled}
            />
          ) : null}
          {hasProject && !props.hasRuntimeKey ? (
            <EmptyState
              text="先验证项目 API 密钥，再创建上传链接和下载链接。"
              actionLabel="验证密钥"
              onAction={() => props.setActivePanel("keys")}
              disabled={props.disabled}
            />
          ) : null}
          <div className={hasBucket ? "storage-goal-result ready" : "storage-goal-result"}>
            <CheckCircle2 size={18} />
            <div>
              <strong>{hasBucket ? "文件空间已准备" : "等待创建文件空间"}</strong>
              <span>{hasBucket ? `${props.bucketName} 可以保存当前项目的上传对象。` : "建议先用默认 avatars 路径跑通头像或附件上传。"}</span>
            </div>
          </div>
        </section>

        <section className="panel storage-link-card">
          <div className="panel-heading">
            <div>
              <p>Upload handoff</p>
              <h2>上传和下载链接</h2>
            </div>
            <Copy size={20} />
          </div>
          {hasUploadUrl ? (
            <div className="storage-link-block">
              <div className="template-sdk-heading">
                <strong>上传命令</strong>
                <button type="button" disabled={props.disabled} onClick={() => props.copyText(uploadCurl)}>
                  <Copy size={14} />
                  复制命令
                </button>
              </div>
              <pre className="storage-upload-command">{uploadCurl}</pre>
            </div>
          ) : (
            <EmptyState text="生成上传链接后，这里会出现可复制的上传命令和链接。" />
          )}
          {hasConfirmedObject ? (
            <div className="storage-goal-result ready">
              <CheckCircle2 size={18} />
              <div>
                <strong>对象已确认</strong>
                <span>{confirmedObject?.size ?? 0} bytes，{confirmedObject?.contentType || "file"}</span>
              </div>
            </div>
          ) : null}
          {hasDownloadUrl ? (
            <div className="storage-link-block">
              <div className="template-sdk-heading">
                <strong>下载链接</strong>
                <button type="button" disabled={props.disabled} onClick={() => props.copyText(props.downloadUrl)}>
                  <Copy size={14} />
                  复制链接
                </button>
              </div>
              <pre className="storage-download-output">{props.downloadUrl}</pre>
            </div>
          ) : null}
        </section>
      </div>

      <section className="panel storage-handoff">
        <div>
          <p>Ready to hand off</p>
          <h2>{finalStepDone ? "可以交给前端接入文件上传" : "完成确认和下载后再交接"}</h2>
          <span>
            交接时只需要说明项目 ID、文件空间、对象路径和服务端生成签名链接的接口。真实密钥继续留在服务端。
          </span>
        </div>
        <div className="storage-handoff-list">
          <span>{hasProject ? `项目：${props.selectedProject?.name}` : "待创建项目"}</span>
          <span>{props.hasRuntimeKey ? "凭证已验证" : "待验证凭证"}</span>
          <span>{hasBucket ? `空间：${props.bucketName}` : "待创建空间"}</span>
          <span>{finalStepDone ? "下载已验证" : "待确认下载"}</span>
        </div>
        <div className="storage-sdk">
          <div className="template-sdk-heading">
            <strong>前端接入流程</strong>
            <button type="button" disabled={props.disabled} onClick={() => props.copyText(handoffSnippet)}>
              <Copy size={14} />
              复制
            </button>
          </div>
          <pre>{handoffSnippet}</pre>
        </div>
      </section>
    </section>
  );
}

function AiGoalPanel(props: {
  selectedProject: LingBaseProject | undefined;
  hasRuntimeKey: boolean;
  runtimeStatus: RuntimeStatusResponse | null;
  aiPrompt: string;
  setAiPrompt: (value: string) => void;
  aiResponse: string;
  aiUsageSummary: AiRelayUsageSummary | null;
  handleRunAiRelayTest: () => void;
  setActivePanel: (panel: Panel) => void;
  copyText: (value: string) => Promise<void>;
  disabled: boolean;
}) {
  const hasProject = Boolean(props.selectedProject);
  const aiRelayReady = Boolean(props.runtimeStatus?.aiRelay.configured);
  const hasAiResponse = Boolean(props.aiResponse.trim());
  const usageRecorded = Boolean(props.aiUsageSummary && props.aiUsageSummary.requestCount > 0);
  const projectId = props.selectedProject?.id ?? "PROJECT_ID";
  const serverSnippet = `import { createClient } from "@lingbase/sdk-js";

const lingbase = createClient({
  baseUrl: process.env.LINGBASE_API_URL,
  apiKey: process.env.LINGBASE_API_KEY
});

export async function POST(request) {
  const { message } = await request.json();
  const completion = await lingbase.createChatCompletion("${projectId}", {
    model: "deepseek-chat",
    messages: [
      { role: "system", content: "你是客服助手，回答要准确、简短、可追溯。" },
      { role: "user", content: message }
    ],
    temperature: 0.2
  });

  return Response.json(completion);
}`;
  const clientSnippet = `const response = await fetch("/api/ai-chat", {
  method: "POST",
  headers: { "content-type": "application/json" },
  body: JSON.stringify({ message: "总结这个客户项目" })
});

const completion = await response.json();`;
  const handoffText = [
    "Basevora AI 对话交接",
    `项目 ID: ${projectId}`,
    `AI 中转: ${aiRelayReady ? "已配置" : "未配置"}`,
    `服务端凭证: ${props.hasRuntimeKey ? "已验证" : "待验证"}`,
    `测试结果: ${hasAiResponse ? props.aiResponse : "待测试"}`,
    "",
    "服务端示例:",
    serverSnippet,
    "",
    "前端示例:",
    clientSnippet
  ].join("\n");
  const canRunAi = hasProject && props.hasRuntimeKey && aiRelayReady && props.aiPrompt.trim().length > 0;
  const steps = [
    {
      label: "1",
      title: "准备项目",
      done: hasProject,
      detail: hasProject ? `当前项目：${props.selectedProject?.name}` : "先创建项目，AI 调用会按项目记账和限流。",
      action: "创建项目",
      onAction: () => props.setActivePanel("quickstart"),
      disabled: props.disabled
    },
    {
      label: "2",
      title: "验证服务端凭证",
      done: props.hasRuntimeKey,
      detail: props.hasRuntimeKey ? "服务端凭证已验证，前端不需要接触模型密钥。" : "先创建或验证项目密钥，它只应放在服务端。",
      action: "验证凭证",
      onAction: () => props.setActivePanel("keys"),
      disabled: props.disabled || !hasProject
    },
    {
      label: "3",
      title: "确认 AI 中转可用",
      done: aiRelayReady,
      detail: aiRelayReady
        ? `${props.runtimeStatus?.aiRelay.provider} 已配置，每 ${Math.round((props.runtimeStatus?.aiRelay.rateLimitWindowMs ?? 60000) / 1000)}s 最多 ${props.runtimeStatus?.aiRelay.rateLimitMax ?? 0} 次请求。`
        : props.runtimeStatus?.aiRelay.requiredForHosted
          ? "托管版要求 AI 中转可用，当前仍是阻塞项。"
          : "AI 中转未配置时，可以先复制代码，但不要向客户承诺可用。",
      action: "查看上线检查",
      onAction: () => props.setActivePanel("settings"),
      disabled: props.disabled
    },
    {
      label: "4",
      title: "跑一次对话测试",
      done: hasAiResponse,
      detail: hasAiResponse ? "AI 已返回结果，说明服务端代理链路可用。" : "用当前项目调用一次 AI Relay，验证能返回内容。",
      action: "测试 AI 对话",
      onAction: props.handleRunAiRelayTest,
      disabled: props.disabled || !canRunAi
    },
    {
      label: "5",
      title: "复制交接代码",
      done: usageRecorded,
      detail: usageRecorded ? "用量记录已写入，可以把服务端和前端示例交给开发。" : "交接服务端代理代码，避免把上游模型密钥放进浏览器。",
      action: "复制交接",
      onAction: () => void props.copyText(handoffText),
      disabled: props.disabled || !hasProject
    }
  ];
  const completedCount = steps.filter((step) => step.done).length;
  const progressPercent = Math.round((completedCount / steps.length) * 100);
  const nextStep = steps.find((step) => !step.done);

  return (
    <section className="ai-goal">
      <div className="ai-goal-hero panel">
        <div>
          <p>AI relay setup</p>
          <h2>接入 AI 对话</h2>
          <span>
            目标是跑通一次服务端 AI 中转：前端只调用你的业务接口，模型密钥留在 Basevora 服务端，并且每次请求都会进入项目用量记录。
          </span>
        </div>
        <div className="ai-goal-progress">
          <div className="activation-progress" aria-label={`AI 任务进度 ${progressPercent}%`}>
            <span style={{ width: `${progressPercent}%` }} />
          </div>
          <strong>{completedCount}/{steps.length} 完成</strong>
          <button
            type="button"
            disabled={nextStep?.disabled ?? props.disabled}
            onClick={nextStep?.onAction ?? (() => props.setActivePanel("apiDocs"))}
          >
            {nextStep?.action ?? "打开接入代码"}
            <ArrowRight size={15} />
          </button>
        </div>
      </div>

      <div className="task-step-list ai-step-list">
        {steps.map((step) => (
          <article key={step.title} className={step.done ? "task-step done" : "task-step"}>
            <div className="task-step-index">{step.done ? "✓" : step.label}</div>
            <div>
              <strong>{step.title}</strong>
              <span>{step.detail}</span>
            </div>
            {!step.done ? (
              <button type="button" disabled={step.disabled} onClick={step.onAction}>
                {step.action}
              </button>
            ) : null}
          </article>
        ))}
      </div>

      <div className="ai-goal-grid">
        <section className="panel">
          <div className="panel-heading">
            <div>
              <p>Test prompt</p>
              <h2>测试一次 AI 回复</h2>
            </div>
            <Bot size={20} />
          </div>
          <form
            className="ai-goal-form"
            onSubmit={(event) => {
              event.preventDefault();
              props.handleRunAiRelayTest();
            }}
          >
            <label>
              <span>测试问题</span>
              <textarea value={props.aiPrompt} onChange={(event) => props.setAiPrompt(event.target.value)} />
            </label>
            <div className="ai-action-row">
              <button type="submit" disabled={props.disabled || !canRunAi}>
                测试 AI 对话
              </button>
              <button type="button" disabled={props.disabled} onClick={() => props.setActivePanel("apiDocs")}>
                查看接入代码
              </button>
            </div>
          </form>
          {!hasProject ? (
            <EmptyState
              text="先创建或选择项目，再测试 AI 中转。"
              actionLabel="去创建项目"
              onAction={() => props.setActivePanel("quickstart")}
              disabled={props.disabled}
            />
          ) : null}
          {hasProject && !props.hasRuntimeKey ? (
            <EmptyState
              text="先验证项目密钥，再测试 AI 对话。"
              actionLabel="验证密钥"
              onAction={() => props.setActivePanel("keys")}
              disabled={props.disabled}
            />
          ) : null}
          {props.hasRuntimeKey && !aiRelayReady ? (
            <EmptyState
              text="AI 中转尚未配置。可以先复制服务端代码，但上线前需要补齐 AI_RELAY_BASE_URL 和 AI_RELAY_API_KEY。"
              actionLabel="看上线检查"
              onAction={() => props.setActivePanel("settings")}
              disabled={props.disabled}
            />
          ) : null}
        </section>

        <section className="panel ai-response-card">
          <div className="panel-heading">
            <div>
              <p>Relay result</p>
              <h2>{hasAiResponse ? "AI 已返回" : "等待测试结果"}</h2>
            </div>
            <Activity size={20} />
          </div>
          {hasAiResponse ? (
            <div className="ai-response-result ready">
              <CheckCircle2 size={18} />
              <div>
                <strong>服务端代理已跑通</strong>
                <span>响应已返回，项目用量记录会用于限流、月额度和排障。</span>
              </div>
            </div>
          ) : (
            <EmptyState text="点击测试后，这里会显示 AI Relay 返回内容。" />
          )}
          <pre className="ai-response-output">{props.aiResponse || "还没有测试结果。"}</pre>
          <div className="ai-usage-grid">
            <article>
              <span>请求数</span>
              <strong>{props.aiUsageSummary?.requestCount ?? 0}</strong>
            </article>
            <article>
              <span>成功数</span>
              <strong>{props.aiUsageSummary?.successCount ?? 0}</strong>
            </article>
            <article>
              <span>Token 估算</span>
              <strong>{props.aiUsageSummary?.totalTokensEstimate ?? 0}</strong>
            </article>
          </div>
        </section>
      </div>

      <section className="panel ai-handoff">
        <div>
          <p>Ready to hand off</p>
          <h2>{usageRecorded ? "可以交给前端接入 AI 对话" : "先完成一次 AI Relay 测试"}</h2>
          <span>
            交接时把上游模型密钥留在 Basevora 服务端，前端只调用你的业务接口。客户账号需要说明月度 token 额度和限流策略。
          </span>
        </div>
        <div className="ai-handoff-list">
          <span>{hasProject ? `项目：${props.selectedProject?.name}` : "待创建项目"}</span>
          <span>{props.hasRuntimeKey ? "凭证已验证" : "待验证凭证"}</span>
          <span>{aiRelayReady ? `AI 中转：${props.runtimeStatus?.aiRelay.provider}` : "AI 中转待配置"}</span>
          <span>{props.runtimeStatus ? `月额度：${props.runtimeStatus.aiRelay.freeMonthlyTokenLimit.toLocaleString()} tokens` : "额度待加载"}</span>
        </div>
        <div className="ai-sdk">
          <div className="template-sdk-heading">
            <strong>服务端代理示例</strong>
            <button type="button" disabled={props.disabled} onClick={() => props.copyText(serverSnippet)}>
              <Copy size={14} />
              复制
            </button>
          </div>
          <pre>{serverSnippet}</pre>
        </div>
        <div className="ai-sdk">
          <div className="template-sdk-heading">
            <strong>前端调用示例</strong>
            <button type="button" disabled={props.disabled} onClick={() => props.copyText(clientSnippet)}>
              <Copy size={14} />
              复制
            </button>
          </div>
          <pre>{clientSnippet}</pre>
        </div>
      </section>
    </section>
  );
}

function AiPanel(props: {
  appIdea: string;
  setAppIdea: (value: string) => void;
  selectedTemplateTitle: string;
  setSelectedTemplateTitle: (value: string) => void;
  schemaPrompt: string;
  handleGeneratePrompt: (event: FormEvent<HTMLFormElement>) => void;
  handleCreateTemplateTables: (nextPanel?: Panel) => void;
  copyText: (value: string) => Promise<void>;
  hasProject: boolean;
  hasRuntimeKey: boolean;
  setActivePanel: (panel: Panel) => void;
  disabled: boolean;
}) {
  const selectedTemplate = chinaAppTemplates.find((template) => template.title === props.selectedTemplateTitle);
  const createDisabled = props.disabled || !props.hasProject || !props.hasRuntimeKey || !selectedTemplate;
  const seedRowCount = selectedTemplate
    ? Object.values(chinaAppTemplateSeedRows[selectedTemplate.title] ?? {}).reduce((total, rows) => total + rows.length, 0)
    : 0;
  const sdkSnippet = selectedTemplate
    ? `const rows = await lingbase
  .from("PROJECT_ID", "${selectedTemplate.sdkHandoff.tableName}")
  .select({ limit: 10 });`
    : "";

  return (
    <div className="panel">
      <div className="panel-heading">
        <div>
          <p>数据模板助手</p>
          <h2>中文业务模板一键启动</h2>
        </div>
        <Braces size={20} />
      </div>
      <div className="template-grid">
        {chinaAppTemplates.map((template) => (
          <button
            key={template.title}
            type="button"
            className={props.selectedTemplateTitle === template.title ? "template-card active" : "template-card"}
            disabled={props.disabled}
            onClick={() => {
              props.setSelectedTemplateTitle(template.title);
              props.setAppIdea(template.prompt);
            }}
          >
            <strong>{template.title}</strong>
            <span>{template.scene}</span>
          </button>
        ))}
      </div>
      {!props.hasProject ? (
        <EmptyState
          text="先创建或选择项目，再用业务模板生成数据表和示例记录。"
          actionLabel="去创建项目"
          onAction={() => props.setActivePanel("quickstart")}
          disabled={props.disabled}
        />
      ) : null}
      {props.hasProject && !props.hasRuntimeKey ? (
        <EmptyState
          text="先验证项目密钥，再让模板写入表结构和示例数据。"
          actionLabel="验证密钥"
          onAction={() => props.setActivePanel("keys")}
          disabled={props.disabled}
        />
      ) : null}
      {selectedTemplate ? (
        <div className="template-plan">
          <div>
            <strong>{selectedTemplate.title} 会创建 {selectedTemplate.tables.length} 张表</strong>
            <span>
              {selectedTemplate.tables.map((table) => table.tableName).join(" / ")}
              {seedRowCount > 0 ? `，并写入 ${seedRowCount} 条演示数据` : ""}
            </span>
            <div className="template-flow">
              <strong>演示流程</strong>
              <ol>
                {selectedTemplate.demoFlow.map((step) => (
                  <li key={step}>{step}</li>
                ))}
              </ol>
            </div>
            <div className="template-use-case">
              <div>
                <strong>买家痛点</strong>
                <p>{selectedTemplate.useCase.buyerPain}</p>
              </div>
              <div>
                <strong>演示故事</strong>
                <p>{selectedTemplate.useCase.demoStory}</p>
              </div>
              <div>
                <strong>交付说明</strong>
                <p>{selectedTemplate.useCase.handoverNote}</p>
              </div>
            </div>
            <div className="template-walkthrough">
              <strong>客户演示路径</strong>
              <ol>
                <li>选择这个业务模板，先讲清楚客户痛点和演示故事。</li>
                <li>点击创建模板表，生成后端表结构和演示数据。</li>
                <li>切到业务数据页面，检查核心表和样例记录。</li>
                <li>打开项目密钥，确认服务端凭证可用于接入。</li>
                <li>把表名交给前端或 AI 编程工具，继续开发第一个业务页面。</li>
              </ol>
            </div>
            <div className="template-sdk">
              <div>
                <div className="template-sdk-heading">
                  <strong>SDK 交接示例</strong>
                  <button type="button" disabled={props.disabled} onClick={() => void props.copyText(sdkSnippet)}>
                    <Copy size={14} />
                    复制示例
                  </button>
                </div>
                <p>{selectedTemplate.sdkHandoff.queryGoal}</p>
                <p>{selectedTemplate.sdkHandoff.nextStep}</p>
              </div>
              <pre>{sdkSnippet}</pre>
            </div>
          </div>
          <button type="button" disabled={createDisabled} onClick={() => props.handleCreateTemplateTables()}>
            创建模板表
          </button>
        </div>
      ) : null}
      <form onSubmit={props.handleGeneratePrompt} className="ai-form">
        <textarea
          value={props.appIdea}
          onChange={(event) => props.setAppIdea(event.target.value)}
          placeholder="描述你要做的小程序、SaaS、内部系统或客户项目"
        />
        <button type="submit" disabled={props.disabled}>生成建表提示</button>
      </form>
      <pre className="prompt-output">{props.schemaPrompt || "选择上方模板，或直接输入中文业务需求。生成结果会显示在这里，可交给 AI 或开发人员继续建表。"}</pre>
    </div>
  );
}

function EmptyState(props: { text: string; actionLabel?: string; onAction?: () => void; disabled?: boolean; hint?: string }) {
  return (
    <div className="empty-state">
      <Inbox size={17} />
      <span>{props.text}</span>
      {props.hint ? <em className="muted">{props.hint}</em> : null}
      {props.actionLabel && props.onAction ? (
        <button type="button" disabled={props.disabled} onClick={props.onAction}>
          {props.actionLabel}
        </button>
      ) : null}
    </div>
  );
}
