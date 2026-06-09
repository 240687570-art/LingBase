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

export function PlatformAccountPanel(props: {
  session: PlatformSession | null;
  email: string;
  password: string;
  signupEmail: string;
  signupPassword: string;
  adminEmail: string;
  adminPassword: string;
  adminPlan: "free" | "paid" | "private" | "enterprise";
  setEmail: (value: string) => void;
  setPassword: (value: string) => void;
  setSignupEmail: (value: string) => void;
  setSignupPassword: (value: string) => void;
  setAdminEmail: (value: string) => void;
  setAdminPassword: (value: string) => void;
  setAdminPlan: (value: "free" | "paid" | "private" | "enterprise") => void;
  onSignIn: (event: FormEvent<HTMLFormElement>) => void;
  onPublicSignup: (event: FormEvent<HTMLFormElement>) => void;
  onSignOut: () => void;
  onCreateAccount: (event: FormEvent<HTMLFormElement>) => void;
  freeProjectLimit: number;
  freeMonthlyTokenLimit: number;
  publicSignupEnabled: boolean;
  projectCount: number;
  isInternalOperator: boolean;
  disabled: boolean;
}) {
  const quotaLabel = `${Math.min(props.projectCount, props.freeProjectLimit)} / ${props.freeProjectLimit}`;
  const tokenLimitLabel = props.freeMonthlyTokenLimit > 0
    ? `${props.freeMonthlyTokenLimit.toLocaleString("zh-CN")} tokens / 月`
    : "未开放";

  if (props.session) {
    return (
      <section className="account-bar">
        <div>
          <span>账号</span>
          <strong>{props.session.account.email}</strong>
        </div>
        <div>
          <span>套餐</span>
          <strong>{props.session.account.plan}</strong>
        </div>
        <div>
          <span>项目</span>
          <strong>{quotaLabel}</strong>
        </div>
        <div>
          <span>AI 额度</span>
          <strong>{tokenLimitLabel}</strong>
        </div>
        <button type="button" onClick={props.onSignOut} disabled={props.disabled}>退出登录</button>
      </section>
    );
  }

  return (
    <section className="account-panel">
      <div className="account-login-copy">
        <span>平台账号</span>
        <strong>{props.publicSignupEnabled ? "登录或创建账号" : "登录项目工作区"}</strong>
        <p>
          {props.publicSignupEnabled
            ? "已有账号直接登录；新账号在下方创建，成功后会自动进入工作台。"
            : "当前仅支持已分配账号登录，项目数量和 AI 中转额度按已确认的客户范围执行。"}
        </p>
      </div>
      <form onSubmit={props.onSignIn} className="account-form">
        <label className="account-field">
          <span>登录邮箱</span>
          <input
            type="email"
            value={props.email}
            onChange={(event) => props.setEmail(event.target.value)}
            placeholder="you@example.com"
            autoComplete="email"
          />
        </label>
        <label className="account-field">
          <span>密码</span>
          <input
            type="password"
            value={props.password}
            onChange={(event) => props.setPassword(event.target.value)}
            placeholder="输入密码"
            autoComplete="current-password"
          />
        </label>
        <button type="submit" disabled={props.disabled || !props.email || !props.password}>
          <span>登录</span>
          <ArrowRight size={16} />
        </button>
      </form>
      <div className="account-invite-note">
        <CheckCircle2 size={18} />
        <span>账号状态</span>
        <strong>{props.publicSignupEnabled ? "账号创建已开放" : "仅限已分配账号登录"}</strong>
        <p>
          {props.publicSignupEnabled
            ? "填写邮箱和至少 8 位密码即可创建账号，创建成功后自动进入项目工作台。"
            : "如你已经购买或正在接入项目，请使用负责人分配的账号登录。"}
        </p>
      </div>
      {props.publicSignupEnabled ? (
        <form onSubmit={props.onPublicSignup} className="account-signup-form">
          <div>
            <span>创建账号</span>
            <strong>新用户注册</strong>
            <p>密码至少 8 位。创建成功后会自动进入项目工作台。</p>
          </div>
          <label className="account-field">
            <span>注册邮箱</span>
            <input
              type="email"
              value={props.signupEmail}
              onChange={(event) => props.setSignupEmail(event.target.value)}
              placeholder="new@example.com"
              autoComplete="email"
            />
          </label>
          <label className="account-field">
            <span>注册密码</span>
            <input
              type="password"
              value={props.signupPassword}
              onChange={(event) => props.setSignupPassword(event.target.value)}
              placeholder="至少 8 位密码"
              autoComplete="new-password"
            />
          </label>
          <button type="submit" disabled={props.disabled || !props.signupEmail || props.signupPassword.length < 8}>
            <span>创建账号</span>
            <FolderPlus size={16} />
          </button>
        </form>
      ) : null}
      {props.isInternalOperator ? (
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

function formatNumber(value: number): string {
  if (value >= 1000000) {
    return (value / 1000000).toFixed(1) + 'M';
  }
  if (value >= 1000) {
    return (value / 1000).toFixed(1) + 'K';
  }
  return value.toString();
}
