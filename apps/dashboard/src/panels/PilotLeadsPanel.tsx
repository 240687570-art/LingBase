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

export function PilotLeadsPanel(props: {
  leads: PilotLead[];
  onRefresh: () => void;
  onUpdateLead: (leadId: string, input: { status?: PilotLeadStatus; score?: number; notes?: string }) => void;
  onPrepareOnboarding: (lead: PilotLead) => void;
  onOpenPanel: (panel: Panel) => void;
  copyText: (value: string) => Promise<void>;
  disabled: boolean;
}) {
  const [statusFilter, setStatusFilter] = useState<PilotLeadStatus | "all">("all");
  const [searchTerm, setSearchTerm] = useState("");
  const [expandedLeadId, setExpandedLeadId] = useState<string | null>(null);
  const statusLabel: Record<PilotLeadStatus, string> = {
    new: "新线索",
    qualified: "已筛选",
    contacted: "已联系",
    won: "已成交",
    lost: "暂不合适"
  };
  const statusCounts = props.leads.reduce<Record<PilotLeadStatus, number>>(
    (counts, lead) => {
      counts[lead.status] += 1;
      return counts;
    },
    { new: 0, qualified: 0, contacted: 0, won: 0, lost: 0 }
  );
  const activeLeads = props.leads.filter((lead) => !["won", "lost"].includes(lead.status));
  const qualifiedRate = props.leads.length === 0 ? 0 : Math.round(((statusCounts.qualified + statusCounts.contacted + statusCounts.won) / props.leads.length) * 100);
  const conversionRate = props.leads.length === 0 ? 0 : Math.round((statusCounts.won / props.leads.length) * 100);
  const filteredLeads = props.leads.filter((lead) => {
    const matchesStatus = statusFilter === "all" || lead.status === statusFilter;
    const query = searchTerm.trim().toLowerCase();
    const matchesSearch = !query || [
      lead.name,
      lead.company,
      lead.contact,
      lead.projectType,
      lead.currentStage,
      lead.mainPain,
      lead.notes
    ].filter(Boolean).some((value) => String(value).toLowerCase().includes(query));

    return matchesStatus && matchesSearch;
  });
  const leadFitScore = (lead: PilotLead) => {
    if (typeof lead.score === "number") {
      return lead.score;
    }

    let score = 0;
    const pain = lead.mainPain.toLowerCase();
    const stage = lead.currentStage.toLowerCase();
    if (lead.company || lead.name) score += 20;
    if (/(上线|收费|客户|商用|内测|交付|production|pilot|paid)/i.test(stage)) score += 30;
    if (/(ai|认证|登录|文件|存储|oss|短信|邮件|支付|api|后端|数据)/i.test(pain)) score += 30;
    if (lead.contact.includes("@") || /\d{6,}/.test(lead.contact)) score += 20;
    return Math.min(score, 100);
  };
  const leadNextAction = (lead: PilotLead) => {
    if (lead.status === "new") return "10 分钟内回复，确认 5 个资格问题。";
    if (lead.status === "qualified") return "约 20 分钟沟通，锁定第一周接入范围。";
    if (lead.status === "contacted") return "发送一页商用范围，确认付款或启动会。";
    if (lead.status === "won") return "安排 30 分钟启动会，按客户开通 SOP 执行。";
    return "暂不推进，保留真实项目再次出现时复访。";
  };
  const buildLeadReply = (lead: PilotLead) => [
    "收到。我先确认几个点，判断 Basevora 适不适合你这个项目：",
    "",
    "1. 这个项目是 AI 应用、小程序、SaaS、内部工具，还是客户私有化项目？",
    "2. 现在处在 Demo、内测、客户商用，还是准备上线收费？",
    "3. 最卡的是数据表、登录认证、文件存储、AI 调用、短信邮件、支付，还是上线交付流程？",
    "4. 有没有明确负责人和两周内希望看到的结果？",
    "5. 如果跑通后你们会继续用于真实项目，还是只是先看看？",
    "",
    `我看到你提交的主要痛点是：${lead.mainPain}`
  ].join("\n");
  const buildCallBrief = (lead: PilotLead) => [
    "Basevora 20 分钟商用沟通提纲",
    "",
    `客户：${lead.company || lead.name || lead.contact}`,
    `项目类型：${lead.projectType}`,
    `当前阶段：${lead.currentStage}`,
    `主要痛点：${lead.mainPain}`,
    `建议评分：${leadFitScore(lead)}/100`,
    "",
    "0-3 分钟：确认项目和当前阻塞。",
    "3-8 分钟：确认需要项目、API Key、数据表、认证、存储、AI 中转、短信邮件、支付中的哪些能力。",
    "8-13 分钟：定义第一周范围。",
    "13-17 分钟：定义成功标准和客户需要提供的配合项。",
    "17-20 分钟：决定下一步，发送商用范围、付款链接或暂缓。"
  ].join("\n");
  const buildPilotScope = (lead: PilotLead) => [
    "Basevora 30 天商用范围确认",
    "",
    `客户：${lead.company || lead.name || lead.contact}`,
    `联系方式：${lead.contact}`,
    `项目类型：${lead.projectType}`,
    `当前阶段：${lead.currentStage}`,
    "",
    "一、商用目标",
    `- 围绕「${lead.mainPain}」跑通一个真实业务项目的后端与交付链路。`,
    "",
    "二、第一周接入范围",
    "- 创建 Basevora 项目和项目 API Key。",
    "- 确认需要接入的数据表、用户认证、文件存储、AI 中转、短信邮件或支付能力。",
    "- 用一个真实页面或服务端接口完成首轮联调。",
    "",
    "三、不包含范围",
    "- 不包含无限定制业务开发。",
    "- 不包含 24/7 SLA、停机赔偿、等保或审计认证承诺。",
    "- 不代持客户云账号、域名账号、支付商户号或长期密钥。",
    "",
    "四、成功指标",
    "- 客户能创建项目并使用 API Key 调用 Basevora。",
    "- 至少一个核心能力完成真实项目联调。",
    "- 双方确认下一步是继续商用、付费续用、私有化评估或暂停。",
    "",
    "五、双方配合",
    "- 客户侧：提供项目负责人、第一周业务场景、必要的第三方配置。",
    "- Basevora：提供平台开通、接入指导、商用范围内的问题处理。",
    "",
    "六、付款和启动",
    "- 付款方式：支付宝付款链接或双方确认的线下方式。",
    "- 启动条件：付款完成或书面确认后安排 30 分钟启动会。"
  ].join("\n");
  const buildPaymentMessage = (lead: PilotLead) => [
    `我这边按「${lead.company || lead.name || lead.contact}」这个项目的 30 天商用范围生成付款链接。`,
    "",
    "付款完成后，我们约一次 30 分钟启动会，把商用目标、账号、数据边界、交付节奏和第一周任务确认下来。",
    "",
    "本轮先按约定范围跑通真实项目，不包含无限定制开发、24/7 SLA、等保审计认证和客户第三方账号代持。",
    "",
    "付款链接："
  ].join("\n");
  const buildKickoffChecklist = (lead: PilotLead) => [
    "Basevora 商用启动会清单",
    "",
    `客户：${lead.company || lead.name || lead.contact}`,
    `项目类型：${lead.projectType}`,
    `主要痛点：${lead.mainPain}`,
    "",
    "1. 确认商用目标和成功指标。",
    "2. 确认第一周要接入的项目和业务页面。",
    "3. 确认需要 Basevora 提供哪些能力：项目、API Key、数据表、认证、文件、AI 中转、短信、邮件、支付。",
    "4. 确认客户侧要提供哪些配置：域名、备案、OSS、短信、邮件、支付、模型中转或测试账号。",
    "5. 确认不包含的能力和不承诺的边界。",
    "6. 确认每周复盘时间。",
    "7. 确认客户侧负责人和 Basevora 负责人。",
    "8. 确认风险、回滚方式和下一次验收节点。"
  ].join("\n");
  const buildOnboardingPack = (lead: PilotLead) => [
    "Basevora 客户开通交接包",
    "",
    `客户：${lead.company || lead.name || lead.contact}`,
    `联系方式：${lead.contact}`,
    `项目类型：${lead.projectType}`,
    `当前阶段：${lead.currentStage}`,
    `主要痛点：${lead.mainPain}`,
    "",
    "一、开通顺序",
    "1. 创建平台账号，计划选择 paid。",
    "2. 创建客户项目，生成默认项目 API Key。",
    "3. 复制 API Base URL、Project ID、服务端 API Key 给实施负责人，仅放服务端。",
    "4. 按客户场景确认数据表、Auth、OSS、AI 中转、短信邮件、支付是否需要启用。",
    "5. 生成付款链接或确认线下付款。",
    "6. 召开 30 分钟启动会，锁定第一周目标和验收标准。",
    "",
    "二、客户侧需要准备",
    "- 项目负责人和技术联系人。",
    "- 业务页面或接口说明。",
    "- 如果需要短信、邮件、OSS、支付或域名，提供对应账号配置并确认谁持有密钥。",
    "- 是否使用真实用户数据，如果使用，需要先确认数据边界。",
    "",
    "三、Basevora 不代持",
    "- 不长期代持客户云账号、域名账号、支付商户号或上游模型密钥。",
    "- 不把未完成配置的微信支付、合规审计或 SLA 写成已承诺能力。",
    "",
    "四、启动会验收口径",
    "- 第一周至少跑通一个真实项目链路。",
    "- 双方确认继续商用、续费、私有化评估或暂停。"
  ].join("\n");
  const buildScopeSentNote = (lead: PilotLead) => [
    "已发送商用范围，下一步确认付款链接或启动会。",
    `商用目标：围绕「${lead.mainPain}」跑通真实项目接入。`
  ].join("\n");
  const leadActionsExport = [
    "Basevora 今日线索跟进",
    `活跃线索：${activeLeads.length}`,
    `待首回：${statusCounts.new}`,
    `待约沟通：${statusCounts.qualified}`,
    `待发范围/付款：${statusCounts.contacted}`,
    "",
    ...activeLeads.slice(0, 10).map((lead, index) =>
      `${index + 1}. ${lead.company || lead.name || lead.contact}，${statusLabel[lead.status]}，评分 ${leadFitScore(lead)}/100，下一步：${leadNextAction(lead)}`
    )
  ].join("\n");

  return (
    <section className="panel leads-panel">
      <div className="panel-heading">
        <div>
          <p>Lead operations</p>
          <h2>客户跟进</h2>
        </div>
        <button type="button" className="text-button" disabled={props.disabled} onClick={props.onRefresh}>
          刷新
        </button>
      </div>

      <div className="lead-ops-hero">
        <div>
          <span>Today pipeline</span>
          <strong>{activeLeads.length} 条活跃线索</strong>
          <p>优先处理新线索和已筛选线索，把每一次回复推进到明确的沟通、范围或付款动作。</p>
        </div>
        <button type="button" className="secondary" disabled={props.disabled} onClick={() => void props.copyText(leadActionsExport)}>
          复制今日跟进清单
        </button>
      </div>

      <div className="leads-summary">
        {(["new", "qualified", "contacted", "won", "lost"] as PilotLeadStatus[]).map((status) => (
          <span key={status}>
            <strong>{statusCounts[status]}</strong>
            {statusLabel[status]}
          </span>
        ))}
        <span>
          <strong>{qualifiedRate}%</strong>
          有效线索率
        </span>
        <span>
          <strong>{conversionRate}%</strong>
          成交率
        </span>
      </div>

      <div className="lead-toolbar">
        <div className="lead-filter-group">
          {(["all", "new", "qualified", "contacted", "won", "lost"] as Array<PilotLeadStatus | "all">).map((status) => (
            <button
              key={status}
              type="button"
              className={statusFilter === status ? "active" : ""}
              disabled={props.disabled}
              onClick={() => setStatusFilter(status)}
            >
              {status === "all" ? "全部" : statusLabel[status]}
            </button>
          ))}
        </div>
        <input
          value={searchTerm}
          disabled={props.disabled}
          onChange={(event) => setSearchTerm(event.target.value)}
          placeholder="搜索公司、联系方式、痛点或备注"
        />
      </div>

      {props.leads.length === 0 ? (
        <EmptyState text="外部开通入口关闭后，线索只来自负责人录入或已确认客户沟通。先看联系渠道、项目阶段和主要痛点，再决定是否约启动沟通。" />
      ) : null}

      {props.leads.length > 0 && filteredLeads.length === 0 ? (
        <EmptyState text="当前筛选条件下没有线索。" />
      ) : null}

      <div className="lead-list">
        {filteredLeads.map((lead) => (
          <article key={lead.id} className="lead-item">
            <div className="lead-main">
              <div>
                <span className={`status-pill ${lead.status === "won" ? "ready" : lead.status === "lost" ? "pending" : ""}`}>
                  {statusLabel[lead.status]}
                </span>
                <span className={`lead-score ${leadFitScore(lead) >= 80 ? "hot" : leadFitScore(lead) >= 50 ? "warm" : ""}`}>
                  {leadFitScore(lead)}/100
                </span>
                <h3>{lead.company || lead.name || lead.contact}</h3>
                <p>{lead.mainPain}</p>
              </div>
              <dl>
                <div><dt>联系</dt><dd>{lead.contact}</dd></div>
                <div><dt>类型</dt><dd>{lead.projectType}</dd></div>
                <div><dt>阶段</dt><dd>{lead.currentStage}</dd></div>
                <div><dt>来源</dt><dd>{lead.sourcePath ?? "public form"}</dd></div>
                <div><dt>时间</dt><dd>{new Date(lead.createdAt).toLocaleString("zh-CN")}</dd></div>
              </dl>
              <div className="lead-next-action">
                <small>下一步</small>
                <strong>{leadNextAction(lead)}</strong>
                {lead.notes ? <p>{lead.notes}</p> : null}
              </div>
              {expandedLeadId === lead.id ? (
                <>
                  <div className="lead-close-kit">
                    <div>
                      <small>Close kit</small>
                      <strong>成交闭环</strong>
                      <p>按顺序复制范围、付款话术和启动会清单，发送后把线索标记到对应阶段。</p>
                    </div>
                    <div className="lead-close-actions">
                      <button type="button" disabled={props.disabled} onClick={() => void props.copyText(buildPilotScope(lead))}>
                        复制商用范围
                      </button>
                      <button
                        type="button"
                        disabled={props.disabled}
                        onClick={() => props.onUpdateLead(lead.id, { status: "contacted", score: Math.max(leadFitScore(lead), 80), notes: buildScopeSentNote(lead) })}
                      >
                        标记已发范围
                      </button>
                      <button type="button" disabled={props.disabled} onClick={() => void props.copyText(buildPaymentMessage(lead))}>
                        复制付款话术
                      </button>
                      <button type="button" disabled={props.disabled} onClick={() => void props.copyText(buildKickoffChecklist(lead))}>
                        复制启动会清单
                      </button>
                    </div>
                  </div>
                  <div className="lead-onboarding-kit">
                    <div>
                      <small>Onboarding</small>
                      <strong>真实用户开通向导</strong>
                      <p>成交后按账号、项目、密钥、能力检查、付款、启动会的顺序开通，避免漏项。</p>
                    </div>
                    <ol>
                      <li>创建平台账号，优先用客户邮箱，计划选择 paid。</li>
                      <li>创建客户项目并生成项目 API Key。</li>
                      <li>复制 Base URL、Project ID 和服务端密钥，提醒只放服务端。</li>
                      <li>检查 Auth、OSS、AI 中转、短信邮件、支付是否按范围启用。</li>
                      <li>生成付款链接，付款后安排 30 分钟启动会。</li>
                    </ol>
                    <div className="lead-onboarding-actions">
                      <button type="button" disabled={props.disabled} onClick={() => props.onPrepareOnboarding(lead)}>
                        预填开通表单
                      </button>
                      <button type="button" disabled={props.disabled} onClick={() => void props.copyText(buildOnboardingPack(lead))}>
                        复制开通交接包
                      </button>
                      <button type="button" disabled={props.disabled} onClick={() => props.onOpenPanel("billing")}>
                        去生成付款链接
                      </button>
                    </div>
                  </div>
                </>
              ) : null}
            </div>
            <div className="lead-actions">
              <select
                value={lead.status}
                disabled={props.disabled}
                onChange={(event) =>
                  props.onUpdateLead(lead.id, { status: event.target.value as PilotLeadStatus })
                }
              >
                {(["new", "qualified", "contacted", "won", "lost"] as PilotLeadStatus[]).map((status) => (
                  <option key={status} value={status}>{statusLabel[status]}</option>
                ))}
              </select>
              <button type="button" disabled={props.disabled} onClick={() => props.onUpdateLead(lead.id, { status: "contacted" })}>
                标记已联系
              </button>
              <button type="button" className="secondary" disabled={props.disabled} onClick={() => props.onUpdateLead(lead.id, { status: "qualified", score: Math.max(leadFitScore(lead), 80), notes: leadNextAction({ ...lead, status: "qualified" }) })}>
                适合商用
              </button>
              <button type="button" className="secondary" disabled={props.disabled} onClick={() => props.onUpdateLead(lead.id, { status: "won", score: 100 })}>
                标记成交
              </button>
              <button
                type="button"
                className="secondary"
                disabled={props.disabled}
                onClick={() => setExpandedLeadId((current) => (current === lead.id ? null : lead.id))}
              >
                {expandedLeadId === lead.id ? "收起闭环" : "成交闭环"}
              </button>
              <button type="button" className="text-button" disabled={props.disabled} onClick={() => void props.copyText(buildLeadReply(lead))}>
                复制首回
              </button>
              <button type="button" className="text-button" disabled={props.disabled} onClick={() => void props.copyText(buildCallBrief(lead))}>
                复制沟通提纲
              </button>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}
