import { createClient } from "@lingbase/sdk-js";
import type {
  AuthSession,
  AuthAuditLog,
  AutomationStatusResponse,
  AuthUser,
  AppTable,
  BillingCheckout,
  BillingOrder,
  BillingPackage,
  BillingPaymentProvider,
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
  PlayCircle,
  Settings,
  Shield,
  TerminalSquare,
  UploadCloud
} from "lucide-react";
import { FormEvent, useEffect, useMemo, useState } from "react";

const apiUrl = import.meta.env.VITE_LINGBASE_API_URL ?? "http://localhost:4300";
const controlPlaneToken = import.meta.env.VITE_LINGBASE_CONTROL_PLANE_TOKEN;
const platformSessionStorageKey = "basevora_platform_session";

type Panel =
  | "overview"
  | "guide"
  | "apiDocs"
  | "quickstart"
  | "keys"
  | "database"
  | "auth"
  | "storage"
  | "ai"
  | "billing"
  | "leads"
  | "control"
  | "settings";
type NoticeTone = "info" | "error" | "success";
type SmokeFilter = "all" | "passed" | "skipped" | "failed" | "blocked";
type DemoReadinessFilter = "all" | "blocked" | "warning" | "ready";
type DemoPrepFilter = "all" | "pending" | "recheck" | "ready";
type DemoPrepOwnerFilter = "all" | string;

