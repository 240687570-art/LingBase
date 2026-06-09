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

export function AuthPanel(props: {
  email: string;
  password: string;
  resetToken: string;
  verificationToken: string;
  newPassword: string;
  phoneNumber: string;
  phoneCode: string;
  setEmail: (value: string) => void;
  setPassword: (value: string) => void;
  setResetToken: (value: string) => void;
  setVerificationToken: (value: string) => void;
  setNewPassword: (value: string) => void;
  setPhoneNumber: (value: string) => void;
  setPhoneCode: (value: string) => void;
  authConfig: ProjectAuthConfig | null;
  auditLogs: AuthAuditLog[];
  emailPasswordEnabled: boolean;
  signUpEnabled: boolean;
  sessionTtlSeconds: number;
  maxActiveSessionsPerUser: number;
  setEmailPasswordEnabled: (value: boolean) => void;
  setSignUpEnabled: (value: boolean) => void;
  setSessionTtlSeconds: (value: number) => void;
  setMaxActiveSessionsPerUser: (value: number) => void;
  users: AuthUser[];
  session: AuthSession | null;
  handleSignUp: (event: FormEvent<HTMLFormElement>) => void;
  handleSignIn: () => void;
  handleRequestPhoneCode: () => void;
  handleConfirmPhoneCode: () => void;
  handleRefreshSession: () => void;
  handleRequestPasswordReset: () => void;
  handleConfirmPasswordReset: () => void;
  handleRequestEmailVerification: () => void;
  handleConfirmEmailVerification: () => void;
  handleSaveAuthConfig: (event: FormEvent<HTMLFormElement>) => void;
  handleUpdateAuthUser: (user: AuthUser) => void;
  refreshAuthAuditLogs: () => void;
  refreshAuthConfigData: () => void;
  hasProject: boolean;
  hasRuntimeKey: boolean;
  setActivePanel: (panel: Panel) => void;
  disabled: boolean;
}) {
  const authDisabled = props.disabled || !props.hasProject;
  const configDisabled = props.disabled || !props.hasProject || !props.hasRuntimeKey;

  return (
    <section className="grid">
      <div className="panel">
        <div className="panel-heading">
          <div>
            <p>Auth playground</p>
            <h2>Test User</h2>
          </div>
          <Shield size={20} />
        </div>
        <form onSubmit={props.handleSignUp} className="stack">
          <input value={props.email} onChange={(event) => props.setEmail(event.target.value)} />
          <input value={props.password} onChange={(event) => props.setPassword(event.target.value)} />
          <div className="button-row">
            <button type="submit" disabled={authDisabled}>Sign up</button>
            <button type="button" disabled={authDisabled} onClick={props.handleSignIn}>Sign in</button>
            <button type="button" disabled={authDisabled || !props.session} onClick={props.handleRefreshSession}>Refresh</button>
          </div>
        </form>
        {!props.hasProject ? (
          <EmptyState
            text="先创建或选择项目，再测试用户认证。认证用于邮箱登录、短信验证码、密码重置和用户状态管理。"
            actionLabel="去创建项目"
            onAction={() => props.setActivePanel("quickstart")}
            disabled={props.disabled}
          />
        ) : null}
        {props.session ? <code className="inline-code">{props.session.accessToken.slice(0, 48)}...</code> : null}
      </div>
      <div className="panel">
        <div className="panel-heading">
          <div>
            <p>Phone OTP</p>
            <h2>SMS Sign In</h2>
          </div>
        </div>
        <div className="stack">
          <input value={props.phoneNumber} onChange={(event) => props.setPhoneNumber(event.target.value)} placeholder="Phone number" />
          <input value={props.phoneCode} onChange={(event) => props.setPhoneCode(event.target.value)} placeholder="SMS code" />
          <div className="button-row">
            <button type="button" disabled={authDisabled} onClick={props.handleRequestPhoneCode}>Send code</button>
            <button type="button" disabled={authDisabled || !props.phoneCode} onClick={props.handleConfirmPhoneCode}>Confirm code</button>
          </div>
          <p className="muted">Production sends via Tencent Cloud SMS; local mode can return the code directly.</p>
        </div>
      </div>
      <div className="panel">
        <div className="panel-heading">
          <div>
            <p>Provider config</p>
            <h2>Email Password</h2>
          </div>
        </div>
        <form onSubmit={props.handleSaveAuthConfig} className="stack">
          <label className="toggle-row">
            <input
              type="checkbox"
              checked={props.emailPasswordEnabled}
              onChange={(event) => props.setEmailPasswordEnabled(event.target.checked)}
            />
            <span>Email/password enabled</span>
          </label>
          <label className="toggle-row">
            <input
              type="checkbox"
              checked={props.signUpEnabled}
              onChange={(event) => props.setSignUpEnabled(event.target.checked)}
            />
            <span>Sign up enabled</span>
          </label>
          <input
            type="number"
            min={300}
            max={60 * 60 * 24 * 30}
            value={props.sessionTtlSeconds}
            onChange={(event) => props.setSessionTtlSeconds(Number(event.target.value))}
          />
          <input
            type="number"
            min={1}
            max={20}
            value={props.maxActiveSessionsPerUser}
            onChange={(event) => props.setMaxActiveSessionsPerUser(Number(event.target.value))}
          />
          <div className="button-row">
            <button type="button" disabled={configDisabled} onClick={props.refreshAuthConfigData}>Load config</button>
            <button type="submit" disabled={configDisabled}>Save config</button>
          </div>
          <p className="muted">
            {props.authConfig ? `Updated ${new Date(props.authConfig.updatedAt).toLocaleString()}` : "Load config after verifying a project API key."}
          </p>
        </form>
      </div>
      <div className="panel">
        <div className="panel-heading">
          <div>
            <p>Recovery</p>
            <h2>Password Reset</h2>
          </div>
        </div>
        <div className="stack">
          <input value={props.resetToken} onChange={(event) => props.setResetToken(event.target.value)} placeholder="Reset token" />
          <input value={props.newPassword} onChange={(event) => props.setNewPassword(event.target.value)} placeholder="New password" />
          <div className="button-row">
            <button type="button" disabled={authDisabled} onClick={props.handleRequestPasswordReset}>Request reset</button>
            <button type="button" disabled={authDisabled || !props.resetToken} onClick={props.handleConfirmPasswordReset}>Confirm reset</button>
          </div>
          <p className="muted">V0 returns reset tokens directly for local testing only.</p>
        </div>
      </div>
      <div className="panel">
        <div className="panel-heading">
          <div>
            <p>Verification</p>
            <h2>Email Verify</h2>
          </div>
        </div>
        <div className="stack">
          <input value={props.verificationToken} onChange={(event) => props.setVerificationToken(event.target.value)} placeholder="Verification token" />
          <div className="button-row">
            <button type="button" disabled={authDisabled} onClick={props.handleRequestEmailVerification}>Request verify</button>
            <button type="button" disabled={authDisabled || !props.verificationToken} onClick={props.handleConfirmEmailVerification}>Confirm verify</button>
          </div>
          <p className="muted">V0 returns verification tokens directly for local testing only.</p>
        </div>
      </div>
      <div className="panel">
        <div className="panel-heading">
          <div>
            <p>Users</p>
            <h2>{props.users.length} user(s)</h2>
          </div>
        </div>
        <div className="stack">
          {props.users.length === 0 ? (
            <EmptyState
              text="还没有测试用户。"
              hint="先用左侧表单注册一个邮箱用户，或请求短信验证码完成手机号登录。"
              actionLabel="注册第一个用户"
              onAction={() => document.querySelector<HTMLInputElement>('input[placeholder="Email"]')?.focus()}
              disabled={props.disabled}
            />
          ) : null}
          {props.users.map((user) => (
            <article key={user.id} className="project-item">
              <div>
                <strong>{user.phoneNumber ?? user.email}</strong>
                <span>{user.phoneVerifiedAt ? "phone verified" : user.emailVerifiedAt ? "email verified" : "unverified"} · {user.id}</span>
              </div>
              <div className="item-actions">
                <em>{user.status}</em>
                <button
                  type="button"
                  disabled={configDisabled}
                  onClick={() => props.handleUpdateAuthUser(user)}
                >
                  {user.status === "active" ? "Disable" : "Enable"}
                </button>
              </div>
            </article>
          ))}
        </div>
      </div>
      <div className="panel">
        <div className="panel-heading">
          <div>
            <p>Audit</p>
            <h2>{props.auditLogs.length} event(s)</h2>
          </div>
        </div>
        <div className="stack">
          <button type="button" disabled={configDisabled} onClick={props.refreshAuthAuditLogs}>Refresh audit logs</button>
          {props.auditLogs.length === 0 ? (
            <EmptyState
              text="还没有认证审计记录。"
              hint="用户注册、登录、刷新会话、修改状态后会出现在这里，用于安全审计和问题排查。"
            />
          ) : null}
          {props.auditLogs.map((log) => (
            <article key={log.id} className="project-item">
              <div>
                <strong>{log.action}</strong>
                <span>{new Date(log.createdAt).toLocaleString()}</span>
              </div>
              <em>{log.actorType}</em>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
