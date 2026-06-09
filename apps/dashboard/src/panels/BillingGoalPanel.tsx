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

export function BillingGoalPanel(props: {
  packages: BillingPackage[];
  orders: BillingOrder[];
  latestCheckout: BillingCheckout | null;
  runtimeStatus: RuntimeStatusResponse | null;
  isSignedIn: boolean;
  selectedPackageId: string;
  setSelectedPackageId: (value: string) => void;
  onCreateCheckout: (packageId: string, provider: BillingPaymentProvider, options?: BillingCheckoutOptions) => void;
  onRefreshOrders: () => void;
  setActivePanel: (panel: Panel) => void;
  copyText: (value: string) => Promise<void>;
  disabled: boolean;
}) {
  const alipayReady = Boolean(props.runtimeStatus?.billing.alipayConfigured);
  const wechatReady = Boolean(props.runtimeStatus?.billing.wechatPayConfigured);
  const billingReady = alipayReady || wechatReady;
  const selectedPackage =
    props.packages.find((billingPackage) => billingPackage.id === props.selectedPackageId) ??
    props.packages.find((billingPackage) => billingPackage.id === "team_trial_30d") ??
    props.packages[0];
  const checkoutPackage = props.packages.find(
    (billingPackage) => billingPackage.id === props.latestCheckout?.order.packageId
  );
  const handoffPackage = checkoutPackage ?? selectedPackage;
  const selectedProvider: BillingPaymentProvider = alipayReady ? "alipay" : "wechat";
  const selectedProviderLabel = selectedProvider === "alipay" ? "支付宝" : "微信支付";
  const latestPaymentUrl = props.latestCheckout?.payment.paymentUrl ?? props.latestCheckout?.payment.codeUrl ?? "";
  const canOpenPaymentPage = Boolean(props.latestCheckout?.payment.paymentUrl);
  const canCreateCheckout = Boolean(props.isSignedIn && selectedPackage && billingReady);
  const orderStatusLabel: Record<BillingOrder["status"], string> = {
    pending: "待支付",
    paid: "已支付",
    closed: "已关闭",
    failed: "失败"
  };
  const latestStatus = props.latestCheckout ? orderStatusLabel[props.latestCheckout.order.status] : "待生成";
  const handoffAmount = props.latestCheckout?.order.amountCents ?? handoffPackage?.amountCents;
  const paymentMessage = [
    "我这边已经生成 Basevora 商用付款链接。",
    "",
    `套餐：${handoffPackage?.name ?? "团队商用版"}`,
    `金额：${typeof handoffAmount === "number" ? formatCny(handoffAmount) : "待确认"}`,
    `付款链接：${latestPaymentUrl || "待生成"}`,
    "",
    "付款完成后，我们安排一次 30 分钟启动会，确认商用目标、负责人、接入边界和第一周任务。"
  ].join("\n");
  const kickoffChecklist = [
    "Basevora 商用启动清单",
    "",
    "1. 确认商用目标和成功指标",
    "2. 确认客户侧负责人和 Basevora 负责人",
    "3. 确认第一周要接入的项目、账号和服务端凭证",
    "4. 确认支付、短信、邮件、存储、AI 中转等配置边界",
    "5. 确认不包含范围、回滚方式和每周复盘时间"
  ].join("\n");
  const scopeBrief = [
    "Basevora 30 天商用交付范围",
    "",
    "客户：",
    "项目：",
    `套餐：${handoffPackage?.name ?? "待选择"}`,
    `金额：${typeof handoffAmount === "number" ? formatCny(handoffAmount) : "待确认"}`,
    "",
    "本轮目标：",
    "- ",
    "",
    "本轮范围：",
    "- ",
    "",
    "验收指标：",
    "- ",
    "",
    "启动条件：客户完成付款后安排启动会。"
  ].join("\n");
  const steps = [
    {
      label: "1",
      title: "登录平台账号",
      done: props.isSignedIn,
      detail: props.isSignedIn ? "平台账号已登录，可以生成订单。" : "先登录或注册平台账号，订单会归属到这个账号。",
      action: "去登录",
      onAction: () => props.setActivePanel("overview"),
      disabled: props.disabled
    },
    {
      label: "2",
      title: "确认支付通道",
      done: billingReady,
      detail: billingReady ? `${selectedProviderLabel}通道可用，可以生成商用付款链接。` : "上线前需要至少配置一个支付通道。",
      action: "看配置",
      onAction: () => props.setActivePanel("settings"),
      disabled: props.disabled
    },
    {
      label: "3",
      title: "选择商用套餐",
      done: Boolean(selectedPackage),
      detail: selectedPackage ? `${selectedPackage.name}，${formatCny(selectedPackage.amountCents)}。` : "等待 API 返回可售套餐。",
      action: "看套餐",
      onAction: () => props.setActivePanel("billing"),
      disabled: props.disabled
    },
    {
      label: "4",
      title: "生成付款链接",
      done: Boolean(latestPaymentUrl),
      detail: latestPaymentUrl ? `订单已生成，状态：${latestStatus}。` : "点击生成后，付款链接和订单号会留在当前页。",
      action: "生成链接",
      onAction: () => {
        if (selectedPackage) {
          props.onCreateCheckout(selectedPackage.id, selectedProvider, { openPaymentPage: false });
        }
      },
      disabled: props.disabled || !canCreateCheckout
    },
    {
      label: "5",
      title: "复制给客户",
      done: Boolean(latestPaymentUrl),
      detail: latestPaymentUrl ? "付款话术已带上套餐、金额和链接。" : "生成链接后，再复制付款说明发给客户。",
      action: "复制话术",
      onAction: () => void props.copyText(paymentMessage),
      disabled: props.disabled || !latestPaymentUrl
    }
  ];
  const completedCount = steps.filter((step) => step.done).length;
  const progressPercent = Math.round((completedCount / steps.length) * 100);
  const nextStep = steps.find((step) => !step.done);

  return (
    <section className="billing-goal">
      <div className="billing-goal-hero panel">
        <div>
          <p>Commercial checkout</p>
          <h2>开始商用收款</h2>
          <span>
            目标不是先研究账单系统，而是完成一条能发给客户的收款链路：选套餐、生成付款链接、复制话术，再进入启动会。
          </span>
        </div>
        <div className="billing-goal-progress">
          <div className="activation-progress" aria-label={`收款任务进度 ${progressPercent}%`}>
            <span style={{ width: `${progressPercent}%` }} />
          </div>
          <strong>{completedCount}/{steps.length} 完成</strong>
          <button
            type="button"
            disabled={nextStep?.disabled ?? props.disabled}
            onClick={nextStep?.onAction ?? (() => props.setActivePanel("billing"))}
          >
            {nextStep?.action ?? "打开收款"}
            <ArrowRight size={15} />
          </button>
        </div>
      </div>

      <div className="task-step-list billing-step-list">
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

      <div className="billing-goal-grid">
        <section className="panel">
          <div className="panel-heading">
            <div>
              <p>Package</p>
              <h2>选择要收款的套餐</h2>
            </div>
            <CreditCard size={20} />
          </div>
          <div className="billing-status-row">
            <span className={props.isSignedIn ? "status-pill ready" : "status-pill pending"}>
              平台账号 {props.isSignedIn ? "已登录" : "待登录"}
            </span>
            <span className={alipayReady ? "status-pill ready" : "status-pill pending"}>
              支付宝 {alipayReady ? "可用" : "未配置"}
            </span>
            <span className={wechatReady ? "status-pill ready" : "status-pill pending"}>
              微信支付 {wechatReady ? "可用" : "待启用"}
            </span>
          </div>
          <div className="billing-goal-form">
            <label>
              <span>商用套餐</span>
              <select
                value={selectedPackage?.id ?? ""}
                disabled={props.disabled || props.packages.length === 0}
                onChange={(event) => props.setSelectedPackageId(event.target.value)}
              >
                {props.packages.length === 0 ? <option value="">等待套餐加载</option> : null}
                {props.packages.map((billingPackage) => (
                  <option key={billingPackage.id} value={billingPackage.id}>
                    {billingPackage.name} · {formatCny(billingPackage.amountCents)}
                  </option>
                ))}
              </select>
            </label>
            {selectedPackage ? (
              <article className="billing-goal-package">
                <span>推荐先跑 30 天商用交付</span>
                <strong>{selectedPackage.name} · {formatCny(selectedPackage.amountCents)}</strong>
                <p>{selectedPackage.description}</p>
              </article>
            ) : (
              <EmptyState text="正在等待 API 返回可售套餐。" />
            )}
            <div className="billing-action-row">
              <button type="button" disabled={props.disabled || !canCreateCheckout} onClick={steps[3]!.onAction}>
                生成{selectedProviderLabel}链接
              </button>
              <button type="button" disabled={props.disabled || !props.isSignedIn} onClick={props.onRefreshOrders}>
                刷新订单
              </button>
            </div>
          </div>
          {!props.isSignedIn ? (
            <EmptyState
              text="先登录平台账号，再生成付款链接。"
              actionLabel="回到首页登录"
              onAction={() => props.setActivePanel("overview")}
              disabled={props.disabled}
            />
          ) : null}
          {props.isSignedIn && !billingReady ? (
            <EmptyState
              text="支付通道还未配置。上线商用前需要补齐支付宝或微信支付配置。"
              actionLabel="查看项目设置"
              onAction={() => props.setActivePanel("settings")}
              disabled={props.disabled}
            />
          ) : null}
        </section>

        <section className="panel billing-goal-result">
          <div className="panel-heading">
            <div>
              <p>Checkout</p>
              <h2>{latestPaymentUrl ? "付款链接已生成" : "等待生成付款链接"}</h2>
            </div>
            <Activity size={20} />
          </div>
          {props.latestCheckout ? (
            <div className="billing-result-card ready">
              <CheckCircle2 size={18} />
              <div>
                <strong>{formatCny(props.latestCheckout.order.amountCents)} · {latestStatus}</strong>
                <span>{props.latestCheckout.order.provider === "alipay" ? "支付宝" : "微信支付"}订单号：{props.latestCheckout.order.outTradeNo}</span>
              </div>
            </div>
          ) : (
            <EmptyState text="点击生成链接后，订单号、付款链接和复制话术会显示在这里。" />
          )}
          <div className="billing-payment-output">
            <span>付款链接</span>
            <code>{latestPaymentUrl || "还没有付款链接。"}</code>
          </div>
          <div className="billing-action-row">
            <button type="button" disabled={props.disabled || !latestPaymentUrl} onClick={() => void props.copyText(latestPaymentUrl)}>
              复制链接
            </button>
            <button
              type="button"
              disabled={props.disabled || !canOpenPaymentPage}
              onClick={() => window.open(props.latestCheckout?.payment.paymentUrl, "_blank", "noopener,noreferrer")}
            >
              <ExternalLink size={15} />
              打开支付页
            </button>
          </div>
          <div className="billing-goal-order-list">
            {props.orders.slice(0, 3).map((order) => (
              <article key={order.id}>
                <strong>{formatCny(order.amountCents)}</strong>
                <span>{order.provider === "alipay" ? "支付宝" : "微信支付"} · {orderStatusLabel[order.status]}</span>
                <code>{order.outTradeNo}</code>
              </article>
            ))}
          </div>
        </section>
      </div>

      <section className="panel billing-handoff">
        <div>
          <p>Ready to send</p>
          <h2>{latestPaymentUrl ? "可以把付款说明发给客户" : "先生成商用付款链接"}</h2>
          <span>
            交接时只发客户能理解的三件事：套餐和金额、付款链接、付款后启动会。内部范围和验收指标单独沉淀，避免口头承诺失控。
          </span>
        </div>
        <div className="billing-handoff-list">
          <span>{handoffPackage ? `套餐：${handoffPackage.name}` : "套餐待选择"}</span>
          <span>{typeof handoffAmount === "number" ? `金额：${formatCny(handoffAmount)}` : "金额待确认"}</span>
          <span>{billingReady ? `通道：${selectedProviderLabel}` : "支付通道待配置"}</span>
          <span>{props.latestCheckout ? `订单：${latestStatus}` : "订单待生成"}</span>
        </div>
        <div className="billing-copy-card">
          <div className="template-sdk-heading">
            <strong>客户付款话术</strong>
            <button type="button" disabled={props.disabled} onClick={() => void props.copyText(paymentMessage)}>
              <Copy size={14} />
              复制
            </button>
          </div>
          <pre>{paymentMessage}</pre>
        </div>
        <div className="billing-copy-card">
          <div className="template-sdk-heading">
            <strong>启动和范围</strong>
            <button type="button" disabled={props.disabled} onClick={() => void props.copyText(`${scopeBrief}\n\n${kickoffChecklist}`)}>
              <Copy size={14} />
              复制
            </button>
          </div>
          <pre>{scopeBrief}</pre>
        </div>
      </section>
    </section>
  );
}
