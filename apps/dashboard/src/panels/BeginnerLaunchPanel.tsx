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

export function BeginnerLaunchPanel(props: {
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
