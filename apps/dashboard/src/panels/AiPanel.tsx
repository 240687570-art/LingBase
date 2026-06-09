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

export function AiPanel(props: {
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
