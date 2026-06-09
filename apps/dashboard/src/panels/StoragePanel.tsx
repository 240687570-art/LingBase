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

export function StoragePanel(props: {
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
