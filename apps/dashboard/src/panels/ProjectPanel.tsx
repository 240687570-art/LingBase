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

export function ProjectPanel(props: {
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
