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

export function ApiKeyPanel(props: {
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
