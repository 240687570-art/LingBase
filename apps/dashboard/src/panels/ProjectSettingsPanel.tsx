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

export function ProjectSettingsPanel(props: {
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