const navItems: Array<{ label: string; value: Panel; icon: typeof ListChecks }> = [
  { label: "项目概览", value: "overview", icon: Layers },
  { label: "使用教程", value: "guide", icon: BookOpen },
  { label: "API 文档", value: "apiDocs", icon: FileCode2 },
  { label: "开始接入", value: "quickstart", icon: ListChecks },
  { label: "API 密钥", value: "keys", icon: KeyRound },
  { label: "数据表", value: "database", icon: Database },
  { label: "用户认证", value: "auth", icon: Shield },
  { label: "文件存储", value: "storage", icon: UploadCloud },
  { label: "AI 建表", value: "ai", icon: Bot },
  { label: "账单支付", value: "billing", icon: CreditCard },
  { label: "试点线索", value: "leads", icon: Inbox },
  { label: "AI 总控台", value: "control", icon: Activity },
  { label: "项目设置", value: "settings", icon: Settings }
];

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
    owner: "Codex",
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
  const [adminAccountEmail, setAdminAccountEmail] = useState("");
  const [adminAccountPassword, setAdminAccountPassword] = useState("");
  const [adminAccountPlan, setAdminAccountPlan] = useState<"free" | "paid" | "private" | "enterprise">("free");
  const publicClient = useMemo(
    () =>
      platformSession?.accessToken
        ? createClient({ baseUrl: apiUrl, platformToken: platformSession.accessToken })
        : createClient({ baseUrl: apiUrl, controlPlaneToken }),
    [platformSession?.accessToken]
  );
  const [activePanel, setActivePanel] = useState<Panel>("overview");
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
  const [downloadUrl, setDownloadUrl] = useState("");
  const [appIdea, setAppIdea] = useState("给一个本地生活门店做会员小程序，需要用户、套餐、订单、积分和优惠券");
  const [schemaPrompt, setSchemaPrompt] = useState("");
  const [selectedTemplateTitle, setSelectedTemplateTitle] = useState(chinaAppTemplates[0]?.title ?? "");
  const [guidedTableName, setGuidedTableName] = useState("");
  const [status, setStatus] = useState("正在连接 Basevora API...");
  const [runtimeStatus, setRuntimeStatus] = useState<RuntimeStatusResponse | null>(null);
  const [automationStatus, setAutomationStatus] = useState<AutomationStatusResponse | null>(null);
  const [billingPackages, setBillingPackages] = useState<BillingPackage[]>([]);
  const [billingOrders, setBillingOrders] = useState<BillingOrder[]>([]);
  const [latestBillingCheckout, setLatestBillingCheckout] = useState<BillingCheckout | null>(null);
  const [pilotLeads, setPilotLeads] = useState<PilotLead[]>([]);
  const [notice, setNotice] = useState("");
  const [noticeTone, setNoticeTone] = useState<NoticeTone>("info");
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

  function getErrorMessage(error: unknown, fallback: string) {
    if (error instanceof Error && error.message) {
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

  async function refreshProjects() {
    try {
      const nextProjects = await publicClient.listProjects();
      setProjects(nextProjects);
      setSelectedProjectId((current) => current || nextProjects[0]?.id || "");
      setNotice("");
    } catch {
      showNotice("本机还没有连接 Postgres，所以项目数据暂时不可用；可以先预览控制台和运行状态。", "error");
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
      showNotice("Storage data needs a verified project API key.", "error");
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
      showNotice("Database panel needs a verified API key and a readable app table.", "error");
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
      showNotice("Auth config needs a verified project API key.", "error");
    }
  }

  async function refreshAuthAuditLogs() {
    if (!selectedProjectId || !apiKeyInput && !newApiKey?.rawKey) {
      return;
    }

    try {
      setAuthAuditLogs(await authedClient.listAuthAuditLogs(selectedProjectId, 20));
    } catch {
      showNotice("Auth audit logs need a verified project API key.", "error");
    }
  }

  async function refreshBillingData() {
    try {
      setBillingPackages(await publicClient.listBillingPackages());
    } catch {
      setBillingPackages([]);
    }

    if (!platformSession && !controlPlaneToken) {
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

  useEffect(() => {
    publicClient
      .health()
      .then(async (health) => {
        setStatus(`Basevora API ${health.version} is online`);
        setRuntimeStatus(await publicClient.runtimeStatus());
        setAutomationStatus(await publicClient.automationStatus());
        await refreshBillingData();
        await refreshPilotLeads();
        await refreshProjects();
      })
      .catch(() => {
        setStatus("API 未启动。请先运行 npm run dev:api。");
      });
  }, [publicClient]);

  useEffect(() => {
    void refreshProjectData();
  }, [selectedProjectId]);

  async function handleCreateProject(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    await runAction({
      busyMessage: "Creating project...",
      successMessage: "项目已创建，默认 API 密钥可以复制。",
      errorMessage: "创建项目需要先启动 Postgres 数据库。",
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
      busyMessage: "Signing in to Basevora...",
      successMessage: "Platform account signed in.",
      errorMessage: "Platform sign in failed.",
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

  function handlePlatformSignOut() {
    localStorage.removeItem(platformSessionStorageKey);
    setPlatformSession(null);
    setProjects([]);
    setSelectedProjectId("");
    setNewApiKey(null);
    setApiKeyInput("");
    setBillingOrders([]);
    setLatestBillingCheckout(null);
    showNotice("Platform account signed out.", "info");
  }

  async function handleCreatePlatformAccount(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!controlPlaneToken) {
      showNotice("Control plane token is required to create platform accounts.", "error");
      return;
    }

    await runAction({
      busyMessage: "Creating platform account...",
      successMessage: "Platform account created. The user can sign in now.",
      errorMessage: "Platform account creation failed.",
      action: async () => {
        await createClient({ baseUrl: apiUrl, controlPlaneToken }).createPlatformAccount({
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

  async function handleCreateBillingCheckout(packageId: string, provider: BillingPaymentProvider) {
    if (!platformSession && !controlPlaneToken) {
      showNotice("请先登录平台账号，再生成付款链接。", "info");
      setActivePanel("billing");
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

        if (checkout.payment.paymentUrl) {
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
      busyMessage: "正在刷新试点线索...",
      successMessage: "试点线索已刷新。",
      errorMessage: "试点线索刷新失败。",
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
      showNotice("Create or select a project first.", "info");
      return;
    }

    await runAction({
      busyMessage: "Creating auth user...",
      successMessage: "Auth user created and signed in.",
      errorMessage: "Sign up failed.",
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
      showNotice("Create or select a project first.", "info");
      return;
    }

    await runAction({
      busyMessage: "Signing in...",
      successMessage: "Signed in. Session token is available.",
      errorMessage: "Sign in failed.",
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
      showNotice("Create or select a project first.", "info");
      return;
    }

    await runAction({
      busyMessage: "Requesting phone code...",
      successMessage: "Phone verification code sent.",
      errorMessage: "Phone verification request failed.",
      action: async () => {
        const verification = await publicClient.requestPhoneVerification(selectedProjectId, {
          phoneNumber: authPhoneNumber
        });
        setAuthPhoneCode(verification.verificationCode ?? "");
        if (!verification.verificationCode) {
          showNotice("Phone verification code requested. Check the configured SMS channel.", "info");
        }
        await refreshAuthAuditLogs();
      }
    });
  }

  async function handleConfirmPhoneCode() {
    if (!selectedProjectId) {
      showNotice("Create or select a project first.", "info");
      return;
    }
    if (!authPhoneCode) {
      showNotice("Request a phone verification code first.", "info");
      return;
    }

    await runAction({
      busyMessage: "Confirming phone code...",
      successMessage: "Phone verified and signed in.",
      errorMessage: "Phone verification confirm failed.",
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
      showNotice("Sign in or sign up before refreshing a session.", "info");
      return;
    }
    await runAction({
      busyMessage: "Refreshing session...",
      successMessage: "Session refreshed.",
      errorMessage: "Session refresh failed.",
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
      showNotice("Create or select a project first.", "info");
      return;
    }

    await runAction({
      busyMessage: "Requesting password reset...",
      successMessage: "Password reset token created.",
      errorMessage: "Password reset request failed.",
      action: async () => {
        const reset = await publicClient.requestPasswordReset(selectedProjectId, {
          email: authEmail
        });
        setAuthResetToken(reset.resetToken ?? "");
        if (!reset.resetToken) {
          showNotice("Password reset requested. Token return is disabled; check the configured delivery channel.", "info");
        }
        await refreshAuthAuditLogs();
      }
    });
  }

  async function handleConfirmPasswordReset() {
    if (!selectedProjectId) {
      showNotice("Create or select a project first.", "info");
      return;
    }
    if (!authResetToken) {
      showNotice("Request a password reset token first.", "info");
      return;
    }

    await runAction({
      busyMessage: "Confirming password reset...",
      successMessage: "Password reset confirmed. Sign in with the new password.",
      errorMessage: "Password reset confirm failed.",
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
      showNotice("Create or select a project first.", "info");
      return;
    }

    await runAction({
      busyMessage: "Requesting email verification...",
      successMessage: "Email verification token created.",
      errorMessage: "Email verification request failed.",
      action: async () => {
        const verification = await publicClient.requestEmailVerification(selectedProjectId, {
          email: authEmail
        });
        setAuthVerificationToken(verification.verificationToken ?? "");
        if (!verification.verificationToken) {
          showNotice("Email verification requested. Token return is disabled; check the configured delivery channel.", "info");
        }
        await refreshAuthAuditLogs();
      }
    });
  }

  async function handleConfirmEmailVerification() {
    if (!selectedProjectId) {
      showNotice("Create or select a project first.", "info");
      return;
    }
    if (!authVerificationToken) {
      showNotice("Request an email verification token first.", "info");
      return;
    }

    await runAction({
      busyMessage: "Confirming email verification...",
      successMessage: "Email verified.",
      errorMessage: "Email verification confirm failed.",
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
      showNotice("Create or select a project first.", "info");
      return;
    }
    if (!hasRuntimeKey) {
      showNotice("Verify a project API key before saving Auth config.", "info");
      return;
    }

    await runAction({
      busyMessage: "Saving auth config...",
      successMessage: "Auth config saved.",
      errorMessage: "Auth config save failed.",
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
      showNotice("Create or select a project first.", "info");
      return;
    }
    if (!hasRuntimeKey) {
      showNotice("Verify a project API key before updating users.", "info");
      return;
    }

    const nextStatus = user.status === "active" ? "disabled" : "active";
    await runAction({
      busyMessage: "Updating auth user...",
      successMessage: `Auth user ${nextStatus}.`,
      errorMessage: "Auth user update failed.",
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
      showNotice("Create or select a project first.", "info");
      return;
    }
    if (!hasRuntimeKey) {
      showNotice("Verify a project API key before using Database.", "info");
      return;
    }

    await runAction({
      busyMessage: "Creating app_todos table...",
      successMessage: "app_todos table is ready.",
      errorMessage: "Creating app_todos failed.",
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
      showNotice("Create or select a project first.", "info");
      return;
    }
    if (!hasRuntimeKey) {
      showNotice("Verify a project API key before inserting rows.", "info");
      return;
    }

    await runAction({
      busyMessage: "Inserting row...",
      successMessage: "Todo row inserted.",
      errorMessage: "Insert failed.",
      action: async () => {
        await authedClient.from(selectedProjectId, "app_todos").insert({
          title: todoTitle,
          done: false
        });
        await refreshDatabaseData("app_todos");
      }
    });
  }

  async function handleCreateBucket(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedProjectId) {
      showNotice("Create or select a project first.", "info");
      return;
    }
    if (!hasRuntimeKey) {
      showNotice("Verify a project API key before using Storage.", "info");
      return;
    }

    await runAction({
      busyMessage: "Creating bucket...",
      successMessage: "Bucket created.",
      errorMessage: "Bucket creation failed.",
      action: async () => {
        await authedClient.createBucket(selectedProjectId, { name: bucketName, visibility: "private" });
        await refreshStorageData();
      }
    });
  }

  async function handleCreateUploadUrl() {
    if (!selectedProjectId) {
      showNotice("Create or select a project first.", "info");
      return;
    }
    if (!hasRuntimeKey) {
      showNotice("Verify a project API key before creating upload URLs.", "info");
      return;
    }

    await runAction({
      busyMessage: "Creating upload URL...",
      successMessage: "Upload URL created.",
      errorMessage: "Upload URL creation failed.",
      action: async () => {
        const signed = await authedClient.createUploadUrl(selectedProjectId, {
          bucketName,
          path: objectPath,
          contentType: "image/png"
        });
        setUploadUrl(signed.url);
      }
    });
  }

  async function handleConfirmUpload() {
    if (!selectedProjectId) {
      showNotice("Create or select a project first.", "info");
      return;
    }
    if (!hasRuntimeKey) {
      showNotice("Verify a project API key before confirming uploads.", "info");
      return;
    }

    await runAction({
      busyMessage: "Confirming upload...",
      successMessage: "Upload confirmed.",
      errorMessage: "Confirm upload requires the object to exist in MinIO.",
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
      showNotice("Create or select a project first.", "info");
      return;
    }
    if (!hasRuntimeKey) {
      showNotice("Verify a project API key before creating download URLs.", "info");
      return;
    }

    await runAction({
      busyMessage: "Creating download URL...",
      successMessage: "Download URL created.",
      errorMessage: "Download URL creation failed.",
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
      busyMessage: "Generating schema prompt...",
      successMessage: "Schema prompt generated.",
      errorMessage: "Schema prompt generation failed.",
      action: async () => {
        setSchemaPrompt(await publicClient.createSchemaPrompt({ appIdea, target: "saas" }));
      }
    });
  }

  async function handleCreateTemplateTables() {
    const template = chinaAppTemplates.find((item) => item.title === selectedTemplateTitle);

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
      successMessage: `${template.title} 模板表和示例数据已准备好，已切到数据表面板查看 ${template.sdkHandoff.tableName}。`,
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
        setActivePanel("database");
      }
    });
  }

  async function handlePreviewTable(tableName: string) {
    await runAction({
      busyMessage: `Loading ${tableName} rows...`,
      successMessage: `${tableName} rows loaded.`,
      errorMessage: `${tableName} row preview failed.`,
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

    await navigator.clipboard.writeText(value);
    showNotice("已复制到剪贴板。", "success");
  }

  const quickstartItems = [
    { label: "项目", done: Boolean(selectedProject), detail: selectedProject?.name || "创建一个中国业务项目。" },
    { label: "密钥", done: Boolean(apiKeyInput || newApiKey), detail: keyStatus },
    { label: "数据表", done: tables.some((table) => table.tableName === "app_todos"), detail: `已加载 ${tables.length} 张业务表。` },
    { label: "认证", done: authUsers.length > 0, detail: `已创建 ${authUsers.length} 个测试用户。` },
    { label: "存储", done: buckets.length > 0, detail: `已加载 ${buckets.length} 个文件桶。` },
    { label: "AI 建表", done: Boolean(schemaPrompt), detail: "用中文业务描述生成建表提示。" },
    {
      label: "收款",
      done: Boolean(runtimeStatus?.billing.alipayConfigured),
      detail: runtimeStatus?.billing.alipayConfigured ? "支付宝付款链路已接入。" : "等待支付通道配置。"
    },
    { label: "私有化", done: false, detail: "等待 Docker 环境跑完整验收。" }
  ];
  return (
    <main className="shell">
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-mark">BV</div>
          <div>
            <strong>Basevora</strong>
            <span>AI 产品团队的私有化后端平台</span>
          </div>
        </div>

        <nav className="nav">
          {navItems.map((item) => (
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

        <div className="sidebar-status">
          <span>Launch queue</span>
          <strong>{automationStatus?.queue.find((item) => item.status === "running")?.label ?? "Collect founder inputs"}</strong>
        </div>
      </aside>

      <section className="workspace">
        <header className="topbar">
          <div>
            <p>{status}</p>
            <h1>Basevora 开发者平台</h1>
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
          adminEmail={adminAccountEmail}
          adminPassword={adminAccountPassword}
          adminPlan={adminAccountPlan}
          setEmail={setPlatformEmail}
          setPassword={setPlatformPassword}
          setAdminEmail={setAdminAccountEmail}
          setAdminPassword={setAdminAccountPassword}
          setAdminPlan={setAdminAccountPlan}
          onSignIn={handlePlatformSignIn}
          onSignOut={handlePlatformSignOut}
          onCreateAccount={handleCreatePlatformAccount}
          freeProjectLimit={runtimeStatus?.aiRelay.freeProjectLimit ?? 2}
          projectCount={projects.length}
          hasAdminFallback={Boolean(controlPlaneToken)}
          disabled={Boolean(busy)}
        />

        {notice ? <p className={`notice ${noticeTone}`}>{notice}</p> : null}
        {busy ? <p className="muted">{busy}</p> : null}
        {runtimeStatus ? <RuntimeStatusStrip runtimeStatus={runtimeStatus} /> : null}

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
            billingOrders={billingOrders}
            setActivePanel={setActivePanel}
            copyText={copyText}
            disabled={Boolean(busy)}
          />
        ) : null}

        {activePanel === "quickstart" ? (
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
              copyText={copyText}
              hasProject={hasProject}
              disabled={Boolean(busy)}
            />
          </section>
        ) : null}

        {activePanel === "guide" ? (
          <OnboardingGuidePanel
            selectedProject={selectedProject}
            hasRuntimeKey={hasRuntimeKey}
            tableCount={tables.length}
            authUserCount={authUsers.length}
            bucketCount={buckets.length}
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
            copyText={copyText}
            hasProject={hasProject}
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
              busyMessage: "Refreshing rows...",
              successMessage: "Database data refreshed.",
              errorMessage: "Database refresh failed.",
              action: async () => {
                await refreshDatabaseData(previewTableName);
              }
            })}
            hasProject={hasProject}
            hasRuntimeKey={hasRuntimeKey}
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
              busyMessage: "Loading auth audit logs...",
              successMessage: "Auth audit logs loaded.",
              errorMessage: "Auth audit logs load failed.",
              action: refreshAuthAuditLogs
            })}
            refreshAuthConfigData={() => void runAction({
              busyMessage: "Loading auth config...",
              successMessage: "Auth config loaded.",
              errorMessage: "Auth config load failed.",
              action: refreshAuthConfigData
            })}
            hasProject={hasProject}
            hasRuntimeKey={hasRuntimeKey}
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
            downloadUrl={downloadUrl}
            copyText={copyText}
            handleCreateBucket={handleCreateBucket}
            handleCreateUploadUrl={handleCreateUploadUrl}
            handleConfirmUpload={handleConfirmUpload}
            handleDownloadUrl={handleDownloadUrl}
            hasProject={hasProject}
            hasRuntimeKey={hasRuntimeKey}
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
            disabled={Boolean(busy)}
          />
        ) : null}

        {activePanel === "billing" ? (
          <BillingPanel
            packages={billingPackages}
            orders={billingOrders}
            latestCheckout={latestBillingCheckout}
            runtimeStatus={runtimeStatus}
            isSignedIn={Boolean(platformSession || controlPlaneToken)}
            onCreateCheckout={handleCreateBillingCheckout}
            onRefreshOrders={handleRefreshBillingOrders}
            copyText={copyText}
            disabled={Boolean(busy)}
          />
        ) : null}

        {activePanel === "leads" ? (
          <PilotLeadsPanel
            leads={pilotLeads}
            onRefresh={handleRefreshPilotLeads}
            onUpdateLead={handleUpdatePilotLead}
            disabled={Boolean(busy)}
          />
        ) : null}

        {activePanel === "control" ? (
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
            copyText={copyText}
            disabled={Boolean(busy)}
          />
        ) : null}

        <section className="developer-strip">
          <TerminalSquare size={20} />
          <code>npm run dev:api</code>
          <code>npm run dev:dashboard</code>
          <code>docker compose -f infra/docker/docker-compose.yml up -d</code>
        </section>
      </section>
    </main>
  );
}

function ProjectOverviewPanel(props: {
  selectedProject: LingBaseProject | undefined;
  status: string;
  runtimeStatus: RuntimeStatusResponse | null;
  automationStatus: AutomationStatusResponse | null;
  quickstartItems: Array<{ label: string; done: boolean; detail: string }>;
  tables: AppTable[];
  authUsers: AuthUser[];
  buckets: StorageBucket[];
  apiKeys: ProjectApiKey[];
  billingOrders: BillingOrder[];
  setActivePanel: (panel: Panel) => void;
  copyText: (value: string) => Promise<void>;
  disabled: boolean;
}) {
  const nextStep = props.quickstartItems.find((item) => !item.done);
  const projectId = props.selectedProject?.id ?? "";
  const paidOrders = props.billingOrders.filter((order) => order.status === "paid").length;
  const nextActionPanel: Panel =
    !props.selectedProject ? "quickstart" :
    props.apiKeys.length === 0 ? "keys" :
    props.tables.length === 0 ? "ai" :
    props.authUsers.length === 0 ? "auth" :
    props.buckets.length === 0 ? "storage" :
    "apiDocs";

  return (
    <section className="project-overview">
      <div className="overview-header panel">
        <div>
          <p>Project overview</p>
          <h2>{props.selectedProject?.name ?? "先创建一个项目"}</h2>
          <span>
            {props.selectedProject
              ? "从这里查看项目状态、复制配置、进入下一步。"
              : "Basevora 的所有能力都挂在项目下：密钥、数据、认证、文件、AI 中转和支付。"}
          </span>
        </div>
        <div className="overview-actions">
          <button type="button" disabled={props.disabled} onClick={() => props.setActivePanel(nextActionPanel)}>
            下一步
            <ArrowRight size={17} />
          </button>
          <button type="button" className="secondary" disabled={props.disabled || !projectId} onClick={() => void props.copyText(projectId)}>
            复制项目 ID
          </button>
        </div>
      </div>

      <div className="overview-metrics">
        <MetricTile label="API" value={props.runtimeStatus ? "在线" : "检查中"} detail={props.status} />
        <MetricTile label="API Keys" value={`${props.apiKeys.length}`} detail={props.apiKeys[0]?.prefix ?? "还没有项目密钥"} />
        <MetricTile label="Database" value={`${props.tables.length}`} detail="业务数据表" />
        <MetricTile label="Auth" value={`${props.authUsers.length}`} detail="测试用户" />
        <MetricTile label="Storage" value={`${props.buckets.length}`} detail="文件桶" />
        <MetricTile label="Billing" value={`${paidOrders}/${props.billingOrders.length}`} detail="已支付 / 总订单" />
      </div>

      <div className="overview-grid">
        <section className="panel">
          <div className="panel-heading">
            <div>
              <p>Setup path</p>
              <h2>项目完成度</h2>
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
              </article>
            ))}
          </div>
        </section>

        <section className="panel">
          <div className="panel-heading">
            <div>
              <p>Next action</p>
              <h2>{nextStep ? `下一步：${nextStep.label}` : "项目基础流程已跑通"}</h2>
            </div>
            <ArrowRight size={20} />
          </div>
          <p className="overview-next-copy">
            {nextStep?.detail ?? "现在可以进入 API 文档复制代码，或在账单支付里生成首批试点付款链接。"}
          </p>
          <div className="overview-action-list">
            <button type="button" disabled={props.disabled} onClick={() => props.setActivePanel(nextActionPanel)}>继续下一步</button>
            <button type="button" disabled={props.disabled} onClick={() => props.setActivePanel("apiDocs")}>查看 API 文档</button>
            <button type="button" disabled={props.disabled} onClick={() => props.setActivePanel("settings")}>打开项目设置</button>
          </div>
        </section>
      </div>

      <div className="overview-system-grid">
        {[
          ["AI 中转", props.runtimeStatus?.aiRelay.configured ? "ready" : "pending", props.runtimeStatus?.aiRelay.provider ?? "none"],
          ["短信", props.runtimeStatus?.sms.configured ? "ready" : "pending", props.runtimeStatus?.sms.provider ?? "none"],
          ["邮件", props.runtimeStatus?.auth.smtpConfigured ? "ready" : "pending", props.runtimeStatus?.auth.deliveryProvider ?? "none"],
          ["支付宝", props.runtimeStatus?.billing.alipayConfigured ? "ready" : "pending", "payment link"],
          ["控制面", props.runtimeStatus?.controlPlane.tokenConfigured ? "protected" : "open", "admin"],
          ["上线提醒", `${props.runtimeStatus?.warnings.length ?? 0}`, props.automationStatus?.mode ?? "local"]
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

function ApiDocsPanel(props: {
  selectedProject: LingBaseProject | undefined;
  hasRuntimeKey: boolean;
  setActivePanel: (panel: Panel) => void;
  copyText: (value: string) => Promise<void>;
  disabled: boolean;
}) {
  const projectId = props.selectedProject?.id ?? "your-project-id";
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
      body: `const rows = await lingbase.from("${projectId}", "app_todos").select({ limit: 20 });`
    },
    {
      label: "Database",
      title: "插入数据",
      body: [
        `const row = await lingbase.from("${projectId}", "app_todos").insert({`,
        "  title: \"上线第一个客户项目\",",
        "  completed: false",
        "});"
      ].join("\n")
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
          <p>API docs</p>
          <h2>复制即用的接入代码</h2>
          <span>{props.hasRuntimeKey ? "当前项目已具备调试密钥，可以开始接入。" : "先创建并验证项目 API Key，再把下面代码放进服务端。"}</span>
        </div>
        <div className="overview-actions">
          <button type="button" disabled={props.disabled} onClick={() => props.setActivePanel("keys")}>管理 API Key</button>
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

function ProjectSettingsPanel(props: {
  apiUrl: string;
  selectedProject: LingBaseProject | undefined;
  apiKeys: ProjectApiKey[];
  runtimeStatus: RuntimeStatusResponse | null;
  copyText: (value: string) => Promise<void>;
  disabled: boolean;
}) {
  const projectId = props.selectedProject?.id ?? "";
  const envSnippet = [
    `LINGBASE_API_URL=${props.apiUrl}`,
    `LINGBASE_PROJECT_ID=${projectId || "your-project-id"}`,
    "LINGBASE_API_KEY=lb_live_xxx"
  ].join("\n");

  return (
    <section className="settings-layout">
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
          {props.apiKeys.length === 0 ? <EmptyState text="当前项目还没有可管理的 API Key。" /> : null}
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
          <article>API Key 只放服务端，不放进浏览器源码。</article>
          <article>AI 调用走 Basevora 中转，不直接暴露上游 TokenAI 密钥。</article>
          <article>支付宝可用于首批付费试点，微信支付自动回调完成前不做公开承诺。</article>
          <article>当前控制面 {props.runtimeStatus?.controlPlane.tokenConfigured ? "已保护" : "需要保护"}。</article>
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
      detail: "只写今天实际演示过的控制台、AI 总控台、交接流程和验证计划。"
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
      customerNext: "参与复验并确认是否进入试点或私有化部署准备。"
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
      approve: "报价节奏、试点范围、客户群沟通方式和会后纪要。",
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
      path: "进入试点",
      status: "可推进",
      criteria: "验证范围已确认，关键阻塞已解除，客户侧验收负责人明确。",
      nextAction: "确认试点范围、时间表、成功指标和双方负责人。"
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
    "LingBase 客户试点就绪摘要",
    ...demoCustomerPilotReadinessSummary.map((item, index) =>
      `${index + 1}. ${item.path}\n状态：${item.status}\n判断条件：${item.criteria}\n下一步：${item.nextAction}`
    )
  ].join("\n\n");
  const demoPilotLaunchChecklist = [
    {
      item: "试点范围",
      owner: "销售负责人 / 客户项目负责人",
      requirement: "确认试点业务场景、用户范围、数据边界和不纳入本轮的能力。",
      doneWhen: "双方确认试点清单、排除项和验收负责人。"
    },
    {
      item: "成功指标",
      owner: "Founder / 客户成功",
      requirement: "定义响应时间、验证通过率、业务闭环完成率和客户反馈口径。",
      doneWhen: "成功指标写入试点纪要，并得到客户侧确认。"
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
      requirement: "定义试点中断、数据回退、账号权限回收和客户通知方式。",
      doneWhen: "回滚条件、执行人和通知模板完成确认。"
    }
  ];
  const demoPilotLaunchChecklistExport = [
    "LingBase 试点启动清单",
    ...demoPilotLaunchChecklist.map((item, index) =>
      `${index + 1}. ${item.item}\n负责人：${item.owner}\n要求：${item.requirement}\n完成标准：${item.doneWhen}`
    )
  ].join("\n\n");
  const demoPilotSuccessScorecard = [
    {
      signal: "业务闭环",
      target: "核心业务流程完成率 >= 90%",
      owner: "客户项目负责人 / 客户成功",
      evidence: "试点任务记录、客户确认截图、业务验收纪要。"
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
      target: "客户愿意进入扩容、付费试点或私有化准备",
      owner: "销售负责人 / Founder",
      evidence: "客户反馈、下一步会议、预算窗口和决策链确认。"
    }
  ];
  const demoPilotSuccessScorecardExport = [
    "LingBase 试点成功评分卡",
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
      path: "转付费试点",
      trigger: "客户信心明确，预算窗口和决策链已确认。",
      owner: "销售负责人 / Founder",
      recommendation: "输出付费试点方案，锁定价格、期限、服务边界和验收指标。"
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
      recommendation: "保留当前试点范围，补齐证据后再进入商业推进。"
    }
  ];
  const demoPilotExpansionRecommendationExport = [
    "LingBase 试点扩展建议",
    ...demoPilotExpansionRecommendations.map((item, index) =>
      `${index + 1}. ${item.path}\n触发条件：${item.trigger}\n负责人：${item.owner}\n建议动作：${item.recommendation}`
    )
  ].join("\n\n");
  const demoPaidPilotOfferBrief = [
    {
      item: "试点范围",
      owner: "销售负责人 / 客户项目负责人",
      detail: "限定 1-2 个核心业务场景、明确用户范围、数据边界和不包含能力。"
    },
    {
      item: "价格边界",
      owner: "Founder / 销售负责人",
      detail: "确认试点价格区间、优惠条件、付款节点和超范围服务计费方式。"
    },
    {
      item: "成功条款",
      owner: "客户成功 / 客户项目负责人",
      detail: "沿用试点评分卡，明确业务闭环、可靠性、支持响应和客户信心指标。"
    },
    {
      item: "交付与审批",
      owner: "实施负责人 / Founder",
      detail: "绑定交付负责人、周复盘节奏、验收口径、生产承诺和审批门槛。"
    }
  ];
  const demoPaidPilotOfferBriefExport = [
    "LingBase 付费试点报价简报",
    ...demoPaidPilotOfferBrief.map((item, index) =>
      `${index + 1}. ${item.item}\n负责人：${item.owner}\n说明：${item.detail}`
    )
  ].join("\n\n");
  const demoPaidPilotApprovalChecklist = [
    {
      approval: "范围审批",
      owner: "销售负责人 / 客户项目负责人",
      requirement: "确认试点场景、用户范围、数据边界和不包含能力。",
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
      requirement: "确认成功指标、服务边界、SLA 口径和试点结束条件。",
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
    "LingBase 付费试点审批清单",
    ...demoPaidPilotApprovalChecklist.map((item, index) =>
      `${index + 1}. ${item.approval}\n负责人：${item.owner}\n审批内容：${item.requirement}\n放行门槛：${item.gate}`
    )
  ].join("\n\n");
  const demoPaidPilotCustomerMessage = [
    "LingBase 付费试点方案确认",
    "",
    "您好，基于本轮试点验证和双方确认的成功指标，我们建议进入付费试点阶段。",
    "",
    "本次付费试点建议范围：",
    "1. 覆盖 1-2 个已验证的核心业务场景。",
    "2. 沿用已确认的业务闭环、可靠性、支持响应和客户信心指标。",
    "3. 明确试点用户范围、数据边界、服务边界和不包含能力。",
    "",
    "双方需要确认的事项：",
    "1. 试点周期、付款节点和验收方式。",
    "2. 双方负责人、周复盘节奏和风险升级路径。",
    "3. 是否涉及生产上线承诺、真实客户数据或私有化部署准备。",
    "",
    "请您确认是否同意按上述范围推进付费试点；如同意，我们会发送正式试点报价、交付计划和下一次启动会议时间。"
  ].join("\n");
  const demoPaidPilotKickoffAgenda = [
    {
      topic: "参会人与决策链",
      owner: "销售负责人 / 客户项目负责人",
      outcome: "确认客户侧业务负责人、IT 负责人、验收负责人和 LingBase 交付负责人。"
    },
    {
      topic: "试点范围锁定",
      owner: "客户成功 / 实施负责人",
      outcome: "锁定本次付费试点覆盖场景、数据边界、排除项和验收口径。"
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
    "LingBase 付费试点启动会议议程",
    ...demoPaidPilotKickoffAgenda.map((item, index) =>
      `${index + 1}. ${item.topic}\n负责人：${item.owner}\n会议目标：${item.outcome}`
    )
  ].join("\n\n");
  const demoPaidPilotKickoffRecap = [
    {
      label: "范围确认",
      owner: "客户成功 / 客户项目负责人",
      detail: "记录本次付费试点最终覆盖场景、数据边界、排除项和验收口径。"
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
    "LingBase 付费试点启动会纪要",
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
    "LingBase 付费试点周复盘",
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
      detail: "说明阻塞对试点时间线、客户体验、数据安全、可靠性和商业转化的影响。"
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
    "LingBase 付费试点风险升级周报",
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
    "LingBase 付费试点验收准备清单",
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
      detail: "当试点价值明确但客户暂不扩容时，建议续费保持当前范围并继续沉淀使用数据。"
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
    "LingBase 付费试点转化建议",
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
    "LingBase 付费试点客户成功交接包",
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
      detail: "确认演示脚本、内测邀请、报价边界、付费试点材料、案例话术和续费扩容动作。"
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
    "- 试点和转化材料：",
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
      detail: "判断客户是否有真实项目、明确数据边界、试点负责人、验收指标和付费可能。"
    },
    {
      label: "演示推进",
      owner: "销售负责人 / Engineering Lead",
      detail: "安排 10 分钟演示，记录痛点、技术问题、采购顾虑、试点范围和决策链。"
    },
    {
      label: "付费试点",
      owner: "Founder / 交付负责人",
      detail: "锁定试点范围、周期、负责人、周复盘节奏、验收指标、风险边界和报价口径。"
    },
    {
      label: "验收转化",
      owner: "客户成功 / 销售负责人",
      detail: "准备验收证据，判断扩容、续费、私有化部署或风险修复，并安排下一次商业动作。"
    }
  ];
  const firstCustomerPilotSopExport = [
    "LingBase 首批客户试点 SOP",
    "",
    "一、线索进入",
    "- 客户来源：",
    "- 联系人和角色：",
    "- AI 应用或后端需求：",
    "- 下一次沟通时间：",
    "",
    "二、客户筛选",
    "- 是否有真实项目：",
    "- 试点负责人：",
    "- 数据边界：",
    "- 验收指标：",
    "",
    "三、演示推进",
    "- 演示时间：",
    "- 演示重点：",
    "- 客户痛点：",
    "- 决策链和顾虑：",
    "",
    "四、付费试点",
    "- 试点范围：",
    "- 试点周期：",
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
      detail: "把客户反馈转成试点范围、验收指标、付费试点报价、双方负责人和下次会议时间。"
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
    "- 如果试点成功，验收指标是什么？",
    "",
    "三、现场演示路径",
    "- 项目和 API 能力：创建项目、接口、密钥和状态总览",
    "- 数据和权限：表结构、认证、安全边界和本地化部署口径",
    "- AI 总控台：队列、运行记录、审批门槛和交接日志",
    "- 商业交付：上线清单、客户试点 SOP、客户成功预警和复制模板",
    "",
    "四、常见异议回应",
    "- 国内可用性：优先支持国内可达模型、私有化和服务商替换",
    "- 数据安全：按项目隔离、密钥管控、审计记录和可部署边界",
    "- 成本顾虑：先做付费试点，用明确验收指标判断是否扩容",
    "- 替代疑问：不是复制 Supabase，而是融合中国客户交付、AI 员工和运营闭环",
    "",
    "五、下一步收口",
    "- 试点范围：",
    "- 验收指标：",
    "- 试点周期：",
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
      label: "试点范围",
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
      detail: "给出付费试点价格、包含内容、超出范围计费、续费路径和扩容口径。"
    },
    {
      label: "审批收口",
      owner: "Founder",
      detail: "列出需要创始人确认的报价、承诺、交付风险、客户可公开程度和合同下一步。"
    }
  ];
  const firstDealPilotProposalPackageExport = [
    "LingBase 首单付费试点方案包",
    "",
    "一、试点范围",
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
    "- 付费试点价格：",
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
                    <small>客户试点就绪摘要</small>
                    <strong>把客户下一步归到试点、私有化准备、再验证或暂缓推进</strong>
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
                    <small>试点启动清单</small>
                    <strong>把试点判断落到范围、指标、节奏和回滚标准</strong>
                    <span>适合试点启动前给客户项目负责人和内部交付团队逐项确认。</span>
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
                    <small>试点成功评分卡</small>
                    <strong>用业务、可靠性、支持响应和客户信心判断试点是否成功</strong>
                    <span>适合试点复盘时给客户侧负责人、Founder 和交付团队统一口径。</span>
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
                    <small>试点扩展建议</small>
                    <strong>把成功试点转成扩大使用、付费试点或私有化规划</strong>
                    <span>适合试点复盘后给 Founder、销售和客户成功确认商业下一步。</span>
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
                    <small>付费试点报价简报</small>
                    <strong>把范围、价格边界、成功条款和审批门槛打包给销售</strong>
                    <span>适合从成功试点转入商务确认前，先完成内部报价和交付边界对齐。</span>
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
                    <small>付费试点审批清单</small>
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
                    <small>付费试点客户消息</small>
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
                    <strong>付费试点方案确认</strong>
                    <span>覆盖试点范围、成功指标、双方确认事项和客户决策请求。</span>
                    <em>客户确认后，再发送正式报价、交付计划和启动会议时间。</em>
                  </article>
                </div>
                <div className="demo-paid-pilot-kickoff-agenda">
                  <div>
                    <small>付费试点启动会议议程</small>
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
                    <small>付费试点启动会纪要</small>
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
                    <small>付费试点周复盘</small>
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
                    <small>付费试点风险升级周报</small>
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
                    <small>付费试点验收准备清单</small>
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
                    <small>付费试点转化建议</small>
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
                    <small>付费试点客户成功交接包</small>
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
                    <small>首批客户试点 SOP</small>
                    <strong>把线索进入、客户筛选、演示、付费试点和验收转化变成标准动作</strong>
                    <span>适合第一个客户开始试点前复制给销售、客户成功、交付和创始人执行。</span>
                  </div>
                  <button type="button" disabled={props.disabled} onClick={() => void props.copyText(firstCustomerPilotSopExport)}>
                    复制试点 SOP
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
                    <span>适合创始人或销售在首次演示前复制，确保每次演示都能转成试点动作。</span>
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
                    <small>首单付费试点方案包</small>
                    <strong>把试点范围、成功指标、交付排期、价格锚点和创始人审批固定下来</strong>
                    <span>适合演示结束后复制给客户或内部团队，快速进入首单试点谈判。</span>
                  </div>
                  <button type="button" disabled={props.disabled} onClick={() => void props.copyText(firstDealPilotProposalPackageExport)}>
                    复制试点方案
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
            <p>Run history</p>
            <h2>Recent Automation</h2>
          </div>
          <TerminalSquare size={20} />
        </div>
        <div className="stack">
          {recentRuns.length === 0 ? <EmptyState text="Run history will load after the API is available." /> : null}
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
  const warningCount = props.runtimeStatus.warnings.length;
  const controlPlaneMode = props.runtimeStatus.controlPlane.tokenConfigured ? "控制面已保护" : "控制面本地开放";

  return (
    <section className={warningCount > 0 ? "runtime-strip warning" : "runtime-strip"}>
      <Shield size={18} />
      <span>认证 {authMode}</span>
      <span>{controlPlaneMode}</span>
      <span>通知通道 {props.runtimeStatus.auth.deliveryProvider}</span>
      <span>SMS {props.runtimeStatus.sms.provider}</span>
      <span>支付宝 {props.runtimeStatus.billing.alipayConfigured ? "ready" : "off"}</span>
      <span>微信支付 {props.runtimeStatus.billing.wechatPayConfigured ? "ready" : "pending"}</span>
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
      <strong>{warningCount > 0 ? `${warningCount} 条上线提醒` : "生产配置已收敛"}</strong>
    </section>
  );
}

function PlatformAccountPanel(props: {
  session: PlatformSession | null;
  email: string;
  password: string;
  adminEmail: string;
  adminPassword: string;
  adminPlan: "free" | "paid" | "private" | "enterprise";
  setEmail: (value: string) => void;
  setPassword: (value: string) => void;
  setAdminEmail: (value: string) => void;
  setAdminPassword: (value: string) => void;
  setAdminPlan: (value: "free" | "paid" | "private" | "enterprise") => void;
  onSignIn: (event: FormEvent<HTMLFormElement>) => void;
  onSignOut: () => void;
  onCreateAccount: (event: FormEvent<HTMLFormElement>) => void;
  freeProjectLimit: number;
  projectCount: number;
  hasAdminFallback: boolean;
  disabled: boolean;
}) {
  if (props.session) {
    return (
      <section className="account-bar">
        <div>
          <span>Platform account</span>
          <strong>{props.session.account.email}</strong>
        </div>
        <div>
          <span>Plan</span>
          <strong>{props.session.account.plan}</strong>
        </div>
        <div>
          <span>Free projects</span>
          <strong>{Math.min(props.projectCount, props.freeProjectLimit)} / {props.freeProjectLimit}</strong>
        </div>
        <button type="button" onClick={props.onSignOut} disabled={props.disabled}>Sign out</button>
      </section>
    );
  }

  return (
    <section className="account-panel">
      <div className="account-login-copy">
        <span>Platform login</span>
        <strong>Sign in to use the free project quota</strong>
        <p>{props.hasAdminFallback ? "Admin account creation is available below." : "Ask an admin to create your account first."}</p>
      </div>
      <form onSubmit={props.onSignIn} className="account-form">
        <input
          type="email"
          value={props.email}
          onChange={(event) => props.setEmail(event.target.value)}
          placeholder="you@example.com"
          autoComplete="email"
        />
        <input
          type="password"
          value={props.password}
          onChange={(event) => props.setPassword(event.target.value)}
          placeholder="Password"
          autoComplete="current-password"
        />
        <button type="submit" disabled={props.disabled || !props.email || !props.password}>Sign in</button>
      </form>
      {props.hasAdminFallback ? (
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

function PilotLeadsPanel(props: {
  leads: PilotLead[];
  onRefresh: () => void;
  onUpdateLead: (leadId: string, input: { status?: PilotLeadStatus; score?: number; notes?: string }) => void;
  disabled: boolean;
}) {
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

  return (
    <section className="panel leads-panel">
      <div className="panel-heading">
        <div>
          <p>Lead operations</p>
          <h2>试点线索</h2>
        </div>
        <button type="button" className="text-button" disabled={props.disabled} onClick={props.onRefresh}>
          刷新
        </button>
      </div>

      <div className="leads-summary">
        {(["new", "qualified", "contacted", "won", "lost"] as PilotLeadStatus[]).map((status) => (
          <span key={status}>
            <strong>{statusCounts[status]}</strong>
            {statusLabel[status]}
          </span>
        ))}
      </div>

      {props.leads.length === 0 ? (
        <EmptyState text="公开申请页提交后，线索会进入这里。先看联系渠道、项目阶段和主要痛点，再决定是否约启动沟通。" />
      ) : null}

      <div className="lead-list">
        {props.leads.map((lead) => (
          <article key={lead.id} className="lead-item">
            <div className="lead-main">
              <div>
                <span className={`status-pill ${lead.status === "won" ? "ready" : lead.status === "lost" ? "pending" : ""}`}>
                  {statusLabel[lead.status]}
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
              <button type="button" className="secondary" disabled={props.disabled} onClick={() => props.onUpdateLead(lead.id, { status: "won", score: 100 })}>
                标记成交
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
  isSignedIn: boolean;
  onCreateCheckout: (packageId: string, provider: BillingPaymentProvider) => void;
  onRefreshOrders: () => void;
  copyText: (value: string) => Promise<void>;
  disabled: boolean;
}) {
  const alipayReady = Boolean(props.runtimeStatus?.billing.alipayConfigured);
  const wechatReady = Boolean(props.runtimeStatus?.billing.wechatPayConfigured);
  const pilotScopeTemplate = [
    "Basevora 30 天付费试点范围",
    "",
    "客户：",
    "项目：",
    "负责人：",
    "试点周期：30 天",
    "试点金额：",
    "",
    "一、试点目标",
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
    "我这边先按我们确认的 30 天试点范围生成付款链接。",
    "",
    "付款完成后，我们约一次 30 分钟启动会，把试点目标、账号、数据边界、交付节奏和第一周任务确认下来。",
    "",
    "付款链接："
  ].join("\n");
  const kickoffChecklistTemplate = [
    "试点启动会清单",
    "",
    "1. 确认试点目标和成功指标",
    "2. 确认第一周要接入的项目",
    "3. 确认账号、域名、短信、邮件、OSS、AI 中转或支付的配置边界",
    "4. 确认不包含的能力",
    "5. 确认每周复盘时间",
    "6. 确认客户侧负责人和 Basevora 负责人",
    "7. 确认风险和回滚方式"
  ].join("\n");
  const weeklyReviewTemplate = [
    "Basevora 付费试点周复盘",
    "",
    "本周目标：",
    "已完成：",
    "阻塞：",
    "客户侧需要配合：",
    "Basevora 下周动作：",
    "是否影响试点成功指标："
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
            <h2>账单支付</h2>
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
                <span>{billingPackage.id.includes("founder") ? "Founder pilot" : "Paid pilot"}</span>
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

      <div className="panel pilot-close-panel">
        <div className="panel-heading">
          <div>
            <p>Founder-led pilot</p>
            <h2>首批试点成交助手</h2>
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
            复制试点范围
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

function OnboardingGuidePanel(props: {
  selectedProject: LingBaseProject | undefined;
  hasRuntimeKey: boolean;
  tableCount: number;
  authUserCount: number;
  bucketCount: number;
  aiRelayReady: boolean;
  alipayReady: boolean;
  setActivePanel: (panel: Panel) => void;
  copyText: (value: string) => Promise<void>;
  disabled: boolean;
}) {
  const projectId = props.selectedProject?.id ?? "your-project-id";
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
    `const rows = await lingbase.from("${projectId}", "app_todos").select({ limit: 20 });`,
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
      title: "拿到 API 密钥",
      done: props.hasRuntimeKey,
      detail: props.hasRuntimeKey ? "已经有可用于 SDK 调试的项目密钥。" : "创建或粘贴项目 API Key，再点验证，确认后端可以访问。",
      panel: "keys" as Panel,
      action: "管理密钥"
    },
    {
      label: "3",
      title: "生成业务数据表",
      done: props.tableCount > 0,
      detail: props.tableCount > 0 ? `已加载 ${props.tableCount} 张表。` : "用模板或 AI 建表，从门店会员、私域订单、工单或知识库场景开始。",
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
      title: "接入 AI 中转",
      done: props.aiRelayReady,
      detail: props.aiRelayReady ? "TokenAI 中转已可用，用户侧不需要暴露上游模型密钥。" : "生产中转暂未就绪时，不要把上游密钥给前端。",
      panel: "control" as Panel,
      action: "查看状态"
    },
    {
      label: "6",
      title: "生成付款链接",
      done: props.alipayReady,
      detail: props.alipayReady ? "支付宝收款链路已配置，可为付费试点生成付款链接。" : "先完成支付配置，再开放付费试点付款。",
      panel: "billing" as Panel,
      action: "去账单支付"
    }
  ];
  const nextStep = steps.find((step) => !step.done) ?? steps[steps.length - 1]!;

  return (
    <section className="onboarding-guide">
      <div className="guide-hero panel">
        <div>
          <p>Guided setup</p>
          <h2>照着这 6 步跑通第一个项目</h2>
          <span>
            不需要先理解所有概念。先建项目、拿密钥、建表、验证认证和文件，再接 AI 中转和付款链接。
          </span>
        </div>
        <button type="button" disabled={props.disabled} onClick={() => props.setActivePanel(nextStep.panel)}>
          下一步：{nextStep.action}
          <ArrowRight size={17} />
        </button>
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
        {!props.hasProject ? <EmptyState text="先创建或选择项目，再管理 API 密钥。" /> : null}
        {props.hasProject && props.apiKeys.length === 0 ? <EmptyState text="当前项目还没有 API 密钥。" /> : null}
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
        {!props.hasProject ? <EmptyState text="Create or select a project to test Auth." /> : null}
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
          {props.users.length === 0 ? <EmptyState text="No Auth users yet." /> : null}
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
          {props.auditLogs.length === 0 ? <EmptyState text="No audit events loaded yet." /> : null}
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
          {!props.hasProject ? <EmptyState text="Create or select a project to use Database." /> : null}
          {props.hasProject && !props.hasRuntimeKey ? <EmptyState text="Verify a project API key to use Database." /> : null}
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
          {props.tables.length === 0 ? <EmptyState text="No app tables loaded yet." /> : null}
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
  downloadUrl: string;
  copyText: (value: string) => Promise<void>;
  handleCreateBucket: (event: FormEvent<HTMLFormElement>) => void;
  handleCreateUploadUrl: () => void;
  handleConfirmUpload: () => void;
  handleDownloadUrl: () => void;
  hasProject: boolean;
  hasRuntimeKey: boolean;
  disabled: boolean;
}) {
  const storageDisabled = props.disabled || !props.hasProject || !props.hasRuntimeKey;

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
        {!props.hasProject ? <EmptyState text="Create or select a project to use Storage." /> : null}
        {props.hasProject && !props.hasRuntimeKey ? <EmptyState text="Verify a project API key to use Storage." /> : null}
        {props.uploadUrl ? (
          <div className="stack">
            <pre className="prompt-output">curl -X PUT "{props.uploadUrl}" --upload-file ./avatar.png</pre>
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
          {props.buckets.length === 0 ? <EmptyState text="No buckets loaded yet." /> : null}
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

function AiPanel(props: {
  appIdea: string;
  setAppIdea: (value: string) => void;
  selectedTemplateTitle: string;
  setSelectedTemplateTitle: (value: string) => void;
  schemaPrompt: string;
  handleGeneratePrompt: (event: FormEvent<HTMLFormElement>) => void;
  handleCreateTemplateTables: () => void;
  copyText: (value: string) => Promise<void>;
  hasProject: boolean;
  hasRuntimeKey: boolean;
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
          <p>AI 建表助手</p>
          <h2>国内业务模板一键启动</h2>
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
                <li>切到数据表面板，检查核心表和样例记录。</li>
                <li>打开 API 密钥，确认项目密钥可用于 SDK 接入。</li>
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
          <button type="button" disabled={createDisabled} onClick={props.handleCreateTemplateTables}>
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

function EmptyState(props: { text: string }) {
  return <p className="empty-state">{props.text}</p>;
}
