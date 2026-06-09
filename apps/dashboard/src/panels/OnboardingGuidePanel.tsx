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

export function OnboardingGuidePanel(props: {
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
