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

export function AiGoalPanel(props: {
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
