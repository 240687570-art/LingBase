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

export function StorageGoalPanel(props: {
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
                <span>{confirmedObject?.path}</span>
                <span>{confirmedObject?.size ?? 0} bytes</span>
                <span>{confirmedObject?.contentType || "file"}</span>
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
