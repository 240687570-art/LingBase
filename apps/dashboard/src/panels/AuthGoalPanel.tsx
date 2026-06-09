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

export function AuthGoalPanel(props: {
  selectedProject: LingBaseProject | undefined;
  hasRuntimeKey: boolean;
  email: string;
  password: string;
  phoneNumber: string;
  phoneCode: string;
  setEmail: (value: string) => void;
  setPassword: (value: string) => void;
  setPhoneNumber: (value: string) => void;
  setPhoneCode: (value: string) => void;
  users: AuthUser[];
  session: AuthSession | null;
  handleSignUp: (event: FormEvent<HTMLFormElement>) => void;
  handleSignIn: () => void;
  handleRequestPhoneCode: () => void;
  handleConfirmPhoneCode: () => void;
  setActivePanel: (panel: Panel) => void;
  disabled: boolean;
}) {
  const hasProject = Boolean(props.selectedProject);
  const hasUser = props.users.length > 0;
  const hasSignedIn = Boolean(props.session);
  const hasPhoneVerifiedUser = props.users.some((user) => Boolean(user.phoneVerifiedAt));
  const steps = [
    {
      label: "1",
      title: "准备项目",
      done: hasProject,
      detail: hasProject ? `当前项目：${props.selectedProject?.name}` : "先创建一个业务项目，登录能力会挂在这个项目下。",
      action: "创建项目",
      panel: "quickstart" as Panel
    },
    {
      label: "2",
      title: "验证服务端凭证",
      done: props.hasRuntimeKey,
      detail: props.hasRuntimeKey ? "服务端凭证已验证，可以安全调用认证接口。" : "创建或粘贴项目 API 密钥，并验证它能访问当前项目。",
      action: "验证凭证",
      panel: "keys" as Panel
    },
    {
      label: "3",
      title: "创建测试用户",
      done: hasUser,
      detail: hasUser ? `已创建 ${props.users.length} 个测试用户。` : "用邮箱和密码创建一个测试账号，确认注册流程可用。",
      action: "填写测试账号",
      panel: "authGoal" as Panel
    },
    {
      label: "4",
      title: "完成一次登录",
      done: hasSignedIn,
      detail: hasSignedIn ? "登录成功，已经拿到用户会话。" : "用同一个测试账号登录，确认前端可以进入用户态。",
      action: "登录测试",
      panel: "authGoal" as Panel
    }
  ];
  const completedCount = steps.filter((step) => step.done).length;
  const progressPercent = Math.round((completedCount / steps.length) * 100);
  const nextStep = steps.find((step) => !step.done);
  const canTestAuth = hasProject && props.hasRuntimeKey;

  return (
    <section className="auth-goal">
      <div className="auth-goal-hero panel">
        <div>
          <p>Login setup</p>
          <h2>让用户能注册登录</h2>
          <span>
            目标是跑通一个真实账号：创建测试用户，完成一次登录，再确认短信验证码是否需要纳入本轮交付。
          </span>
        </div>
        <div className="auth-goal-progress">
          <div className="activation-progress" aria-label={`登录任务进度 ${progressPercent}%`}>
            <span style={{ width: `${progressPercent}%` }} />
          </div>
          <strong>{completedCount}/{steps.length} 完成</strong>
          <button
            type="button"
            disabled={props.disabled}
            onClick={() => props.setActivePanel(nextStep?.panel ?? "auth")}
          >
            {nextStep?.action ?? "打开完整认证面板"}
            <ArrowRight size={15} />
          </button>
        </div>
      </div>

      <div className="task-step-list">
        {steps.map((step) => (
          <article key={step.title} className={step.done ? "task-step done" : "task-step"}>
            <div className="task-step-index">{step.done ? "✓" : step.label}</div>
            <div>
              <strong>{step.title}</strong>
              <span>{step.detail}</span>
            </div>
            {!step.done && step.panel !== "authGoal" ? (
              <button type="button" disabled={props.disabled} onClick={() => props.setActivePanel(step.panel)}>
                {step.action}
              </button>
            ) : null}
          </article>
        ))}
      </div>

      <div className="auth-goal-grid">
        <section className="panel">
          <div className="panel-heading">
            <div>
              <p>Email login</p>
              <h2>创建并登录测试用户</h2>
            </div>
            <Shield size={20} />
          </div>
          <form onSubmit={props.handleSignUp} className="stack">
            <input value={props.email} onChange={(event) => props.setEmail(event.target.value)} placeholder="测试邮箱" />
            <input value={props.password} onChange={(event) => props.setPassword(event.target.value)} placeholder="测试密码" />
            <div className="button-row">
              <button type="submit" disabled={props.disabled || !canTestAuth}>创建测试用户</button>
              <button type="button" disabled={props.disabled || !canTestAuth} onClick={props.handleSignIn}>登录测试</button>
              <button type="button" className="secondary" disabled={props.disabled} onClick={() => props.setActivePanel("auth")}>
                完整认证面板
              </button>
            </div>
          </form>
          {!hasProject ? (
            <EmptyState
              text="还没有项目。先创建项目，再回来测试注册登录。"
              actionLabel="去创建项目"
              onAction={() => props.setActivePanel("quickstart")}
              disabled={props.disabled}
            />
          ) : null}
          {hasProject && !props.hasRuntimeKey ? (
            <EmptyState
              text="项目已准备好。先验证服务端凭证，再创建测试用户。"
              actionLabel="验证凭证"
              onAction={() => props.setActivePanel("keys")}
              disabled={props.disabled}
            />
          ) : null}
          {props.session ? (
            <div className="auth-goal-result">
              <CheckCircle2 size={18} />
              <div>
                <strong>登录已跑通</strong>
                <span>会话已生成，可以把登录能力接到会员中心、客户门户或小程序。</span>
              </div>
            </div>
          ) : null}
        </section>

        <section className="panel">
          <div className="panel-heading">
            <div>
              <p>Phone login</p>
              <h2>短信验证码检查</h2>
            </div>
          </div>
          <div className="stack">
            <input value={props.phoneNumber} onChange={(event) => props.setPhoneNumber(event.target.value)} placeholder="手机号" />
            <input value={props.phoneCode} onChange={(event) => props.setPhoneCode(event.target.value)} placeholder="验证码" />
            <div className="button-row">
              <button type="button" disabled={props.disabled || !canTestAuth} onClick={props.handleRequestPhoneCode}>发送验证码</button>
              <button type="button" disabled={props.disabled || !canTestAuth || !props.phoneCode} onClick={props.handleConfirmPhoneCode}>确认验证码</button>
            </div>
            <p className="muted">
              首批用户如果只用邮箱登录，可以先不测短信。面向小程序或国内手机号场景时，建议在邀请前跑通一次。
            </p>
            {hasPhoneVerifiedUser ? (
              <div className="auth-goal-result">
                <CheckCircle2 size={18} />
                <div>
                  <strong>短信登录已验证</strong>
                  <span>手机号验证码路径可用于首批用户。</span>
                </div>
              </div>
            ) : null}
          </div>
        </section>
      </div>

      <section className="panel auth-handoff">
        <div>
          <p>Ready to hand off</p>
          <h2>{hasSignedIn ? "可以交给开发或客户测试" : "完成登录测试后再交付"}</h2>
          <span>
            交付时只需要告诉开发：项目 ID、后端保存的服务端凭证、采用邮箱还是短信登录、注册是否开放。
          </span>
        </div>
        <div className="auth-handoff-list">
          <span>{hasProject ? "项目已选" : "待创建项目"}</span>
          <span>{props.hasRuntimeKey ? "凭证已验证" : "待验证凭证"}</span>
          <span>{hasUser ? "测试用户已创建" : "待创建用户"}</span>
          <span>{hasSignedIn ? "登录已成功" : "待登录测试"}</span>
        </div>
      </section>
    </section>
  );
}
