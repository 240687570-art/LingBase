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

export function ProjectOverviewPanel(props: {
  selectedProject: LingBaseProject | undefined;
  status: string;
  runtimeStatus: RuntimeStatusResponse | null;
  automationStatus: AutomationStatusResponse | null;
  quickstartItems: QuickstartItem[];
  tables: AppTable[];
  authUsers: AuthUser[];
  buckets: StorageBucket[];
  apiKeys: ProjectApiKey[];
  newApiKey: CreatedProjectApiKey | null;
  billingOrders: BillingOrder[];
  isInternalOperator: boolean;
  setActivePanel: (panel: Panel) => void;
  projectName: string;
  setProjectName: (value: string) => void;
  handleCreateProject: (event: FormEvent<HTMLFormElement>) => void;
  projectCount: number;
  freeProjectLimit: number;
  firstRunGuideDismissed: boolean;
  onDismissFirstRunGuide: () => void;
  copyText: (value: string) => Promise<void>;
  disabled: boolean;
}) {
  const nextStep = props.quickstartItems.find((item) => !item.done);
  const projectId = props.selectedProject?.id ?? "";
  const paidOrders = props.billingOrders.filter((order) => order.status === "paid").length;
  const completedCount = props.quickstartItems.filter((item) => item.done).length;
  const progressPercent = Math.round((completedCount / Math.max(props.quickstartItems.length, 1)) * 100);
  const nextActionPanel = nextStep?.panel ?? "apiDocs";

  return (
    <section className="project-overview">
      <div className="overview-header panel">
        <div>
          <p>项目控制台</p>
          <h2>{props.selectedProject?.name ?? "创建第一个可交付项目"}</h2>
          <span>
            {props.selectedProject
              ? "先看状态，再做下一步。Basevora 会把项目、功能、验证和交付路径压缩成清晰的工作流。"
              : "先建项目，再接入登录、数据、文件、AI 和收款。每一步都能看到是否可用和下一步动作。"}
          </span>
        </div>
        <div className="overview-actions">
          <button type="button" disabled={props.disabled} onClick={() => props.setActivePanel(nextActionPanel)}>
            继续上线路径
            <ArrowRight size={17} />
          </button>
          <button type="button" className="secondary" disabled={props.disabled || !projectId} onClick={() => void props.copyText(projectId)}>
            复制项目 ID
          </button>
        </div>
      </div>

      {!props.selectedProject ? (
        <section className="first-run-panel first-project-panel">
          <div>
            <p>第一步</p>
            <h2>创建第一个项目</h2>
            <span>
              只要填一个产品名字就可以开始。创建后会自动生成服务端密钥，后面的登录、数据、文件、AI 和收款都会跟着这个项目走。
            </span>
          </div>
          <div className="first-run-actions">
            <form onSubmit={props.handleCreateProject} className="first-project-form">
              <input
                aria-label="第一个项目名称"
                value={props.projectName}
                onChange={(event) => props.setProjectName(event.target.value)}
                placeholder="例如：门店会员小程序"
              />
              <button type="submit" disabled={props.disabled || !props.projectName.trim()}>
                创建项目
                <ArrowRight size={17} />
              </button>
            </form>
            <div className="first-project-meta">
              <span>免费账号项目额度：{Math.min(props.projectCount, props.freeProjectLimit)} / {props.freeProjectLimit}</span>
              <button type="button" className="secondary" disabled={props.disabled} onClick={() => props.setActivePanel("guide")}>
                看完整教程
              </button>
            </div>
          </div>
        </section>
      ) : null}

      {props.selectedProject && !props.firstRunGuideDismissed ? (
        <section className={nextStep ? "activation-coach panel" : "activation-coach panel complete"}>
          <div className="activation-copy">
            <p>新手上线路径</p>
            <h2>{nextStep ? `继续：${nextStep.label}` : "第一条项目链路已完成"}</h2>
            <span>{nextStep?.detail ?? "现在可以复制接入代码，或进入收款生成首个商用付款链接。"}</span>
          </div>
          <div className="activation-side">
            <div className="activation-progress" aria-label={`激活进度 ${progressPercent}%`}>
              <span style={{ width: `${progressPercent}%` }} />
            </div>
            <strong>{completedCount}/{props.quickstartItems.length} 完成</strong>
            <div className="activation-actions">
              <button type="button" disabled={props.disabled} onClick={() => props.setActivePanel(nextActionPanel)}>
                {nextStep?.action ?? "复制接入代码"}
                <ArrowRight size={17} />
              </button>
              <button type="button" className="secondary" disabled={props.disabled} onClick={props.onDismissFirstRunGuide}>
                稍后再说
              </button>
            </div>
          </div>
        </section>
      ) : null}

      <BeginnerLaunchPanel
        selectedProject={props.selectedProject}
        hasApiKey={props.apiKeys.length > 0 || Boolean(props.newApiKey)}
        hasBusinessFeature={props.tables.length > 0 || props.authUsers.length > 0 || props.buckets.length > 0 || props.billingOrders.length > 0}
        nextStep={nextStep}
        nextActionPanel={nextActionPanel}
        completedCount={completedCount}
        totalCount={props.quickstartItems.length}
        runtimeStatus={props.runtimeStatus}
        setActivePanel={props.setActivePanel}
        disabled={props.disabled}
      />

      {props.newApiKey ? (
        <section className="overview-secret panel">
          <div>
            <p>服务端密钥</p>
            <h2>默认项目密钥已生成</h2>
            <span>原始密钥只显示一次。请复制到你的服务端环境变量，不要放到前端页面或公开仓库。</span>
          </div>
          <code>{props.newApiKey.rawKey}</code>
          <button type="button" disabled={props.disabled} onClick={() => void props.copyText(props.newApiKey!.rawKey)}>
            复制密钥
          </button>
        </section>
      ) : null}

      <section className="goal-router" aria-label="业务目标入口">
        <div className="goal-router-heading">
          <div>
            <p>先选上线目标</p>
            <h2>你想先做哪一个功能？</h2>
          </div>
          <span>{props.selectedProject ? "不用找菜单，直接按目标进入对应页面。" : "还没有项目时，系统会先带你创建项目，再继续配置功能。"}</span>
        </div>
        <div className="goal-grid">
          {userGoalCards.map((goal) => (
            <article key={goal.title} className="goal-card">
              <goal.icon size={20} />
              <div>
                <strong>{goal.title}</strong>
                <span>{goal.outcome}</span>
                <em>{goal.plainStep}</em>
              </div>
              <button
                type="button"
                disabled={props.disabled}
                onClick={() => props.setActivePanel(goalCanStartWithoutProject(goal.panel) || props.selectedProject ? goal.panel : "quickstart")}
              >
                {goalCanStartWithoutProject(goal.panel) || props.selectedProject ? goal.action : "先创建项目"}
                <ArrowRight size={15} />
              </button>
            </article>
          ))}
        </div>
      </section>

      <div className="overview-metrics">
        <MetricTile label="服务" value={props.runtimeStatus ? "在线" : "检查中"} detail={props.status} />
        <MetricTile label="密钥" value={`${props.apiKeys.length}`} detail={props.apiKeys[0]?.prefix ?? "还没有项目密钥"} />
        <MetricTile label="数据" value={`${props.tables.length}`} detail="业务数据表" />
        <MetricTile label="登录" value={`${props.authUsers.length}`} detail="测试用户" />
        <MetricTile label="文件" value={`${props.buckets.length}`} detail="文件空间" />
        <MetricTile label="收款" value={`${paidOrders}/${props.billingOrders.length}`} detail="已支付 / 总订单" />
      </div>

      <div className="overview-grid">
        <section className="panel">
          <div className="panel-heading">
            <div>
              <p>上线进度</p>
              <h2>照着做就能交付</h2>
            </div>
            <button type="button" className="text-button" disabled={props.disabled} onClick={() => props.setActivePanel("guide")}>
              打开教程
            </button>
          </div>
          <div className="overview-checklist">
            {props.quickstartItems.map((item, index) => (
              <article key={item.label} className={item.done ? "overview-check done" : "overview-check"}>
                <CheckCircle2 size={17} />
                <div>
                  <strong>{index + 1}. {item.label}</strong>
                  <span>{item.detail}</span>
                </div>
                {!item.done ? (
                  <button type="button" disabled={props.disabled} onClick={() => props.setActivePanel(item.panel)}>
                    {item.action}
                  </button>
                ) : null}
              </article>
            ))}
          </div>
        </section>

        <section className="panel">
          <div className="panel-heading">
            <div>
              <p>当前要做</p>
              <h2>{nextStep ? `下一步：${nextStep.label}` : "项目基础流程已跑通"}</h2>
            </div>
            <ArrowRight size={20} />
          </div>
          <p className="overview-next-copy">
            {nextStep?.detail ?? "现在可以进入接入代码复制示例，或在收款里生成首批商用付款链接。"}
          </p>
          <div className="overview-action-list">
            <button type="button" disabled={props.disabled} onClick={() => props.setActivePanel(nextActionPanel)}>继续下一步</button>
            <button type="button" disabled={props.disabled} onClick={() => props.setActivePanel("apiDocs")}>查看接入代码</button>
            <button type="button" disabled={props.disabled} onClick={() => props.setActivePanel("settings")}>打开设置</button>
          </div>
        </section>
      </div>

      <div className="overview-system-grid">
        {[
          ["AI 中转", props.runtimeStatus?.aiRelay.configured ? "已配置" : "待配置", props.runtimeStatus?.aiRelay.provider ?? "none"],
          ["短信", props.runtimeStatus?.sms.configured ? "已配置" : "待配置", props.runtimeStatus?.sms.provider ?? "none"],
          ["邮件", props.runtimeStatus?.auth.smtpConfigured ? "已配置" : "待配置", props.runtimeStatus?.auth.deliveryProvider ?? "none"],
          ["支付宝", props.runtimeStatus?.billing.alipayConfigured ? "已配置" : "待配置", "付款链接"],
          ...(props.isInternalOperator ? [
            ["控制面", props.runtimeStatus?.controlPlane.tokenConfigured ? "已保护" : "待保护", "admin"],
            ["上线提醒", `${props.runtimeStatus?.warnings.length ?? 0}`, props.automationStatus?.mode ?? "local"]
          ] : [])
        ].map(([label, value, detail]) => (
          <article key={label} className="overview-system-item">
            <span>{label}</span>
            <strong>{value}</strong>
            <em>{detail}</em>
          </article>
        ))}
      </div>
    </section>
  );
}
