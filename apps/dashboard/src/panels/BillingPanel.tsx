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

export function BillingPanel(props: {
  packages: BillingPackage[];
  orders: BillingOrder[];
  latestCheckout: BillingCheckout | null;
  runtimeStatus: RuntimeStatusResponse | null;
  aiUsageSummary: AiRelayUsageSummary | null;
  isSignedIn: boolean;
  onCreateCheckout: (packageId: string, provider: BillingPaymentProvider, options?: BillingCheckoutOptions) => void;
  onRefreshOrders: () => void;
  copyText: (value: string) => Promise<void>;
  disabled: boolean;
}) {
  const alipayReady = Boolean(props.runtimeStatus?.billing.alipayConfigured);
  const wechatReady = Boolean(props.runtimeStatus?.billing.wechatPayConfigured);
  const wechatCallbackReady = Boolean(props.runtimeStatus?.billing.wechatPayCallbackConfigured);
  const pilotScopeTemplate = [
    "Basevora 30 天商用交付范围",
    "",
    "客户：",
    "项目：",
    "负责人：",
    "商用周期：30 天",
    "商用金额：",
    "",
    "一、商用目标",
    "- ",
    "",
    "二、本轮范围",
    "- ",
    "",
    "三、不包含范围",
    "- ",
    "",
    "四、成功指标",
    "- ",
    "",
    "五、双方负责人",
    "- 客户侧：",
    "- Basevora：",
    "",
    "六、付款和启动",
    "- 付款方式：支付宝付款链接",
    "- 启动条件：付款完成后安排启动会",
    "- 启动会时间："
  ].join("\n");
  const paymentMessageTemplate = [
    "我这边先按我们确认的 30 天商用范围生成付款链接。",
    "",
    "付款完成后，我们约一次 30 分钟启动会，把商用目标、账号、数据边界、交付节奏和第一周任务确认下来。",
    "",
    "付款链接："
  ].join("\n");
  const kickoffChecklistTemplate = [
    "商用启动会清单",
    "",
    "1. 确认商用目标和成功指标",
    "2. 确认第一周要接入的项目",
    "3. 确认账号、域名、短信、邮件、OSS、AI 中转或支付的配置边界",
    "4. 确认不包含的能力",
    "5. 确认每周复盘时间",
    "6. 确认客户侧负责人和 Basevora 负责人",
    "7. 确认风险和回滚方式"
  ].join("\n");
  const weeklyReviewTemplate = [
    "Basevora 商用交付周复盘",
    "",
    "本周目标：",
    "已完成：",
    "阻塞：",
    "客户侧需要配合：",
    "Basevora 下周动作：",
    "是否影响商用成功指标："
  ].join("\n");
  const orderStatusLabel: Record<BillingOrder["status"], string> = {
    pending: "待支付",
    paid: "已支付",
    closed: "已关闭",
    failed: "失败"
  };

  return (
    <section className="billing-layout">
      <div className="panel billing-main">
        <div className="panel-heading">
          <div>
            <p>Commercial checkout</p>
            <h2>收款</h2>
          </div>
          <CreditCard size={20} />
        </div>

        <div className="billing-status-row">
          <span className={alipayReady ? "status-pill ready" : "status-pill"}>支付宝 {alipayReady ? "可用" : "未配置"}</span>
          <span className={wechatReady ? "status-pill ready" : "status-pill pending"}>微信支付 {wechatReady ? "可用" : "待启用"}</span>
          <span className={wechatCallbackReady ? "status-pill ready" : "status-pill pending"}>
            微信回调 {wechatCallbackReady ? "已启用" : "待验收"}
          </span>
          <span className={props.isSignedIn ? "status-pill ready" : "status-pill pending"}>
            平台账号 {props.isSignedIn ? "已登录" : "待登录"}
          </span>
        </div>

        {!props.isSignedIn ? <EmptyState text="先登录平台账号，再为客户生成付款链接和订单记录。" /> : null}
        {props.packages.length === 0 ? <EmptyState text="正在等待 API 返回可售套餐。" /> : null}

        <div className="billing-packages">
          {props.packages.map((billingPackage) => (
            <article key={billingPackage.id} className="billing-package">
              <div>
                <span>{billingPackage.id.includes("founder") ? "Founder delivery" : "Commercial delivery"}</span>
                <strong>{billingPackage.name}</strong>
                <p>{billingPackage.description}</p>
              </div>
              <div className="billing-price-row">
                <strong>{formatCny(billingPackage.amountCents)}</strong>
                <button
                  type="button"
                  disabled={props.disabled || !props.isSignedIn || !alipayReady}
                  onClick={() => props.onCreateCheckout(billingPackage.id, "alipay")}
                >
                  生成支付宝链接
                </button>
              </div>
            </article>
          ))}
        </div>

        {props.latestCheckout ? (
          <article className="billing-checkout">
            <div>
              <span>最新付款链接</span>
              <strong>{formatCny(props.latestCheckout.order.amountCents)} · {orderStatusLabel[props.latestCheckout.order.status]}</strong>
              <code>{props.latestCheckout.order.outTradeNo}</code>
            </div>
            <div className="button-row">
              {props.latestCheckout.payment.paymentUrl ? (
                <button
                  type="button"
                  disabled={props.disabled}
                  onClick={() => window.open(props.latestCheckout!.payment.paymentUrl, "_blank", "noopener,noreferrer")}
                >
                  <ExternalLink size={16} />
                  打开支付页
                </button>
              ) : null}
              <button
                type="button"
                className="secondary"
                disabled={props.disabled}
                onClick={() => void props.copyText(props.latestCheckout?.order.outTradeNo ?? "")}
              >
                复制订单号
              </button>
            </div>
          </article>
        ) : null}
      </div>

      <div className="panel billing-orders">
        <div className="panel-heading">
          <div>
            <p>Orders</p>
            <h2>最近订单</h2>
          </div>
          <button type="button" className="text-button" disabled={props.disabled || !props.isSignedIn} onClick={props.onRefreshOrders}>
            刷新
          </button>
        </div>

        {props.orders.length === 0 ? <EmptyState text="生成付款链接后，订单会出现在这里。" /> : null}
        <div className="billing-order-list">
          {props.orders.map((order) => (
            <article key={order.id} className="billing-order">
              <div>
                <strong>{formatCny(order.amountCents)}</strong>
                <span>{order.provider === "alipay" ? "支付宝" : "微信支付"} · {orderStatusLabel[order.status]}</span>
                <code>{order.outTradeNo}</code>
              </div>
              <em>{new Date(order.createdAt).toLocaleString("zh-CN")}</em>
            </article>
          ))}
        </div>
      </div>

      <div className="panel usage-stats-panel">
        <div className="panel-heading">
          <div>
            <p>Usage Stats</p>
            <h2>用量统计</h2>
          </div>
          <BarChart3 size={20} />
        </div>
        <div className="usage-grid">
          <article className="usage-card">
            <strong>AI 调用</strong>
            <span className="muted">本月 AI Relay 请求次数</span>
            <em className="usage-value">{props.aiUsageSummary?.requestCount ?? 0} 次</em>
          </article>
          <article className="usage-card">
            <strong>Token 用量</strong>
            <span className="muted">预估 Token 总数</span>
            <em className="usage-value">{formatNumber(props.aiUsageSummary?.totalTokensEstimate ?? 0)}</em>
          </article>
          <article className="usage-card">
            <strong>成功率</strong>
            <span className="muted">成功请求占比</span>
            <em className="usage-value">
              {props.aiUsageSummary?.requestCount
                ? Math.round(((props.aiUsageSummary.successCount / props.aiUsageSummary.requestCount) * 100)) + '%'
                : '0%'}
            </em>
          </article>
          <article className="usage-card">
            <strong>存储空间</strong>
            <span className="muted">待实现接</span>
            <em className="usage-value muted">即将上线</em>
          </article>
        </div>

        {/* 配额进度条 */}
        {(() => {
          const requestCount = props.aiUsageSummary?.requestCount ?? 0;
          const freeLimit = 1000; // 假设免费额度为1000次
          const usagePercent = Math.min((requestCount / freeLimit) * 100, 100);
          let barClass = 'quota-bar-fill';
          if (usagePercent >= 80) barClass += ' danger';
          else if (usagePercent >= 60) barClass += ' warning';

          return (
            <div className="quota-progress">
              <div className="quota-progress-header">
                <strong>AI 调用配额使用</strong>
                <span>{requestCount} / {freeLimit} 次</span>
              </div>
              <div className="quota-bar-container">
                <div className={barClass} style={{ width: `${usagePercent}%` }} />
              </div>
              <div className="quota-info">
                <span>已用 {usagePercent.toFixed(1)}%</span>
                <span>剩余 {freeLimit - requestCount} 次</span>
              </div>
            </div>
          );
        })()}

        {/* 成功率环形图 */}
        {(() => {
          const requestCount = props.aiUsageSummary?.requestCount ?? 0;
          const successCount = props.aiUsageSummary?.successCount ?? 0;
          const successRate = requestCount > 0 ? (successCount / requestCount) * 100 : 0;
          const failedRate = 100 - successRate;
          const circumference = 2 * Math.PI * 45; // r=45
          const successArc = (successRate / 100) * circumference;
          const failedArc = (failedRate / 100) * circumference;

          return (
            <div className="ring-chart-container">
              <div className="ring-chart">
                <svg width="120" height="120" viewBox="0 0 120 120">
                  <defs>
                    <linearGradient id="gradient-primary" x1="0%" y1="0%" x2="100%" y2="100%">
                      <stop offset="0%" stopColor="oklch(72% 0.18 155)" />
                      <stop offset="100%" stopColor="oklch(65% 0.16 165)" />
                    </linearGradient>
                  </defs>
                  <circle className="ring-chart-bg" cx="60" cy="60" r="45" />
                  <circle
                    className="ring-chart-fill"
                    cx="60"
                    cy="60"
                    r="45"
                    strokeDasharray={`${successArc} ${circumference}`}
                  />
                </svg>
                <div className="ring-chart-text">
                  <strong>{successRate.toFixed(1)}%</strong>
                  <span>成功率</span>
                </div>
              </div>
              <div className="ring-chart-legend">
                <div className="legend-item">
                  <div className="legend-color success" />
                  <span>成功: {successCount} 次 ({successRate.toFixed(1)}%)</span>
                </div>
                <div className="legend-item">
                  <div className="legend-color failed" />
                  <span>失败: {requestCount - successCount} 次 ({failedRate.toFixed(1)}%)</span>
                </div>
              </div>
            </div>
          );
        })()}

        <p className="muted" style={{ marginTop: '12px', fontSize: '13px' }}>
          提示：SMS、存储、数据库行数等用量统计正在开发中。
        </p>
      </div>

      <div className="panel pilot-close-panel">
        <div className="panel-heading">
          <div>
            <p>Commercial launch</p>
            <h2>团队商用成交助手</h2>
          </div>
          <ListChecks size={20} />
        </div>
        <div className="pilot-close-flow">
          {[
            ["筛选", "确认真实项目、负责人、交付痛点和 30 天目标。"],
            ["定范围", "只承诺本轮要跑通的后端、AI 中转、存储、短信或支付链路。"],
            ["收款", "在本页生成支付宝付款链接，付款后再启动交付。"],
            ["复盘", "每周记录完成项、阻塞和是否影响成功指标。"]
          ].map(([label, detail]) => (
            <article key={label}>
              <strong>{label}</strong>
              <span>{detail}</span>
            </article>
          ))}
        </div>
        <div className="pilot-close-actions">
          <button type="button" disabled={props.disabled} onClick={() => void props.copyText(pilotScopeTemplate)}>
            复制商用范围
          </button>
          <button type="button" disabled={props.disabled} onClick={() => void props.copyText(paymentMessageTemplate)}>
            复制付款话术
          </button>
          <button type="button" disabled={props.disabled} onClick={() => void props.copyText(kickoffChecklistTemplate)}>
            复制启动清单
          </button>
          <button type="button" disabled={props.disabled} onClick={() => void props.copyText(weeklyReviewTemplate)}>
            复制周复盘
          </button>
        </div>
      </div>
    </section>
  );
}
