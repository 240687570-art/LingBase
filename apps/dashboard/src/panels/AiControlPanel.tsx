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

export function AiControlPanel(props: {
  runtimeStatus: RuntimeStatusResponse | null;
  automationStatus: AutomationStatusResponse | null;
  copyText: (value: string) => Promise<void>;
  disabled: boolean;
}) {
  const automationCommand = props.automationStatus?.manualCommand ?? "continue-lingbase-work";
  const staff = props.automationStatus?.staff ?? aiStaff;
  const queue = props.automationStatus?.queue ?? aiExecutionQueue;
  const recentRuns = props.automationStatus?.recentRuns ?? [];
  const approvalRequests = props.automationStatus?.approvalRequests ?? [];
  const capabilities = props.automationStatus?.capabilities ?? [];
  const serviceChecks = props.automationStatus?.serviceChecks ?? [];
  const playbooks = props.automationStatus?.playbooks ?? [];
  const launchReadiness = props.automationStatus?.launchReadiness ?? [];
  const deploymentProfiles = props.automationStatus?.deploymentProfiles ?? [];
  const customerSegments = props.automationStatus?.customerSegments ?? [];
  const offerPackages = props.automationStatus?.offerPackages ?? [];
  const goToMarketActions = props.automationStatus?.goToMarketActions ?? [];
  const salesAssets = props.automationStatus?.salesAssets ?? [];
  const smokeChecks = props.automationStatus?.smokeChecks ?? [];
  const demoReadiness = props.automationStatus?.demoReadiness;
  const [smokeFilter, setSmokeFilter] = useState<SmokeFilter>("all");
  const [demoReadinessFilter, setDemoReadinessFilter] = useState<DemoReadinessFilter>("all");
  const [demoPrepFilter, setDemoPrepFilter] = useState<DemoPrepFilter>("all");
  const [demoPrepOwnerFilter, setDemoPrepOwnerFilter] = useState<DemoPrepOwnerFilter>("all");
  const approvalGates = props.automationStatus?.approvalGates ?? aiDecisionGates;
  const activeWarnings = props.runtimeStatus?.warnings ?? [];
  const demoReadinessFilterOptions: Array<{ label: string; value: DemoReadinessFilter }> = [
    { label: "全部", value: "all" },
    { label: "阻塞", value: "blocked" },
    { label: "提醒", value: "warning" },
    { label: "已就绪", value: "ready" }
  ];
  const demoPrepFilterOptions: Array<{ label: string; value: DemoPrepFilter }> = [
    { label: "全部", value: "all" },
    { label: "待处理", value: "pending" },
    { label: "待复验", value: "recheck" },
    { label: "已就绪", value: "ready" }
  ];
  const smokeFilterOptions: Array<{ label: string; value: SmokeFilter }> = [
    { label: "全部", value: "all" },
    { label: "通过", value: "passed" },
    { label: "跳过", value: "skipped" },
    { label: "失败", value: "failed" },
    { label: "阻塞", value: "blocked" }
  ];
  const filteredSmokeChecks = smokeChecks.filter((check) => {
    if (smokeFilter === "all") {
      return true;
    }

    if (smokeFilter === "blocked") {
      return check.status === "blocked";
    }

    return check.lastResult.status === smokeFilter;
  });
  const recoveryPriorityLabel = {
    high: "高优先级",
    medium: "中优先级",
    low: "低优先级"
  };
  const prepStateLabel = {
    pending: "待处理",
    recheck: "待复验",
    ready: "已就绪"
  };
  const demoExecutiveSummary = demoReadiness?.executiveSummary;
  const demoRiskExplanation = demoReadiness?.riskExplanation;
  const demoReadinessHandoff = demoReadiness ? [
    `演示状态: ${demoReadiness.status}`,
    demoReadiness.title,
    demoReadiness.summary,
    demoExecutiveSummary ? `执行摘要: ${demoExecutiveSummary.headline}` : "",
    demoExecutiveSummary ? `决策建议: ${demoExecutiveSummary.decision}` : "",
    demoExecutiveSummary ? `下一负责人: ${demoExecutiveSummary.nextOwner}` : "",
    demoExecutiveSummary ? `首要风险: ${demoExecutiveSummary.topRisk}` : "",
    demoRiskExplanation ? `风险解释: ${demoRiskExplanation.plainReason}` : "",
    demoRiskExplanation ? `降级方案: ${demoRiskExplanation.downgradePath}` : "",
    `更新时间: ${demoReadiness.updatedAt}`,
    "检查项:",
    ...demoReadiness.checks.map((check) => `- ${check.label}: ${check.status} - ${check.detail}; 下一步: ${check.nextAction}`),
    "阻塞项:",
    ...(demoReadiness.blockers.length > 0 ? demoReadiness.blockers.map((blocker) => `- ${blocker}`) : ["- None"]),
    "提醒项:",
    ...(demoReadiness.warnings.length > 0 ? demoReadiness.warnings.map((warning) => `- ${warning}`) : ["- None"]),
    "演示前清单:",
    ...demoReadiness.prepChecklist.map((item) => `- [${prepStateLabel[item.state]}] ${item.label}: ${item.action}; 负责人: ${item.ownerRole}`),
    `下一步建议: ${props.automationStatus?.nextRecommendedAction ?? "继续本地验证。"}`
  ].filter(Boolean).join("\n") : "";
  const demoExecutiveSummaryExport = demoExecutiveSummary ? [
    `演示准备执行摘要：${demoExecutiveSummary.headline}`,
    `决策建议：${demoExecutiveSummary.decision}`,
    `待处理：${demoExecutiveSummary.pendingCount} 项；待复验：${demoExecutiveSummary.recheckCount} 项；已就绪：${demoExecutiveSummary.readyCount} 项`,
    `下一负责人：${demoExecutiveSummary.nextOwner}`,
    `首要风险：${demoExecutiveSummary.topRisk}`,
    "负责人负载：",
    ...demoExecutiveSummary.ownerLoads.map((load) =>
      `- ${load.ownerRole}: 共 ${load.total} 项，待处理 ${load.pending}，待复验 ${load.recheck}，已就绪 ${load.ready}`
    ),
    ...(demoRiskExplanation ? [
      "风险解释：",
      `- 原因：${demoRiskExplanation.plainReason}`,
      `- 客户影响：${demoRiskExplanation.customerImpact}`,
      `- 降级方案：${demoRiskExplanation.downgradePath}`,
      `- 审批边界：${demoRiskExplanation.approvalNeeded}`,
      "客户话术：",
      ...demoRiskExplanation.talkingPoints.map((point, index) => `${index + 1}. ${point}`)
    ] : [])
  ].join("\n") : "";
  const demoTalkingPointsExport = demoRiskExplanation ? [
    "客户演示降级话术",
    ...demoRiskExplanation.talkingPoints.map((point, index) => `${index + 1}. ${point}`),
    "",
    `内部提醒：${demoRiskExplanation.approvalNeeded}`
  ].join("\n") : "";
  const demoFollowUpActions = demoReadiness?.followUpActions ?? [];
  const demoFollowUpExport = demoFollowUpActions.length > 0 ? [
    "演示会后行动清单",
    ...demoFollowUpActions.map((action, index) =>
      `${index + 1}. ${action.title}\n负责人：${action.ownerRole}\n时间：${action.timing}\n动作：${action.action}\n客户说明：${action.customerNote}`
    )
  ].join("\n\n") : "";
  const demoDebriefTemplate = demoReadiness?.debriefTemplate;
  const demoDebriefExport = demoDebriefTemplate ? [
    demoDebriefTemplate.title,
    ...demoDebriefTemplate.sections.map((section) => [
      "",
      `## ${section.heading}`,
      ...section.prompts.map((prompt) => `- ${prompt}`)
    ].join("\n"))
  ].join("\n") : "";
  const demoDebriefPackageExport = [
    "LingBase 演示复盘导出包",
    demoRiskExplanation ? ["", demoTalkingPointsExport].join("\n") : "",
    demoFollowUpExport ? ["", demoFollowUpExport].join("\n") : "",
    demoDebriefExport ? ["", demoDebriefExport].join("\n") : ""
  ].filter(Boolean).join("\n");
  const demoDebriefPackageSummary = demoDebriefTemplate ? [
    {
      label: "包含内容",
      value: [
        demoRiskExplanation ? `${demoRiskExplanation.talkingPoints.length} 条客户话术` : "",
        demoFollowUpActions.length > 0 ? `${demoFollowUpActions.length} 项会后行动` : "",
        `${demoDebriefTemplate.sections.length} 组复盘问题`
      ].filter(Boolean).join(" / ")
    },
    {
      label: "适合发给",
      value: "客户成功、实施负责人、销售和产品值班负责人"
    },
    {
      label: "使用时机",
      value: "演示结束后 30 分钟内，统一跟进结论、风险和下一步动作"
    }
  ] : [];
  const demoDebriefOwnerRoutes = demoDebriefTemplate ? [
    {
      title: "客户话术",
      owner: demoRiskExplanation?.ownerRole ?? "客户成功负责人",
      recipient: "销售、客户成功、客户侧项目负责人",
      action: "先统一对外口径，再发送给客户确认演示边界和降级方案。"
    },
    {
      title: "会后行动",
      owner: Array.from(new Set(demoFollowUpActions.map((action) => action.ownerRole))).join(" / ") || "实施负责人",
      recipient: "实施、交付、销售负责人",
      action: "按时间顺序拆分待办，确保每个客户承诺都有负责人和截止时间。"
    },
    {
      title: "复盘模板",
      owner: "产品值班负责人",
      recipient: "内部交付群、产品和工程负责人",
      action: "沉淀客户反馈、未决风险和下次演示前必须修正的问题。"
    }
  ] : [];
  const demoDebriefRouteExport = demoDebriefOwnerRoutes.length > 0 ? [
    "LingBase 演示复盘包分发路线",
    ...demoDebriefOwnerRoutes.map((route, index) =>
      `${index + 1}. ${route.title}\n负责人：${route.owner}\n接收对象：${route.recipient}\n动作：${route.action}`
    )
  ].join("\n\n") : "";
  const demoCustomerRecapDraft = demoReadiness ? [
    "LingBase 演示后跟进纪要",
    "",
    "您好，感谢今天一起评估 LingBase。",
    `本次演示范围：${demoReadiness.summary}`,
    demoRiskExplanation ? `当前边界：${demoRiskExplanation.customerImpact}` : "",
    demoRiskExplanation ? `建议方案：${demoRiskExplanation.downgradePath}` : "",
    "",
    "会后我们会推进以下事项：",
    ...demoFollowUpActions.slice(0, 3).map((action, index) =>
      `${index + 1}. ${action.customerNote}（${action.timing}）`
    ),
    "",
    "涉及生产部署、云服务、短信、邮件、域名、备案或真实客户数据的承诺，我们会在双方确认环境和账号边界后再推进。",
    "如您方便，我们可以基于贵方业务场景整理下一次端到端验证清单。"
  ].filter(Boolean).join("\n") : "";
  const demoRecapSendChecklist = [
    {
      label: "演示范围",
      detail: "只写今天实际演示过的控制台、运营控制台、交接流程和验证计划。"
    },
    {
      label: "生产承诺",
      detail: "不要承诺真实生产部署、短信、邮件、域名、备案或客户数据已可用。"
    },
    {
      label: "环境账号",
      detail: "Docker、云服务、发送通道、域名和备案都必须等客户或负责人确认。"
    },
    {
      label: "下一步",
      detail: "必须带上下一次端到端验证清单、负责人和预期时间。"
    }
  ];
  const demoRecapChecklistExport = [
    "LingBase 客户纪要发送前检查清单",
    ...demoRecapSendChecklist.map((item, index) => `${index + 1}. ${item.label}: ${item.detail}`)
  ].join("\n");
  const demoApprovalHandoffSummary = [
    {
      label: "创始人审批",
      owner: "Founder",
      decision: "价格、生产部署承诺、真实客户数据和公开口径",
      blocker: "未确认前，客户纪要只能写演示范围和下一步验证计划。"
    },
    {
      label: "云/环境审批",
      owner: "Engineering Lead / 客户 IT",
      decision: "Docker、云账号、短信/邮件通道、域名、备案和部署环境",
      blocker: "未确认前，不承诺端到端生产链路已经跑通。"
    },
    {
      label: "客户侧确认",
      owner: "客户项目负责人",
      decision: "业务场景、验收范围、下一次演示时间和参与人",
      blocker: "未确认前，后续行动只能保持为内部准备事项。"
    }
  ];
  const demoApprovalHandoffExport = [
    "LingBase 演示审批交接摘要",
    ...demoApprovalHandoffSummary.map((item, index) =>
      `${index + 1}. ${item.label}\n负责人：${item.owner}\n确认事项：${item.decision}\n未确认影响：${item.blocker}`
    )
  ].join("\n\n");
  const demoNextMeetingAgenda = [
    {
      topic: "确认业务场景",
      owner: "客户项目负责人",
      outcome: "锁定下次端到端验证要覆盖的小程序、企业微信或内部系统场景。"
    },
    {
      topic: "确认审批边界",
      owner: "Founder / 销售负责人",
      outcome: "明确价格、生产承诺、真实客户数据和公开口径哪些可以对外确认。"
    },
    {
      topic: "确认环境账号",
      owner: "Engineering Lead / 客户 IT",
      outcome: "确认 Docker、云账号、短信/邮件通道、域名、备案和部署环境。"
    },
    {
      topic: "确认验证计划",
      owner: "客户成功 / 实施负责人",
      outcome: "约定下一次演示时间、参与人、验收清单和会后负责人。"
    }
  ];
  const demoNextMeetingAgendaExport = [
    "LingBase 下一次客户会议议程",
    ...demoNextMeetingAgenda.map((item, index) =>
      `${index + 1}. ${item.topic}\n负责人：${item.owner}\n会议目标：${item.outcome}`
    )
  ].join("\n\n");
  const demoNextMeetingInviteDraft = [
    "LingBase 下一次端到端验证会议邀约",
    "",
    "您好，为了把本次演示后的验证事项推进清楚，我们建议安排一次端到端验证会议。",
    "",
    "会议目标：",
    ...demoNextMeetingAgenda.map((item, index) => `${index + 1}. ${item.topic}: ${item.outcome}`),
    "",
    "建议参会人：客户项目负责人、客户 IT、业务验收负责人、LingBase 销售、实施和工程负责人。",
    "会前请协助确认：业务场景、云/部署环境、账号权限、短信/邮件通道、域名备案边界，以及是否涉及真实客户数据。",
    "",
    "我们会在会议前准备端到端验证清单，并在会上确认下一次可演示范围和责任人。"
  ].join("\n");
  const demoNextMeetingPrepChecklist = [
    {
      label: "验证清单",
      owner: "Engineering Lead",
      detail: "准备端到端验证路径、命令、预期结果和回退说明。"
    },
    {
      label: "客户场景",
      owner: "客户项目负责人 / 客户成功",
      detail: "确认要演示的小程序、企业微信或内部系统场景，以及验收标准。"
    },
    {
      label: "环境权限",
      owner: "客户 IT / Engineering Lead",
      detail: "确认 Docker、云账号、短信/邮件、域名备案和测试数据权限。"
    },
    {
      label: "会议材料",
      owner: "销售 / 实施负责人",
      detail: "准备会议邀约、议程、审批交接摘要和会后责任分配。"
    }
  ];
  const demoNextMeetingPrepExport = [
    "LingBase 下一次客户会议准备清单",
    ...demoNextMeetingPrepChecklist.map((item, index) =>
      `${index + 1}. ${item.label}\n负责人：${item.owner}\n准备事项：${item.detail}`
    )
  ].join("\n\n");
  const demoValidationOwnerMatrix = [
    {
      task: "端到端验证路径",
      primary: "Engineering Lead",
      support: "客户 IT",
      deliverable: "验证命令、预期结果、失败回退和截图证据。"
    },
    {
      task: "真实业务场景",
      primary: "客户项目负责人",
      support: "客户成功 / 实施负责人",
      deliverable: "本次验证要覆盖的小程序、企业微信或内部系统验收标准。"
    },
    {
      task: "环境与权限",
      primary: "客户 IT",
      support: "Engineering Lead",
      deliverable: "云账号、Docker、域名备案、短信/邮件通道和测试数据权限确认。"
    },
    {
      task: "承诺与对外口径",
      primary: "Founder",
      support: "销售负责人",
      deliverable: "价格、生产承诺、客户数据、SLA 和公开表述边界。"
    }
  ];
  const demoValidationOwnerMatrixExport = [
    "LingBase 下一次客户验证责任人矩阵",
    ...demoValidationOwnerMatrix.map((item, index) =>
      `${index + 1}. ${item.task}\n主责：${item.primary}\n协同：${item.support}\n交付物：${item.deliverable}`
    )
  ].join("\n\n");
  const demoValidationDecisionLog = [
    {
      decision: "验证范围确认",
      status: "已确认",
      owner: "客户项目负责人",
      nextStep: "按会议确认的业务场景准备验收数据和演示路径。"
    },
    {
      decision: "环境权限确认",
      status: "待补充",
      owner: "客户 IT / Engineering Lead",
      nextStep: "补齐云账号、域名备案、短信/邮件通道和测试数据访问权限。"
    },
    {
      decision: "对外承诺边界",
      status: "需审批",
      owner: "Founder / 销售负责人",
      nextStep: "确认价格、SLA、生产上线承诺和真实客户数据使用边界。"
    },
    {
      decision: "会后推进动作",
      status: "已分配",
      owner: "客户成功 / 实施负责人",
      nextStep: "整理会议纪要、阻塞项、责任人和下一次验证时间。"
    }
  ];
  const demoValidationDecisionLogExport = [
    "LingBase 客户验证会议决策记录",
    ...demoValidationDecisionLog.map((item, index) =>
      `${index + 1}. ${item.decision}\n状态：${item.status}\n负责人：${item.owner}\n下一步：${item.nextStep}`
    )
  ].join("\n\n");
  const demoValidationFollowUpTracker = [
    {
      action: "发送会后纪要",
      owner: "客户成功 / 销售负责人",
      due: "会后 2 小时内",
      customerNext: "确认纪要、验证范围和下一次会议时间。"
    },
    {
      action: "补齐环境权限",
      owner: "客户 IT / Engineering Lead",
      due: "会后 1 个工作日内",
      customerNext: "提供云账号、域名备案、短信/邮件通道和测试数据权限。"
    },
    {
      action: "确认承诺边界",
      owner: "Founder / 销售负责人",
      due: "报价或生产承诺前",
      customerNext: "确认价格、SLA、上线节奏和真实客户数据使用范围。"
    },
    {
      action: "安排复验演示",
      owner: "实施负责人 / Engineering Lead",
      due: "阻塞项解除后 24 小时内",
      customerNext: "参与复验并确认是否进入商用或私有化部署准备。"
    }
  ];
  const demoValidationFollowUpExport = [
    "LingBase 客户验证会后跟进追踪器",
    ...demoValidationFollowUpTracker.map((item, index) =>
      `${index + 1}. ${item.action}\n负责人：${item.owner}\n截止时间：${item.due}\n客户侧下一步：${item.customerNext}`
    )
  ].join("\n\n");
  const demoFollowUpRiskEscalations = [
    {
      risk: "纪要未确认",
      trigger: "会后 2 小时仍未确认纪要或下一次会议时间",
      escalateTo: "客户成功负责人 / 销售负责人",
      action: "重新发送纪要并在群内确认客户侧验收负责人。"
    },
    {
      risk: "环境权限阻塞",
      trigger: "会后 1 个工作日仍缺云账号、域名备案、短信/邮件或测试数据权限",
      escalateTo: "客户 IT / Engineering Lead",
      action: "列出缺口清单，约定补齐时间，并同步是否影响复验。"
    },
    {
      risk: "承诺边界未批",
      trigger: "报价、SLA、生产上线或真实客户数据使用前仍未审批",
      escalateTo: "Founder / 销售负责人",
      action: "暂停对外承诺，先确认可公开口径和商业边界。"
    },
    {
      risk: "复验时间漂移",
      trigger: "阻塞解除后 24 小时仍未安排复验演示",
      escalateTo: "实施负责人 / Engineering Lead",
      action: "给出新的复验时间、演示范围和负责交付物。"
    }
  ];
  const demoFollowUpRiskEscalationExport = [
    "LingBase 客户验证跟进风险升级表",
    ...demoFollowUpRiskEscalations.map((item, index) =>
      `${index + 1}. ${item.risk}\n触发条件：${item.trigger}\n升级给：${item.escalateTo}\n处理动作：${item.action}`
    )
  ].join("\n\n");
  const demoEscalationOwnerBriefings = [
    {
      owner: "Founder",
      focus: "商业承诺与对外口径",
      approve: "价格、SLA、生产上线承诺、真实客户数据使用边界。",
      communicate: "哪些能力可以承诺，哪些必须等复验或合同确认。"
    },
    {
      owner: "客户 IT",
      focus: "环境权限与数据通道",
      approve: "云账号、域名备案、短信/邮件通道、测试数据访问。",
      communicate: "缺口清单、预计补齐时间，以及是否影响复验。"
    },
    {
      owner: "交付负责人",
      focus: "复验范围与交付节奏",
      approve: "复验时间、演示路径、交付物和失败回退方案。",
      communicate: "下一次复验安排、需要客户配合的材料和验收标准。"
    },
    {
      owner: "销售负责人",
      focus: "客户预期与成交推进",
      approve: "报价节奏、商用范围、客户群沟通方式和会后纪要。",
      communicate: "确认客户决策链、下一次会议目标和商业推进节点。"
    }
  ];
  const demoEscalationOwnerBriefingExport = [
    "LingBase 升级负责人简报",
    ...demoEscalationOwnerBriefings.map((item, index) =>
      `${index + 1}. ${item.owner}\n关注点：${item.focus}\n需要确认：${item.approve}\n需要沟通：${item.communicate}`
    )
  ].join("\n\n");
  const demoCustomerPilotReadinessSummary = [
    {
      path: "进入商用",
      status: "可推进",
      criteria: "验证范围已确认，关键阻塞已解除，客户侧验收负责人明确。",
      nextAction: "确认商用范围、时间表、成功指标和双方负责人。"
    },
    {
      path: "私有化部署准备",
      status: "待审批",
      criteria: "环境权限、域名备案、数据边界和生产承诺已进入审批流程。",
      nextAction: "等待 Founder、客户 IT 和交付负责人确认部署前置条件。"
    },
    {
      path: "再跑一轮验证",
      status: "有条件",
      criteria: "仍存在环境、权限、数据或复验时间的不确定项。",
      nextAction: "按风险升级表清理阻塞，再安排复验演示。"
    },
    {
      path: "暂缓推进",
      status: "不建议",
      criteria: "客户决策链、验收标准或商业边界仍不清晰。",
      nextAction: "先补齐决策人、预算窗口和公开承诺边界。"
    }
  ];
  const demoCustomerPilotReadinessExport = [
    "LingBase 客户商用就绪摘要",
    ...demoCustomerPilotReadinessSummary.map((item, index) =>
      `${index + 1}. ${item.path}\n状态：${item.status}\n判断条件：${item.criteria}\n下一步：${item.nextAction}`
    )
  ].join("\n\n");
  const demoPilotLaunchChecklist = [
    {
      item: "商用范围",
      owner: "销售负责人 / 客户项目负责人",
      requirement: "确认商用业务场景、用户范围、数据边界和不纳入本轮的能力。",
      doneWhen: "双方确认商用清单、排除项和验收负责人。"
    },
    {
      item: "成功指标",
      owner: "Founder / 客户成功",
      requirement: "定义响应时间、验证通过率、业务闭环完成率和客户反馈口径。",
      doneWhen: "成功指标写入商用纪要，并得到客户侧确认。"
    },
    {
      item: "负责人节奏",
      owner: "实施负责人 / Engineering Lead",
      requirement: "约定每日同步、风险升级、复验窗口和交付物更新节奏。",
      doneWhen: "建立固定同步节奏和问题升级联系人。"
    },
    {
      item: "回滚标准",
      owner: "Engineering Lead / 客户 IT",
      requirement: "定义商用中断、数据回退、账号权限回收和客户通知方式。",
      doneWhen: "回滚条件、执行人和通知模板完成确认。"
    }
  ];
  const demoPilotLaunchChecklistExport = [
    "LingBase 商用启动清单",
    ...demoPilotLaunchChecklist.map((item, index) =>
      `${index + 1}. ${item.item}\n负责人：${item.owner}\n要求：${item.requirement}\n完成标准：${item.doneWhen}`
    )
  ].join("\n\n");
  const demoPilotSuccessScorecard = [
    {
      signal: "业务闭环",
      target: "核心业务流程完成率 >= 90%",
      owner: "客户项目负责人 / 客户成功",
      evidence: "商用任务记录、客户确认截图、业务验收纪要。"
    },
    {
      signal: "可靠性",
      target: "关键接口和任务无 P0/P1 阻塞",
      owner: "Engineering Lead / 客户 IT",
      evidence: "运行状态、错误日志、回滚记录和复验结果。"
    },
    {
      signal: "支持响应",
      target: "高优先级问题 4 小时内响应",
      owner: "实施负责人 / 客户成功",
      evidence: "问题清单、响应时间、处理人和客户侧确认。"
    },
    {
      signal: "客户信心",
      target: "客户愿意进入扩容、商用交付或私有化准备",
      owner: "销售负责人 / Founder",
      evidence: "客户反馈、下一步会议、预算窗口和决策链确认。"
    }
  ];
  const demoPilotSuccessScorecardExport = [
    "LingBase 商用成功评分卡",
    ...demoPilotSuccessScorecard.map((item, index) =>
      `${index + 1}. ${item.signal}\n目标：${item.target}\n负责人：${item.owner}\n证据：${item.evidence}`
    )
  ].join("\n\n");
  const demoPilotExpansionRecommendations = [
    {
      path: "扩大使用",
      trigger: "业务闭环达标，客户希望覆盖更多门店、账号或业务线。",
      owner: "客户成功 / 销售负责人",
      recommendation: "先扩展到相邻场景，保持同一套成功指标和周复盘节奏。"
    },
    {
      path: "转商用交付",
      trigger: "客户信心明确，预算窗口和决策链已确认。",
      owner: "销售负责人 / Founder",
      recommendation: "输出商用交付方案，锁定价格、期限、服务边界和验收指标。"
    },
    {
      path: "私有化部署规划",
      trigger: "客户关注数据边界、内网部署、合规或更高 SLA。",
      owner: "Founder / Engineering Lead",
      recommendation: "启动部署方案评估，确认云资源、域名备案、数据迁移和运维责任。"
    },
    {
      path: "继续观察",
      trigger: "评分卡存在未达标项或客户侧决策仍不稳定。",
      owner: "客户成功 / 实施负责人",
      recommendation: "保留当前商用范围，补齐证据后再进入商业推进。"
    }
  ];
  const demoPilotExpansionRecommendationExport = [
    "LingBase 商用扩展建议",
    ...demoPilotExpansionRecommendations.map((item, index) =>
      `${index + 1}. ${item.path}\n触发条件：${item.trigger}\n负责人：${item.owner}\n建议动作：${item.recommendation}`
    )
  ].join("\n\n");
  const demoPaidPilotOfferBrief = [
    {
      item: "商用范围",
      owner: "销售负责人 / 客户项目负责人",
      detail: "限定 1-2 个核心业务场景、明确用户范围、数据边界和不包含能力。"
    },
    {
      item: "价格边界",
      owner: "Founder / 销售负责人",
      detail: "确认商用价格区间、优惠条件、付款节点和超范围服务计费方式。"
    },
    {
      item: "成功条款",
      owner: "客户成功 / 客户项目负责人",
      detail: "沿用商用评分卡，明确业务闭环、可靠性、支持响应和客户信心指标。"
    },
    {
      item: "交付与审批",
      owner: "实施负责人 / Founder",
      detail: "绑定交付负责人、周复盘节奏、验收口径、生产承诺和审批门槛。"
    }
  ];
  const demoPaidPilotOfferBriefExport = [
    "LingBase 商用交付报价简报",
    ...demoPaidPilotOfferBrief.map((item, index) =>
      `${index + 1}. ${item.item}\n负责人：${item.owner}\n说明：${item.detail}`
    )
  ].join("\n\n");
  const demoPaidPilotApprovalChecklist = [
    {
      approval: "范围审批",
      owner: "销售负责人 / 客户项目负责人",
      requirement: "确认商用场景、用户范围、数据边界和不包含能力。",
      gate: "客户侧验收负责人已书面确认。"
    },
    {
      approval: "价格审批",
      owner: "Founder / 销售负责人",
      requirement: "确认价格区间、优惠条件、付款节点和超范围服务计费方式。",
      gate: "Founder 已批准报价边界。"
    },
    {
      approval: "条款审批",
      owner: "客户成功 / Founder",
      requirement: "确认成功指标、服务边界、SLA 口径和商用结束条件。",
      gate: "条款不包含未经批准的生产承诺。"
    },
    {
      approval: "交付审批",
      owner: "实施负责人 / Engineering Lead",
      requirement: "确认交付负责人、周复盘节奏、回滚标准和风险升级路径。",
      gate: "交付团队确认资源和时间窗口。"
    }
  ];
  const demoPaidPilotApprovalChecklistExport = [
    "LingBase 商用交付审批清单",
    ...demoPaidPilotApprovalChecklist.map((item, index) =>
      `${index + 1}. ${item.approval}\n负责人：${item.owner}\n审批内容：${item.requirement}\n放行门槛：${item.gate}`
    )
  ].join("\n\n");
  const demoPaidPilotCustomerMessage = [
    "LingBase 商用交付方案确认",
    "",
    "您好，基于本轮商用验证和双方确认的成功指标，我们建议进入商用交付阶段。",
    "",
    "本次商用交付建议范围：",
    "1. 覆盖 1-2 个已验证的核心业务场景。",
    "2. 沿用已确认的业务闭环、可靠性、支持响应和客户信心指标。",
    "3. 明确商用用户范围、数据边界、服务边界和不包含能力。",
    "",
    "双方需要确认的事项：",
    "1. 商用周期、付款节点和验收方式。",
    "2. 双方负责人、周复盘节奏和风险升级路径。",
    "3. 是否涉及生产上线承诺、真实客户数据或私有化部署准备。",
    "",
    "请您确认是否同意按上述范围推进商用交付；如同意，我们会发送正式商用报价、交付计划和下一次启动会议时间。"
  ].join("\n");
  const demoPaidPilotKickoffAgenda = [
    {
      topic: "参会人与决策链",
      owner: "销售负责人 / 客户项目负责人",
      outcome: "确认客户侧业务负责人、IT 负责人、验收负责人和 LingBase 交付负责人。"
    },
    {
      topic: "商用范围锁定",
      owner: "客户成功 / 实施负责人",
      outcome: "锁定本次商用交付覆盖场景、数据边界、排除项和验收口径。"
    },
    {
      topic: "时间线与检查点",
      owner: "实施负责人 / Engineering Lead",
      outcome: "确认启动日、周复盘节奏、风险升级路径和下一次验收检查点。"
    },
    {
      topic: "成功指标与回滚标准",
      owner: "Founder / 客户 IT",
      outcome: "确认业务闭环、可靠性、支持响应、客户信心指标和回滚触发条件。"
    }
  ];
  const demoPaidPilotKickoffAgendaExport = [
    "LingBase 商用交付启动会议议程",
    ...demoPaidPilotKickoffAgenda.map((item, index) =>
      `${index + 1}. ${item.topic}\n负责人：${item.owner}\n会议目标：${item.outcome}`
    )
  ].join("\n\n");
  const demoPaidPilotKickoffRecap = [
    {
      label: "范围确认",
      owner: "客户成功 / 客户项目负责人",
      detail: "记录本次商用交付最终覆盖场景、数据边界、排除项和验收口径。"
    },
    {
      label: "负责人确认",
      owner: "实施负责人 / 客户 IT",
      detail: "记录双方业务、技术、验收、风险升级和最终决策负责人。"
    },
    {
      label: "时间线确认",
      owner: "交付负责人",
      detail: "记录启动日、首周交付动作、周复盘节奏、验收节点和下一次会议时间。"
    },
    {
      label: "风险与下一步",
      owner: "Founder / Engineering Lead",
      detail: "记录未决风险、需要客户提供的材料、回滚条件和下一检查点。"
    }
  ];
  const demoPaidPilotKickoffRecapExport = [
    "LingBase 商用交付启动会纪要",
    "",
    "一、已锁定范围",
    "- 覆盖场景：",
    "- 数据边界：",
    "- 排除项：",
    "- 验收口径：",
    "",
    "二、双方负责人",
    "- 客户业务负责人：",
    "- 客户 IT 负责人：",
    "- LingBase 交付负责人：",
    "- 风险升级联系人：",
    "",
    "三、时间线与检查点",
    "- 启动日：",
    "- 首周交付动作：",
    "- 周复盘节奏：",
    "- 下一验收检查点：",
    "",
    "四、指标、风险与下一步",
    "- 成功指标：",
    "- 当前风险：",
    "- 客户需提供材料：",
    "- 下一步动作：",
    "",
    ...demoPaidPilotKickoffRecap.map((item, index) =>
      `${index + 1}. ${item.label}\n负责人：${item.owner}\n记录重点：${item.detail}`
    )
  ].join("\n");
  const demoPaidPilotWeeklyReview = [
    {
      label: "本周进展",
      owner: "客户成功 / 交付负责人",
      detail: "记录已完成交付、客户已确认事项、指标变化和业务价值信号。"
    },
    {
      label: "阻塞与风险",
      owner: "Engineering Lead / 客户 IT",
      detail: "记录技术阻塞、客户材料缺口、可靠性风险、合规风险和升级路径。"
    },
    {
      label: "负责人动作",
      owner: "双方项目负责人",
      detail: "明确客户侧、LingBase 侧各自下周动作、截止时间和交付物。"
    },
    {
      label: "客户信心",
      owner: "Founder / 销售负责人",
      detail: "评估客户信心、续费或扩容可能性、决策链变化和需要补强的话术。"
    }
  ];
  const demoPaidPilotWeeklyReviewExport = [
    "LingBase 商用交付周复盘",
    "",
    "一、本周进展",
    "- 已完成交付：",
    "- 客户已确认：",
    "- 指标变化：",
    "- 业务价值信号：",
    "",
    "二、阻塞与风险",
    "- 当前阻塞：",
    "- 风险等级：",
    "- 影响范围：",
    "- 升级路径：",
    "",
    "三、下周负责人动作",
    "- 客户侧动作：",
    "- LingBase 动作：",
    "- 截止时间：",
    "- 交付物：",
    "",
    "四、客户信心与商业判断",
    "- 客户信心：",
    "- 决策链变化：",
    "- 扩容或续费信号：",
    "- 需要补强：",
    "",
    ...demoPaidPilotWeeklyReview.map((item, index) =>
      `${index + 1}. ${item.label}\n负责人：${item.owner}\n复盘重点：${item.detail}`
    )
  ].join("\n");
  const demoPaidPilotRiskEscalationWeeklyReport = [
    {
      label: "阻塞事项",
      owner: "交付负责人",
      detail: "列出本周仍未解决的技术、客户材料、验收、合规或决策阻塞。"
    },
    {
      label: "影响范围",
      owner: "Engineering Lead",
      detail: "说明阻塞对商用时间线、客户体验、数据安全、可靠性和商业转化的影响。"
    },
    {
      label: "决策请求",
      owner: "Founder / 客户决策人",
      detail: "明确需要谁在什么时间前做出价格、范围、资源、回滚或升级决策。"
    },
    {
      label: "恢复动作",
      owner: "客户成功 / Reliability Operator",
      detail: "记录下一步恢复动作、负责人、截止时间、验证方式和客户沟通口径。"
    }
  ];
  const demoPaidPilotRiskEscalationWeeklyReportExport = [
    "LingBase 商用交付风险升级周报",
    "",
    "一、本周阻塞事项",
    "- 阻塞编号：",
    "- 阻塞类型：技术 / 客户材料 / 验收 / 合规 / 商业决策",
    "- 当前状态：",
    "- 已尝试动作：",
    "",
    "二、影响范围",
    "- 影响时间线：",
    "- 影响客户体验：",
    "- 影响可靠性或数据安全：",
    "- 影响成交、续费或扩容：",
    "",
    "三、需要决策",
    "- 决策人：",
    "- 决策内容：",
    "- 最晚时间：",
    "- 不决策后果：",
    "",
    "四、恢复动作与客户沟通",
    "- LingBase 下一步：",
    "- 客户下一步：",
    "- 验证方式：",
    "- 对客户说法：",
    "",
    ...demoPaidPilotRiskEscalationWeeklyReport.map((item, index) =>
      `${index + 1}. ${item.label}\n负责人：${item.owner}\n升级重点：${item.detail}`
    )
  ].join("\n");
  const demoPaidPilotAcceptancePrepChecklist = [
    {
      label: "证据材料",
      owner: "客户成功 / 交付负责人",
      detail: "整理演示截图、API 调用记录、业务闭环样例、客户确认记录和交付物链接。"
    },
    {
      label: "指标证明",
      owner: "Engineering Lead / Reliability Operator",
      detail: "准备成功指标、可靠性结果、支持响应、风险恢复记录和异常说明。"
    },
    {
      label: "验收签字",
      owner: "销售负责人 / 客户项目负责人",
      detail: "确认客户业务负责人、IT 负责人、验收负责人和内部负责人是否具备签字条件。"
    },
    {
      label: "转化下一步",
      owner: "Founder / 客户成功",
      detail: "明确扩容、续费、私有化部署、暂停观察或风险修复的下一步路径。"
    }
  ];
  const demoPaidPilotAcceptancePrepChecklistExport = [
    "LingBase 商用交付验收准备清单",
    "",
    "一、验收证据",
    "- 业务闭环样例：",
    "- API / Dashboard 记录：",
    "- 客户确认记录：",
    "- 交付物链接：",
    "",
    "二、指标证明",
    "- 成功指标结果：",
    "- 可靠性结果：",
    "- 支持响应记录：",
    "- 异常和恢复说明：",
    "",
    "三、签字条件",
    "- 客户业务负责人：",
    "- 客户 IT 负责人：",
    "- 客户验收负责人：",
    "- LingBase 负责人：",
    "",
    "四、转化下一步",
    "- 建议路径：扩容 / 续费 / 私有化部署 / 暂停观察 / 风险修复",
    "- 商业机会：",
    "- 未决风险：",
    "- 下一次决策会议：",
    "",
    ...demoPaidPilotAcceptancePrepChecklist.map((item, index) =>
      `${index + 1}. ${item.label}\n负责人：${item.owner}\n准备重点：${item.detail}`
    )
  ].join("\n");
  const demoPaidPilotConversionRecommendation = [
    {
      label: "扩容",
      owner: "Founder / 销售负责人",
      detail: "当核心指标达标、客户信心高、业务场景仍有增量需求时，建议扩大用户、场景或调用量。"
    },
    {
      label: "续费",
      owner: "客户成功 / 客户项目负责人",
      detail: "当商用价值明确但客户暂不扩容时，建议续费保持当前范围并继续沉淀使用数据。"
    },
    {
      label: "私有化部署",
      owner: "Engineering Lead / 客户 IT",
      detail: "当客户对数据边界、内网、审计或系统集成有明确要求时，转入私有化部署评估。"
    },
    {
      label: "风险修复",
      owner: "Reliability Operator / 交付负责人",
      detail: "当关键指标未达标或客户信心不足时，先进入风险修复，明确恢复动作和二次验收时间。"
    }
  ];
  const demoPaidPilotConversionRecommendationExport = [
    "LingBase 商用交付转化建议",
    "",
    "一、验收结论",
    "- 客户是否验收通过：",
    "- 达标指标：",
    "- 未达标指标：",
    "- 客户信心：高 / 中 / 低",
    "",
    "二、推荐路径",
    "- 扩容：适合 / 不适合，原因：",
    "- 续费：适合 / 不适合，原因：",
    "- 私有化部署：适合 / 不适合，原因：",
    "- 风险修复：需要 / 不需要，原因：",
    "",
    "三、商业下一步",
    "- 推荐报价或范围：",
    "- 需要客户确认：",
    "- 需要 LingBase 准备：",
    "- 下一次决策会议：",
    "",
    "四、风险说明",
    "- 残余风险：",
    "- 不推进的损失：",
    "- 继续推进的条件：",
    "- 内部负责人：",
    "",
    ...demoPaidPilotConversionRecommendation.map((item, index) =>
      `${index + 1}. ${item.label}\n负责人：${item.owner}\n判断重点：${item.detail}`
    )
  ].join("\n");
  const demoPaidPilotCustomerSuccessHandoff = [
    {
      label: "交接对象",
      owner: "销售负责人 / 客户成功",
      detail: "确认客户业务负责人、IT 负责人、日常使用负责人、续费或扩容决策人。"
    },
    {
      label: "支持节奏",
      owner: "客户成功 / 支持负责人",
      detail: "明确周会、问题响应、故障升级、产品反馈和月度复盘节奏。"
    },
    {
      label: "持续指标",
      owner: "客户成功 / Engineering Lead",
      detail: "跟踪使用量、成功业务闭环、稳定性、支持响应、客户满意度和扩容信号。"
    },
    {
      label: "开放风险",
      owner: "Reliability Operator / 交付负责人",
      detail: "列出仍需关闭的技术风险、客户依赖、合规事项、私有化准备和商业承诺边界。"
    }
  ];
  const demoPaidPilotCustomerSuccessHandoffExport = [
    "LingBase 商用交付客户成功交接包",
    "",
    "一、交接对象",
    "- 客户业务负责人：",
    "- 客户 IT 负责人：",
    "- 日常使用负责人：",
    "- 续费或扩容决策人：",
    "",
    "二、支持节奏",
    "- 周会节奏：",
    "- 问题响应承诺：",
    "- 故障升级路径：",
    "- 产品反馈入口：",
    "",
    "三、持续指标",
    "- 使用量指标：",
    "- 业务闭环指标：",
    "- 稳定性指标：",
    "- 客户满意度或信心：",
    "",
    "四、开放风险与下一步",
    "- 未关闭风险：",
    "- 客户依赖：",
    "- LingBase 依赖：",
    "- 下一次复盘时间：",
    "",
    ...demoPaidPilotCustomerSuccessHandoff.map((item, index) =>
      `${index + 1}. ${item.label}\n负责人：${item.owner}\n交接重点：${item.detail}`
    )
  ].join("\n");
  const demoCustomerSuccessMonthlyReview = [
    {
      label: "使用情况",
      owner: "客户成功",
      detail: "复盘本月活跃项目、API 调用、核心用户、关键场景和使用变化。"
    },
    {
      label: "价值交付",
      owner: "销售负责人 / 客户业务负责人",
      detail: "确认本月完成的业务闭环、节省时间、降低风险、提升交付效率或客户认可。"
    },
    {
      label: "服务质量",
      owner: "支持负责人 / Reliability Operator",
      detail: "复盘响应时效、故障处理、未关闭问题、客户满意度和服务改进项。"
    },
    {
      label: "扩容机会",
      owner: "Founder / 客户成功",
      detail: "识别新增场景、更多用户、私有化需求、续费信号和需要创始人介入的机会。"
    }
  ];
  const demoCustomerSuccessMonthlyReviewExport = [
    "LingBase 客户成功月度复盘",
    "",
    "一、使用情况",
    "- 活跃项目：",
    "- API 调用或关键使用量：",
    "- 核心用户：",
    "- 使用变化：",
    "",
    "二、价值交付",
    "- 完成业务闭环：",
    "- 客户认可：",
    "- 节省时间或成本：",
    "- 降低风险：",
    "",
    "三、服务质量",
    "- 支持响应：",
    "- 故障或异常：",
    "- 未关闭问题：",
    "- 改进动作：",
    "",
    "四、扩容机会与下月计划",
    "- 新增场景：",
    "- 续费或扩容信号：",
    "- 需要客户确认：",
    "- 下月负责人动作：",
    "",
    ...demoCustomerSuccessMonthlyReview.map((item, index) =>
      `${index + 1}. ${item.label}\n负责人：${item.owner}\n复盘重点：${item.detail}`
    )
  ].join("\n");
  const demoCustomerSuccessExpansionBrief = [
    {
      label: "新增场景",
      owner: "客户成功 / 客户业务负责人",
      detail: "记录客户本月提出的新业务场景、使用痛点、关联部门和预计业务价值。"
    },
    {
      label: "更多用户",
      owner: "销售负责人 / 客户项目负责人",
      detail: "判断是否适合扩大到更多团队、角色、门店、子公司或外部协作方。"
    },
    {
      label: "私有化需求",
      owner: "Engineering Lead / 客户 IT",
      detail: "识别内网部署、审计、数据边界、系统集成和客户安全评审需求。"
    },
    {
      label: "商业时机",
      owner: "Founder / 销售负责人",
      detail: "确认预算窗口、决策链变化、报价时机、创始人跟进动作和不推进风险。"
    }
  ];
  const demoCustomerSuccessExpansionBriefExport = [
    "LingBase 客户成功扩容机会简报",
    "",
    "一、新增场景",
    "- 场景名称：",
    "- 业务部门：",
    "- 当前痛点：",
    "- 预计价值：",
    "",
    "二、更多用户",
    "- 可扩展团队：",
    "- 新增角色：",
    "- 使用边界：",
    "- 培训或支持需求：",
    "",
    "三、私有化或集成需求",
    "- 数据边界：",
    "- 内网或审计要求：",
    "- 系统集成对象：",
    "- 安全评审状态：",
    "",
    "四、商业跟进",
    "- 预算窗口：",
    "- 决策人：",
    "- 推荐报价或范围：",
    "- 创始人跟进动作：",
    "",
    ...demoCustomerSuccessExpansionBrief.map((item, index) =>
      `${index + 1}. ${item.label}\n负责人：${item.owner}\n简报重点：${item.detail}`
    )
  ].join("\n");
  const demoCustomerSuccessRenewalRiskBrief = [
    {
      label: "使用下降",
      owner: "客户成功",
      detail: "识别活跃项目、API 调用、核心用户或关键场景的下降趋势和触发原因。"
    },
    {
      label: "支持未闭环",
      owner: "支持负责人 / Reliability Operator",
      detail: "列出未关闭问题、重复故障、响应超时、客户不满和需要升级的服务缺口。"
    },
    {
      label: "价值证明不足",
      owner: "销售负责人 / 客户业务负责人",
      detail: "判断客户是否看不到业务价值、节省效果、风险降低或管理层认可。"
    },
    {
      label: "预算风险",
      owner: "Founder / 销售负责人",
      detail: "确认预算窗口、采购流程、竞品影响、合同风险和续费恢复动作。"
    }
  ];
  const demoCustomerSuccessRenewalRiskBriefExport = [
    "LingBase 客户成功续费风险简报",
    "",
    "一、使用下降",
    "- 下降指标：",
    "- 影响用户：",
    "- 触发原因：",
    "- 是否需要客户访谈：",
    "",
    "二、支持未闭环",
    "- 未关闭问题：",
    "- 重复故障：",
    "- 响应风险：",
    "- 升级负责人：",
    "",
    "三、价值证明不足",
    "- 客户未感知价值：",
    "- 缺少的数据或案例：",
    "- 需要补充的复盘材料：",
    "- 管理层沟通动作：",
    "",
    "四、预算与恢复动作",
    "- 预算窗口：",
    "- 采购或合同风险：",
    "- 竞品或替代方案：",
    "- 恢复动作和截止时间：",
    "",
    ...demoCustomerSuccessRenewalRiskBrief.map((item, index) =>
      `${index + 1}. ${item.label}\n负责人：${item.owner}\n风险重点：${item.detail}`
    )
  ].join("\n");
  const demoCustomerSuccessRecoveryPlan = [
    {
      label: "使用恢复",
      owner: "客户成功 / 客户项目负责人",
      detail: "安排关键用户回访、场景重启、使用培训和下周最低活跃目标。"
    },
    {
      label: "支持闭环",
      owner: "支持负责人 / Reliability Operator",
      detail: "关闭未解决问题，明确故障复盘、修复验收、响应承诺和升级路径。"
    },
    {
      label: "价值证明",
      owner: "销售负责人 / 客户业务负责人",
      detail: "补齐业务价值数据、节省案例、风险降低证据和管理层可读复盘材料。"
    },
    {
      label: "高层沟通",
      owner: "Founder / 销售负责人",
      detail: "安排创始人或负责人沟通，确认续费障碍、预算窗口、决策人和保护动作。"
    }
  ];
  const demoCustomerSuccessRecoveryPlanExport = [
    "LingBase 客户成功挽回计划",
    "",
    "一、使用恢复",
    "- 关键用户：",
    "- 需要重启的场景：",
    "- 培训或陪跑动作：",
    "- 下周最低活跃目标：",
    "",
    "二、支持闭环",
    "- 未解决问题：",
    "- 修复负责人：",
    "- 验收方式：",
    "- 对客户承诺：",
    "",
    "三、价值证明",
    "- 需要补齐的数据：",
    "- 可展示案例：",
    "- 管理层材料：",
    "- 价值复盘时间：",
    "",
    "四、高层沟通与续费保护",
    "- 需要参与的人：",
    "- 续费障碍：",
    "- 预算窗口：",
    "- 下一次决策动作：",
    "",
    ...demoCustomerSuccessRecoveryPlan.map((item, index) =>
      `${index + 1}. ${item.label}\n负责人：${item.owner}\n挽回动作：${item.detail}`
    )
  ].join("\n");
  const demoCustomerChurnWarningRules = [
    {
      label: "使用预警",
      owner: "客户成功",
      detail: "连续两周活跃项目、API 调用、核心用户或关键场景明显下降时触发。"
    },
    {
      label: "支持预警",
      owner: "支持负责人 / Reliability Operator",
      detail: "关键问题超过约定时间未关闭、重复故障出现或客户明确表达不满时触发。"
    },
    {
      label: "互动预警",
      owner: "销售负责人 / 客户成功",
      detail: "客户负责人不参加复盘、不回复关键确认或决策链出现降温时触发。"
    },
    {
      label: "商业预警",
      owner: "Founder / 销售负责人",
      detail: "价值证明不足、预算窗口延后、采购流程停滞或竞品介入时触发。"
    }
  ];
  const demoCustomerChurnWarningRulesExport = [
    "LingBase 客户流失预警规则",
    "",
    "一、使用预警",
    "- 触发信号：活跃项目 / API 调用 / 核心用户 / 关键场景下降",
    "- 观察周期：",
    "- 当前证据：",
    "- 触发后动作：启动客户成功挽回计划",
    "",
    "二、支持预警",
    "- 触发信号：未关闭问题 / 重复故障 / 响应超时 / 客户不满",
    "- 影响范围：",
    "- 升级负责人：",
    "- 触发后动作：进入支持闭环和故障复盘",
    "",
    "三、互动预警",
    "- 触发信号：不参会 / 不回复 / 决策人缺席 / 项目优先级下降",
    "- 关键联系人：",
    "- 恢复动作：",
    "- 触发后动作：安排负责人或创始人沟通",
    "",
    "四、商业预警",
    "- 触发信号：价值证明不足 / 预算延后 / 采购停滞 / 竞品介入",
    "- 商业影响：",
    "- 需要补强：",
    "- 触发后动作：补齐价值证明和续费保护动作",
    "",
    ...demoCustomerChurnWarningRules.map((item, index) =>
      `${index + 1}. ${item.label}\n负责人：${item.owner}\n触发规则：${item.detail}`
    )
  ].join("\n");
  const commercialLaunchInternalChecklist = [
    {
      label: "产品就绪",
      owner: "Product Operator / Engineering Lead",
      detail: "确认核心项目、API 密钥、认证、数据表、存储、SDK、Dashboard 和文档可稳定演示。"
    },
    {
      label: "生产验证",
      owner: "Reliability Operator",
      detail: "确认 Docker E2E、备份恢复、日志监控、限流、权限边界和生产环境变量。"
    },
    {
      label: "支持运营",
      owner: "客户成功 / 支持负责人",
      detail: "确认工单入口、响应节奏、故障升级、客户成功复盘、流失预警和挽回计划。"
    },
    {
      label: "销售资产",
      owner: "销售负责人 / Founder",
      detail: "确认演示脚本、内测邀请、报价边界、商用交付材料、案例话术和续费扩容动作。"
    },
    {
      label: "创始人审批",
      owner: "Founder",
      detail: "确认域名备案、服务商、定价、合同、收款开票、公开定位和上线窗口。"
    }
  ];
  const commercialLaunchInternalChecklistExport = [
    "LingBase 商用上线内部检查清单",
    "",
    "一、产品就绪",
    "- 核心功能可演示：",
    "- SDK / Quickstart：",
    "- Dashboard 关键流程：",
    "- 文档和交接材料：",
    "",
    "二、生产验证",
    "- Docker E2E：",
    "- 备份恢复：",
    "- 日志监控：",
    "- 权限和限流：",
    "",
    "三、支持运营",
    "- 工单入口：",
    "- 响应节奏：",
    "- 故障升级：",
    "- 客户成功复盘：",
    "",
    "四、销售资产",
    "- 演示脚本：",
    "- 内测邀请：",
    "- 报价边界：",
    "- 商用和转化材料：",
    "",
    "五、需要创始人审批",
    "- 域名 / 备案：",
    "- 服务商 / 密钥：",
    "- 定价 / 合同 / 收款开票：",
    "- 公开定位 / 上线窗口：",
    "",
    ...commercialLaunchInternalChecklist.map((item, index) =>
      `${index + 1}. ${item.label}\n负责人：${item.owner}\n检查重点：${item.detail}`
    )
  ].join("\n");
  const firstCustomerPilotSop = [
    {
      label: "线索进入",
      owner: "销售负责人 / Founder",
      detail: "记录客户来源、联系人、业务场景、AI 应用后端需求、预算信号和下一次沟通时间。"
    },
    {
      label: "客户筛选",
      owner: "Product Operator / 客户成功",
      detail: "判断客户是否有真实项目、明确数据边界、商用负责人、验收指标和付费可能。"
    },
    {
      label: "演示推进",
      owner: "销售负责人 / Engineering Lead",
      detail: "安排 10 分钟演示，记录痛点、技术问题、采购顾虑、商用范围和决策链。"
    },
    {
      label: "商用交付",
      owner: "Founder / 交付负责人",
      detail: "锁定商用范围、周期、负责人、周复盘节奏、验收指标、风险边界和报价口径。"
    },
    {
      label: "验收转化",
      owner: "客户成功 / 销售负责人",
      detail: "准备验收证据，判断扩容、续费、私有化部署或风险修复，并安排下一次商业动作。"
    }
  ];
  const firstCustomerPilotSopExport = [
    "LingBase 首批客户商用 SOP",
    "",
    "一、线索进入",
    "- 客户来源：",
    "- 联系人和角色：",
    "- AI 应用或后端需求：",
    "- 下一次沟通时间：",
    "",
    "二、客户筛选",
    "- 是否有真实项目：",
    "- 商用负责人：",
    "- 数据边界：",
    "- 验收指标：",
    "",
    "三、演示推进",
    "- 演示时间：",
    "- 演示重点：",
    "- 客户痛点：",
    "- 决策链和顾虑：",
    "",
    "四、商用交付",
    "- 商用范围：",
    "- 商用周期：",
    "- 双方负责人：",
    "- 周复盘节奏：",
    "",
    "五、验收转化",
    "- 验收证据：",
    "- 推荐转化路径：",
    "- 未关闭风险：",
    "- 下一步商业动作：",
    "",
    ...firstCustomerPilotSop.map((item, index) =>
      `${index + 1}. ${item.label}\n负责人：${item.owner}\n执行重点：${item.detail}`
    )
  ].join("\n");
  const salesDemoScriptPackage = [
    {
      label: "开场定位",
      owner: "Founder / 销售负责人",
      detail: "用 60 秒说明 LingBase 是面向中国团队的 AI 应用后端底座，重点解决可落地、可交付、可运营。"
    },
    {
      label: "客户确认",
      owner: "销售负责人",
      detail: "确认客户当前 AI 项目、数据边界、上线压力、团队角色、已有工具和最急的交付阻塞。"
    },
    {
      label: "演示路径",
      owner: "Engineering Lead / Product Operator",
      detail: "按项目创建、数据服务、认证权限、自动化总控台、交付模板和本地化运营材料顺序演示。"
    },
    {
      label: "异议处理",
      owner: "Founder / 客户成功",
      detail: "回应国内可用性、私有化、数据安全、价格、迁移成本和是否能替代现有工具的顾虑。"
    },
    {
      label: "下一步收口",
      owner: "销售负责人 / Founder",
      detail: "把客户反馈转成商用范围、验收指标、商用交付报价、双方负责人和下次会议时间。"
    }
  ];
  const salesDemoScriptPackageExport = [
    "LingBase 销售演示脚本包",
    "",
    "一、60 秒开场",
    "我们做的是面向中国团队的 AI 应用后端底座。不是只给开发者一个数据库，而是把认证、数据、自动化运营、交付模板和 AI 员工总控台放在一起，让 AI 应用能更快从演示走到真实交付。",
    "",
    "二、客户确认问题",
    "- 你们现在最想落地的 AI 应用是什么？",
    "- 数据、权限、部署、运营里最卡的是哪一环？",
    "- 这个项目有没有明确上线时间和负责人？",
    "- 如果商用成功，验收指标是什么？",
    "",
    "三、现场演示路径",
    "- 项目和 API 能力：创建项目、接口、密钥和状态总览",
    "- 数据和权限：表结构、认证、安全边界和本地化部署口径",
    "- 运营控制台：队列、运行记录、审批门槛和交接日志",
    "- 商业交付：上线清单、客户商用 SOP、客户成功预警和复制模板",
    "",
    "四、常见异议回应",
    "- 国内可用性：优先支持国内可达模型、私有化和服务商替换",
    "- 数据安全：按项目隔离、密钥管控、审计记录和可部署边界",
    "- 成本顾虑：先做商用交付，用明确验收指标判断是否扩容",
    "- 替代疑问：不是复制海外通用后端平台，而是融合中国客户交付、AI 员工和运营闭环",
    "",
    "五、下一步收口",
    "- 商用范围：",
    "- 验收指标：",
    "- 商用周期：",
    "- 双方负责人：",
    "- 下次会议时间：",
    "- 需要创始人确认：",
    "",
    ...salesDemoScriptPackage.map((item, index) =>
      `${index + 1}. ${item.label}\n负责人：${item.owner}\n执行重点：${item.detail}`
    )
  ].join("\n");
  const firstDealPilotProposalPackage = [
    {
      label: "商用范围",
      owner: "销售负责人 / Product Operator",
      detail: "把客户需求收敛成 1 个核心业务场景、2 到 3 个关键能力和明确不做的边界。"
    },
    {
      label: "成功指标",
      owner: "客户成功 / Founder",
      detail: "定义验收指标、业务证据、上线时间、客户负责人和每周复盘要看的数据。"
    },
    {
      label: "交付排期",
      owner: "Engineering Lead / 交付负责人",
      detail: "拆成准备、配置、联调、演示、试运行、验收 6 个阶段，并写明双方输入物。"
    },
    {
      label: "价格锚点",
      owner: "Founder / 销售负责人",
      detail: "给出商用交付价格、包含内容、超出范围计费、续费路径和扩容口径。"
    },
    {
      label: "审批收口",
      owner: "Founder",
      detail: "列出需要创始人确认的报价、承诺、交付风险、客户可公开程度和合同下一步。"
    }
  ];
  const firstDealPilotProposalPackageExport = [
    "LingBase 首单商用交付方案包",
    "",
    "一、商用范围",
    "- 核心业务场景：",
    "- 本次交付能力：",
    "- 明确不做的边界：",
    "- 客户现有系统或数据来源：",
    "",
    "二、成功指标",
    "- 验收指标：",
    "- 业务证据：",
    "- 上线时间：",
    "- 客户负责人：",
    "- 每周复盘数据：",
    "",
    "三、交付排期",
    "- 准备阶段：",
    "- 配置阶段：",
    "- 联调阶段：",
    "- 演示阶段：",
    "- 试运行阶段：",
    "- 验收阶段：",
    "",
    "四、价格锚点",
    "- 商用交付价格：",
    "- 包含内容：",
    "- 超出范围计费：",
    "- 续费路径：",
    "- 扩容口径：",
    "",
    "五、审批收口",
    "- 需要创始人确认的报价：",
    "- 需要创始人确认的交付承诺：",
    "- 未关闭风险：",
    "- 是否可作为案例：",
    "- 合同或付款下一步：",
    "",
    ...firstDealPilotProposalPackage.map((item, index) =>
      `${index + 1}. ${item.label}\n负责人：${item.owner}\n执行重点：${item.detail}`
    )
  ].join("\n");
  const firstDealContractPaymentChecklist = [
    {
      label: "合同条款",
      owner: "Founder / 法务顾问",
      detail: "确认主体信息、服务范围、交付边界、知识产权、保密、违约、终止和争议处理。"
    },
    {
      label: "发票流程",
      owner: "财务负责人 / Founder",
      detail: "确认开票主体、税号、发票类型、开票时间、付款账户和客户内部付款流程。"
    },
    {
      label: "付款触发",
      owner: "销售负责人 / 客户成功",
      detail: "写清预付款、启动条件、验收付款、逾期处理、暂停交付和续费触发条件。"
    },
    {
      label: "交付承诺",
      owner: "Engineering Lead / 交付负责人",
      detail: "对齐交付物、响应时限、数据边界、排除事项、验收证据和风险升级路径。"
    },
    {
      label: "审批归档",
      owner: "Founder",
      detail: "归档合同版本、报价、客户确认、付款截图、发票记录、交付承诺和上线审批。"
    }
  ];
  const firstDealContractPaymentChecklistExport = [
    "LingBase 首单合同与收款检查清单",
    "",
    "一、合同条款",
    "- 合同主体：",
    "- 服务范围：",
    "- 交付边界：",
    "- 知识产权：",
    "- 保密条款：",
    "- 违约和终止：",
    "",
    "二、发票流程",
    "- 开票主体：",
    "- 客户税号：",
    "- 发票类型：",
    "- 开票时间：",
    "- 收款账户：",
    "- 客户内部付款流程：",
    "",
    "三、付款触发",
    "- 预付款比例或金额：",
    "- 启动条件：",
    "- 验收付款条件：",
    "- 逾期处理：",
    "- 暂停交付条件：",
    "- 续费触发条件：",
    "",
    "四、交付承诺",
    "- 交付物：",
    "- 响应时限：",
    "- 数据边界：",
    "- 排除事项：",
    "- 验收证据：",
    "- 风险升级路径：",
    "",
    "五、审批归档",
    "- 合同版本：",
    "- 报价版本：",
    "- 客户确认记录：",
    "- 付款截图或银行回单：",
    "- 发票记录：",
    "- 创始人最终确认：",
    "",
    ...firstDealContractPaymentChecklist.map((item, index) =>
      `${index + 1}. ${item.label}\n负责人：${item.owner}\n检查重点：${item.detail}`
    )
  ].join("\n");
  const filteredDemoReadinessChecks = demoReadiness?.checks.filter((check) =>
    demoReadinessFilter === "all" ? true : check.status === demoReadinessFilter
  ).sort((left, right) => {
    const priorityOrder = { high: 0, medium: 1, low: 2 };
    return priorityOrder[left.recoveryAction.priority] - priorityOrder[right.recoveryAction.priority];
  }) ?? [];
  const filteredDemoReadinessHistory = demoReadiness?.history.filter((entry) =>
    demoReadinessFilter === "all" ? true : entry.status === demoReadinessFilter
  ) ?? [];
  const demoPrepOwnerFilterOptions: Array<{ label: string; value: DemoPrepOwnerFilter }> = [
    { label: "全部负责人", value: "all" },
    ...Array.from(new Set(demoReadiness?.prepChecklist.map((item) => item.ownerRole) ?? [])).map((ownerRole) => ({
      label: ownerRole,
      value: ownerRole
    }))
  ];
  const filteredDemoPrepChecklist = demoReadiness?.prepChecklist.filter((item) =>
    (demoPrepFilter === "all" ? true : item.state === demoPrepFilter) &&
    (demoPrepOwnerFilter === "all" ? true : item.ownerRole === demoPrepOwnerFilter)
  ) ?? [];
  const activeDemoPrepFilterLabel = demoPrepFilterOptions.find((option) => option.value === demoPrepFilter)?.label ?? "当前筛选";
  const activeDemoPrepOwnerFilterLabel = demoPrepOwnerFilterOptions.find((option) => option.value === demoPrepOwnerFilter)?.label ?? "当前负责人";
  const demoPrepChecklistExport = demoReadiness ? [
    `演示前清单（${activeDemoPrepFilterLabel} / ${activeDemoPrepOwnerFilterLabel} ${filteredDemoPrepChecklist.length}/${demoReadiness.prepChecklist.length}）`,
    ...filteredDemoPrepChecklist.map((item, index) =>
      `${index + 1}. ${prepStateLabel[item.state]} / ${recoveryPriorityLabel[item.priority]} / ${item.label}: ${item.action}\n负责人：${item.ownerRole}\n责任重点：${item.ownerFocus}\n状态说明：${item.stateDetail}\n命令或提示：${item.command}\nRunbook：${item.docPath}`
    )
  ].join("\n") : "";
  const groupedDemoPrepChecklistExport = demoReadiness ? [
    `演示前清单按负责人分组（${activeDemoPrepFilterLabel} / ${activeDemoPrepOwnerFilterLabel} ${filteredDemoPrepChecklist.length}/${demoReadiness.prepChecklist.length}）`,
    ...demoPrepOwnerFilterOptions
      .filter((option) => option.value !== "all")
      .map((option) => {
        const ownerItems = filteredDemoPrepChecklist.filter((item) => item.ownerRole === option.value);

        if (ownerItems.length === 0) {
          return "";
        }

        return [
          "",
          `${option.label}（${ownerItems.length}项）`,
          ...ownerItems.map((item, index) =>
            `${index + 1}. ${prepStateLabel[item.state]} / ${recoveryPriorityLabel[item.priority]} / ${item.label}\n责任重点：${item.ownerFocus}\n处理动作：${item.action}\n状态说明：${item.stateDetail}\n命令或提示：${item.command}\nRunbook：${item.docPath}`
          )
        ].join("\n");
      })
      .filter(Boolean)
  ].join("\n") : "";
  const showDemoReadinessBlockers = demoReadinessFilter === "all" || demoReadinessFilter === "blocked";
  const showDemoReadinessWarnings = demoReadinessFilter === "all" || demoReadinessFilter === "warning";

  return (
    <section className="control-console">
      <div className="panel control-hero">
        <div className="panel-heading">
          <div>
            <p>AI 团队执行中心</p>
            <h2>项目总控台</h2>
          </div>
          <PlayCircle size={22} />
        </div>
        <div className="control-metrics">
          <MetricTile
            label="自动执行"
            value={props.automationStatus?.mode.toUpperCase() ?? "LOCAL"}
            detail={props.automationStatus?.cadence ?? "本地演示数据"}
          />
          <MetricTile
            label="可自动做"
            value={`${props.automationStatus?.health.availableCapabilities ?? capabilities.filter((capability) => capability.status === "available").length}`}
            detail="当前 AI 员工可自行推进的能力"
          />
          <MetricTile
            label="需你拍板"
            value={`${props.automationStatus?.health.approvalRequests ?? approvalRequests.length}`}
            detail="需要负责人确认的事项"
          />
          <MetricTile
            label="受阻"
            value={`${props.automationStatus?.health.blockedItems ?? queue.filter((item) => item.status === "blocked").length}`}
            detail="等待环境、账号或审批的事项"
          />
          <MetricTile label="提醒" value={`${activeWarnings.length}`} detail="上线前需要处理的运行项" />
        </div>
        <div className="control-command">
          <code>{automationCommand}</code>
          <button type="button" disabled={props.disabled} onClick={() => void props.copyText(automationCommand)}>
            复制指令
          </button>
        </div>
        {props.automationStatus ? (
          <div className="control-summary">
            <span>最近完成：{props.automationStatus.lastCompletedCommit}</span>
            <span>下一步：{props.automationStatus.nextRecommendedAction}</span>
          </div>
        ) : null}
        {demoReadiness ? (
          <div className={`demo-readiness ${demoReadiness.status}`}>
            <div className="demo-readiness-title">
              <div>
                <small>演示状态</small>
                <strong>{demoReadiness.title}</strong>
                <span>{demoReadiness.summary}</span>
              </div>
              <div className="demo-readiness-actions">
                <em>{demoReadiness.status}</em>
                <button type="button" disabled={props.disabled} onClick={() => void props.copyText(demoReadinessHandoff)}>
                  复制交接摘要
                </button>
              </div>
            </div>
            {demoExecutiveSummary ? (
              <div className="demo-executive-summary">
                <div>
                  <small>执行摘要</small>
                  <strong>{demoExecutiveSummary.headline}</strong>
                  <span>{demoExecutiveSummary.topRisk}</span>
                </div>
                <div className="demo-executive-metrics">
                  <span>待处理 {demoExecutiveSummary.pendingCount}</span>
                  <span>待复验 {demoExecutiveSummary.recheckCount}</span>
                  <span>已就绪 {demoExecutiveSummary.readyCount}</span>
                </div>
                <div className="demo-executive-owner">
                  <small>下一负责人</small>
                  <strong>{demoExecutiveSummary.nextOwner}</strong>
                </div>
                <button type="button" disabled={props.disabled} onClick={() => void props.copyText(demoExecutiveSummaryExport)}>
                  复制执行摘要
                </button>
              </div>
            ) : null}
            {demoRiskExplanation ? (
              <div className={`demo-risk-explanation ${demoRiskExplanation.level}`}>
                <div>
                  <small>风险解释</small>
                  <strong>{demoRiskExplanation.plainReason}</strong>
                  <span>{demoRiskExplanation.customerImpact}</span>
                </div>
                <div>
                  <small>降级方案</small>
                  <span>{demoRiskExplanation.downgradePath}</span>
                </div>
                <div>
                  <small>审批边界</small>
                  <span>{demoRiskExplanation.approvalNeeded}</span>
                </div>
                <div>
                  <small>客户话术</small>
                  {demoRiskExplanation.talkingPoints.map((point) => (
                    <span key={point}>{point}</span>
                  ))}
                </div>
                <div className="demo-risk-actions">
                  <em>{demoRiskExplanation.ownerRole}</em>
                  <button type="button" disabled={props.disabled} onClick={() => void props.copyText(demoTalkingPointsExport)}>
                    复制客户话术
                  </button>
                </div>
              </div>
            ) : null}
            {demoFollowUpActions.length > 0 ? (
              <div className="demo-follow-up">
                <div className="demo-follow-up-title">
                  <small>会后行动</small>
                  <button type="button" disabled={props.disabled} onClick={() => void props.copyText(demoFollowUpExport)}>
                    复制会后行动
                  </button>
                </div>
                {demoFollowUpActions.map((action) => (
                  <article key={`${action.ownerRole}-${action.title}`} className="demo-follow-up-item">
                    <strong>{action.title}</strong>
                    <span>{action.ownerRole} - {action.timing}</span>
                    <small>{action.action}</small>
                    <small>{action.customerNote}</small>
                  </article>
                ))}
              </div>
            ) : null}
            {demoDebriefTemplate ? (
              <div className="demo-debrief">
                <div className="demo-debrief-title">
                  <small>{demoDebriefTemplate.title}</small>
                  <div className="demo-debrief-actions">
                    <button type="button" disabled={props.disabled} onClick={() => void props.copyText(demoDebriefExport)}>
                      复制复盘模板
                    </button>
                    <button type="button" disabled={props.disabled} onClick={() => void props.copyText(demoDebriefPackageExport)}>
                      复制复盘包
                    </button>
                    <button type="button" disabled={props.disabled} onClick={() => void props.copyText(demoDebriefRouteExport)}>
                      复制分发路线
                    </button>
                  </div>
                </div>
                <div className="demo-debrief-package-summary" aria-label="演示复盘包摘要">
                  {demoDebriefPackageSummary.map((item) => (
                    <span key={item.label}>
                      <small>{item.label}</small>
                      <strong>{item.value}</strong>
                    </span>
                  ))}
                </div>
                <div className="demo-debrief-owner-routes" aria-label="演示复盘包分发路线">
                  {demoDebriefOwnerRoutes.map((route) => (
                    <article key={route.title}>
                      <small>{route.title}</small>
                      <strong>{route.owner}</strong>
                      <span>{route.recipient}</span>
                      <em>{route.action}</em>
                    </article>
                  ))}
                </div>
                <div className="demo-customer-recap">
                  <div>
                    <small>客户会后纪要</small>
                    <strong>演示后可直接发送给客户的跟进草稿</strong>
                    <span>包含演示范围、当前边界、会后事项和生产承诺边界。</span>
                  </div>
                  <button type="button" disabled={props.disabled} onClick={() => void props.copyText(demoCustomerRecapDraft)}>
                    复制客户纪要
                  </button>
                  <button type="button" disabled={props.disabled} onClick={() => void props.copyText(demoRecapChecklistExport)}>
                    复制检查清单
                  </button>
                  <button type="button" disabled={props.disabled} onClick={() => void props.copyText(demoApprovalHandoffExport)}>
                    复制审批交接
                  </button>
                </div>
                <div className="demo-recap-send-checklist" aria-label="客户纪要发送前检查清单">
                  {demoRecapSendChecklist.map((item) => (
                    <span key={item.label}>
                      <small>{item.label}</small>
                      <strong>{item.detail}</strong>
                    </span>
                  ))}
                </div>
                <div className="demo-approval-handoff" aria-label="演示审批交接摘要">
                  {demoApprovalHandoffSummary.map((item) => (
                    <article key={item.label}>
                      <small>{item.label}</small>
                      <strong>{item.owner}</strong>
                      <span>{item.decision}</span>
                      <em>{item.blocker}</em>
                    </article>
                  ))}
                </div>
                <div className="demo-next-meeting-agenda" aria-label="下一次客户会议议程">
                  <div>
                    <small>下一次客户会议</small>
                    <strong>把纪要、审批和验证阻塞转成会议议程</strong>
                    <span>适合发给客户项目负责人、销售、实施和客户 IT 一起确认。</span>
                  </div>
                  <button type="button" disabled={props.disabled} onClick={() => void props.copyText(demoNextMeetingAgendaExport)}>
                    复制会议议程
                  </button>
                </div>
                <div className="demo-next-meeting-items">
                  {demoNextMeetingAgenda.map((item) => (
                    <article key={item.topic}>
                      <small>{item.topic}</small>
                      <strong>{item.owner}</strong>
                      <span>{item.outcome}</span>
                    </article>
                  ))}
                </div>
                <div className="demo-next-meeting-invite">
                  <div>
                    <small>会议邀约草稿</small>
                    <strong>可直接发给客户项目负责人和客户 IT</strong>
                    <span>包含会议目标、建议参会人和会前确认材料。</span>
                  </div>
                  <button type="button" disabled={props.disabled} onClick={() => void props.copyText(demoNextMeetingInviteDraft)}>
                    复制会议邀约
                  </button>
                </div>
                <div className="demo-next-meeting-prep">
                  <div>
                    <small>会前准备清单</small>
                    <strong>开会前团队必须准备的材料</strong>
                    <span>覆盖验证路径、客户场景、环境权限和会议材料。</span>
                  </div>
                  <button type="button" disabled={props.disabled} onClick={() => void props.copyText(demoNextMeetingPrepExport)}>
                    复制准备清单
                  </button>
                </div>
                <div className="demo-next-meeting-prep-items">
                  {demoNextMeetingPrepChecklist.map((item) => (
                    <article key={item.label}>
                      <small>{item.label}</small>
                      <strong>{item.owner}</strong>
                      <span>{item.detail}</span>
                    </article>
                  ))}
                </div>
                <div className="demo-validation-owner-matrix">
                  <div>
                    <small>验证责任人矩阵</small>
                    <strong>每个验证动作都绑定主责、协同和交付物</strong>
                    <span>适合会前同步给内部团队和客户侧项目负责人，减少验证会现场临时找人。</span>
                  </div>
                  <button type="button" disabled={props.disabled} onClick={() => void props.copyText(demoValidationOwnerMatrixExport)}>
                    复制责任矩阵
                  </button>
                </div>
                <div className="demo-validation-owner-items">
                  {demoValidationOwnerMatrix.map((item) => (
                    <article key={item.task}>
                      <small>{item.task}</small>
                      <strong>主责：{item.primary}</strong>
                      <span>协同：{item.support}</span>
                      <em>{item.deliverable}</em>
                    </article>
                  ))}
                </div>
                <div className="demo-validation-decision-log">
                  <div>
                    <small>客户验证决策记录</small>
                    <strong>把批准、待补充和阻塞事项留在同一张会后记录里</strong>
                    <span>适合会后发给创始人、销售、实施和客户侧项目负责人同步。</span>
                  </div>
                  <button type="button" disabled={props.disabled} onClick={() => void props.copyText(demoValidationDecisionLogExport)}>
                    复制决策记录
                  </button>
                </div>
                <div className="demo-validation-decision-items">
                  {demoValidationDecisionLog.map((item) => (
                    <article key={item.decision}>
                      <small>{item.status}</small>
                      <strong>{item.decision}</strong>
                      <span>负责人：{item.owner}</span>
                      <em>{item.nextStep}</em>
                    </article>
                  ))}
                </div>
                <div className="demo-validation-follow-up">
                  <div>
                    <small>会后跟进追踪器</small>
                    <strong>把每个会后动作绑定负责人、截止时间和客户侧下一步</strong>
                    <span>适合销售、实施、工程和客户成功每天同步验证推进状态。</span>
                  </div>
                  <button type="button" disabled={props.disabled} onClick={() => void props.copyText(demoValidationFollowUpExport)}>
                    复制跟进追踪
                  </button>
                </div>
                <div className="demo-validation-follow-up-items">
                  {demoValidationFollowUpTracker.map((item) => (
                    <article key={item.action}>
                      <small>{item.due}</small>
                      <strong>{item.action}</strong>
                      <span>负责人：{item.owner}</span>
                      <em>{item.customerNext}</em>
                    </article>
                  ))}
                </div>
                <div className="demo-follow-up-risk-escalation">
                  <div>
                    <small>跟进风险升级</small>
                    <strong>逾期、阻塞和需审批事项直接升级到对应负责人</strong>
                    <span>适合每天站会或客户群同步前检查，避免验证事项沉没。</span>
                  </div>
                  <button type="button" disabled={props.disabled} onClick={() => void props.copyText(demoFollowUpRiskEscalationExport)}>
                    复制升级表
                  </button>
                </div>
                <div className="demo-follow-up-risk-items">
                  {demoFollowUpRiskEscalations.map((item) => (
                    <article key={item.risk}>
                      <small>{item.risk}</small>
                      <strong>{item.trigger}</strong>
                      <span>升级给：{item.escalateTo}</span>
                      <em>{item.action}</em>
                    </article>
                  ))}
                </div>
                <div className="demo-escalation-owner-briefing">
                  <div>
                    <small>升级负责人简报</small>
                    <strong>每个负责人只看自己要审批、解阻和沟通的内容</strong>
                    <span>适合会后发给创始人、客户 IT、交付负责人和销售负责人快速对齐。</span>
                  </div>
                  <button type="button" disabled={props.disabled} onClick={() => void props.copyText(demoEscalationOwnerBriefingExport)}>
                    复制负责人简报
                  </button>
                </div>
                <div className="demo-escalation-owner-items">
                  {demoEscalationOwnerBriefings.map((item) => (
                    <article key={item.owner}>
                      <small>{item.owner}</small>
                      <strong>{item.focus}</strong>
                      <span>确认：{item.approve}</span>
                      <em>沟通：{item.communicate}</em>
                    </article>
                  ))}
                </div>
                <div className="demo-customer-pilot-readiness">
                  <div>
                    <small>客户商用就绪摘要</small>
                    <strong>把客户下一步归到商用、私有化准备、再验证或暂缓推进</strong>
                    <span>适合会后给团队和客户侧项目负责人确认下一步路径。</span>
                  </div>
                  <button type="button" disabled={props.disabled} onClick={() => void props.copyText(demoCustomerPilotReadinessExport)}>
                    复制就绪摘要
                  </button>
                </div>
                <div className="demo-customer-pilot-readiness-items">
                  {demoCustomerPilotReadinessSummary.map((item) => (
                    <article key={item.path}>
                      <small>{item.status}</small>
                      <strong>{item.path}</strong>
                      <span>{item.criteria}</span>
                      <em>{item.nextAction}</em>
                    </article>
                  ))}
                </div>
                <div className="demo-pilot-launch-checklist">
                  <div>
                    <small>商用启动清单</small>
                    <strong>把商用判断落到范围、指标、节奏和回滚标准</strong>
                    <span>适合商用启动前给客户项目负责人和内部交付团队逐项确认。</span>
                  </div>
                  <button type="button" disabled={props.disabled} onClick={() => void props.copyText(demoPilotLaunchChecklistExport)}>
                    复制启动清单
                  </button>
                </div>
                <div className="demo-pilot-launch-items">
                  {demoPilotLaunchChecklist.map((item) => (
                    <article key={item.item}>
                      <small>{item.item}</small>
                      <strong>{item.owner}</strong>
                      <span>{item.requirement}</span>
                      <em>{item.doneWhen}</em>
                    </article>
                  ))}
                </div>
                <div className="demo-pilot-success-scorecard">
                  <div>
                    <small>商用成功评分卡</small>
                    <strong>用业务、可靠性、支持响应和客户信心判断商用是否成功</strong>
                    <span>适合商用复盘时给客户侧负责人、Founder 和交付团队统一口径。</span>
                  </div>
                  <button type="button" disabled={props.disabled} onClick={() => void props.copyText(demoPilotSuccessScorecardExport)}>
                    复制评分卡
                  </button>
                </div>
                <div className="demo-pilot-success-items">
                  {demoPilotSuccessScorecard.map((item) => (
                    <article key={item.signal}>
                      <small>{item.signal}</small>
                      <strong>{item.target}</strong>
                      <span>负责人：{item.owner}</span>
                      <em>{item.evidence}</em>
                    </article>
                  ))}
                </div>
                <div className="demo-pilot-expansion-recommendation">
                  <div>
                    <small>商用扩展建议</small>
                    <strong>把成功商用转成扩大使用、商用交付或私有化规划</strong>
                    <span>适合商用复盘后给 Founder、销售和客户成功确认商业下一步。</span>
                  </div>
                  <button type="button" disabled={props.disabled} onClick={() => void props.copyText(demoPilotExpansionRecommendationExport)}>
                    复制扩展建议
                  </button>
                </div>
                <div className="demo-pilot-expansion-items">
                  {demoPilotExpansionRecommendations.map((item) => (
                    <article key={item.path}>
                      <small>{item.path}</small>
                      <strong>{item.trigger}</strong>
                      <span>负责人：{item.owner}</span>
                      <em>{item.recommendation}</em>
                    </article>
                  ))}
                </div>
                <div className="demo-paid-pilot-offer-brief">
                  <div>
                    <small>商用交付报价简报</small>
                    <strong>把范围、价格边界、成功条款和审批门槛打包给销售</strong>
                    <span>适合从成功商用转入商务确认前，先完成内部报价和交付边界对齐。</span>
                  </div>
                  <button type="button" disabled={props.disabled} onClick={() => void props.copyText(demoPaidPilotOfferBriefExport)}>
                    复制报价简报
                  </button>
                </div>
                <div className="demo-paid-pilot-offer-items">
                  {demoPaidPilotOfferBrief.map((item) => (
                    <article key={item.item}>
                      <small>{item.item}</small>
                      <strong>{item.owner}</strong>
                      <span>{item.detail}</span>
                    </article>
                  ))}
                </div>
                <div className="demo-paid-pilot-approval-checklist">
                  <div>
                    <small>商用交付审批清单</small>
                    <strong>销售对外发范围、价格、条款和交付承诺前先过内部审批</strong>
                    <span>适合报价前给 Founder、销售、客户成功和交付负责人逐项确认。</span>
                  </div>
                  <button type="button" disabled={props.disabled} onClick={() => void props.copyText(demoPaidPilotApprovalChecklistExport)}>
                    复制审批清单
                  </button>
                </div>
                <div className="demo-paid-pilot-approval-items">
                  {demoPaidPilotApprovalChecklist.map((item) => (
                    <article key={item.approval}>
                      <small>{item.approval}</small>
                      <strong>{item.owner}</strong>
                      <span>{item.requirement}</span>
                      <em>{item.gate}</em>
                    </article>
                  ))}
                </div>
                <div className="demo-paid-pilot-customer-message">
                  <div>
                    <small>商用交付客户消息</small>
                    <strong>审批完成后给客户确认范围、条款、下一步和决策请求</strong>
                    <span>适合销售在正式报价前发送给客户项目负责人做口径确认。</span>
                  </div>
                  <button type="button" disabled={props.disabled} onClick={() => void props.copyText(demoPaidPilotCustomerMessage)}>
                    复制客户消息
                  </button>
                </div>
                <div className="demo-paid-pilot-customer-message-preview">
                  <article>
                    <small>消息内容</small>
                    <strong>商用交付方案确认</strong>
                    <span>覆盖商用范围、成功指标、双方确认事项和客户决策请求。</span>
                    <em>客户确认后，再发送正式报价、交付计划和启动会议时间。</em>
                  </article>
                </div>
                <div className="demo-paid-pilot-kickoff-agenda">
                  <div>
                    <small>商用交付启动会议议程</small>
                    <strong>客户接受后锁定参会人、范围、时间线、指标和检查点</strong>
                    <span>适合启动会前发给客户项目负责人、客户 IT 和内部交付团队。</span>
                  </div>
                  <button type="button" disabled={props.disabled} onClick={() => void props.copyText(demoPaidPilotKickoffAgendaExport)}>
                    复制启动议程
                  </button>
                </div>
                <div className="demo-paid-pilot-kickoff-items">
                  {demoPaidPilotKickoffAgenda.map((item) => (
                    <article key={item.topic}>
                      <small>{item.topic}</small>
                      <strong>{item.owner}</strong>
                      <span>{item.outcome}</span>
                    </article>
                  ))}
                </div>
                <div className="demo-paid-pilot-kickoff-recap">
                  <div>
                    <small>商用交付启动会纪要</small>
                    <strong>会后沉淀范围、负责人、时间线、指标、风险和下一检查点</strong>
                    <span>适合启动会结束后发给客户项目负责人和内部交付团队确认，避免口头承诺丢失。</span>
                  </div>
                  <button type="button" disabled={props.disabled} onClick={() => void props.copyText(demoPaidPilotKickoffRecapExport)}>
                    复制启动纪要
                  </button>
                </div>
                <div className="demo-paid-pilot-kickoff-recap-items">
                  {demoPaidPilotKickoffRecap.map((item) => (
                    <article key={item.label}>
                      <small>{item.label}</small>
                      <strong>{item.owner}</strong>
                      <span>{item.detail}</span>
                    </article>
                  ))}
                </div>
                <div className="demo-paid-pilot-weekly-review">
                  <div>
                    <small>商用交付周复盘</small>
                    <strong>每周追踪进展、阻塞、指标、负责人动作和客户信心</strong>
                    <span>适合客户成功、交付和销售在每周复盘后同步给创始人和客户项目负责人。</span>
                  </div>
                  <button type="button" disabled={props.disabled} onClick={() => void props.copyText(demoPaidPilotWeeklyReviewExport)}>
                    复制周复盘
                  </button>
                </div>
                <div className="demo-paid-pilot-weekly-review-items">
                  {demoPaidPilotWeeklyReview.map((item) => (
                    <article key={item.label}>
                      <small>{item.label}</small>
                      <strong>{item.owner}</strong>
                      <span>{item.detail}</span>
                    </article>
                  ))}
                </div>
                <div className="demo-paid-pilot-risk-escalation-weekly-report">
                  <div>
                    <small>商用交付风险升级周报</small>
                    <strong>把阻塞事项、影响范围、决策请求和恢复动作定期上报</strong>
                    <span>适合每周发给创始人、客户项目负责人和交付负责人，保证风险有人决策、有人恢复。</span>
                  </div>
                  <button type="button" disabled={props.disabled} onClick={() => void props.copyText(demoPaidPilotRiskEscalationWeeklyReportExport)}>
                    复制风险周报
                  </button>
                </div>
                <div className="demo-paid-pilot-risk-escalation-weekly-report-items">
                  {demoPaidPilotRiskEscalationWeeklyReport.map((item) => (
                    <article key={item.label}>
                      <small>{item.label}</small>
                      <strong>{item.owner}</strong>
                      <span>{item.detail}</span>
                    </article>
                  ))}
                </div>
                <div className="demo-paid-pilot-acceptance-prep-checklist">
                  <div>
                    <small>商用交付验收准备清单</small>
                    <strong>验收前整理证据、指标、签字条件、残余风险和转化下一步</strong>
                    <span>适合客户验收会前发给销售、客户成功、交付和客户项目负责人对齐。</span>
                  </div>
                  <button type="button" disabled={props.disabled} onClick={() => void props.copyText(demoPaidPilotAcceptancePrepChecklistExport)}>
                    复制验收清单
                  </button>
                </div>
                <div className="demo-paid-pilot-acceptance-prep-checklist-items">
                  {demoPaidPilotAcceptancePrepChecklist.map((item) => (
                    <article key={item.label}>
                      <small>{item.label}</small>
                      <strong>{item.owner}</strong>
                      <span>{item.detail}</span>
                    </article>
                  ))}
                </div>
                <div className="demo-paid-pilot-conversion-recommendation">
                  <div>
                    <small>商用交付转化建议</small>
                    <strong>验收后判断扩容、续费、私有化部署或风险修复</strong>
                    <span>适合验收会后给创始人、销售和客户成功判断下一步商业动作。</span>
                  </div>
                  <button type="button" disabled={props.disabled} onClick={() => void props.copyText(demoPaidPilotConversionRecommendationExport)}>
                    复制转化建议
                  </button>
                </div>
                <div className="demo-paid-pilot-conversion-recommendation-items">
                  {demoPaidPilotConversionRecommendation.map((item) => (
                    <article key={item.label}>
                      <small>{item.label}</small>
                      <strong>{item.owner}</strong>
                      <span>{item.detail}</span>
                    </article>
                  ))}
                </div>
                <div className="demo-paid-pilot-customer-success-handoff">
                  <div>
                    <small>商用交付客户成功交接包</small>
                    <strong>转化后交接客户负责人、支持节奏、持续指标和开放风险</strong>
                    <span>适合销售完成转化后交给客户成功、支持和交付团队长期运营。</span>
                  </div>
                  <button type="button" disabled={props.disabled} onClick={() => void props.copyText(demoPaidPilotCustomerSuccessHandoffExport)}>
                    复制交接包
                  </button>
                </div>
                <div className="demo-paid-pilot-customer-success-handoff-items">
                  {demoPaidPilotCustomerSuccessHandoff.map((item) => (
                    <article key={item.label}>
                      <small>{item.label}</small>
                      <strong>{item.owner}</strong>
                      <span>{item.detail}</span>
                    </article>
                  ))}
                </div>
                <div className="demo-customer-success-monthly-review">
                  <div>
                    <small>客户成功月度复盘</small>
                    <strong>每月复盘使用情况、价值交付、服务质量和扩容机会</strong>
                    <span>适合客户转化后长期运营，给客户成功、销售、支持和创始人同步经营信号。</span>
                  </div>
                  <button type="button" disabled={props.disabled} onClick={() => void props.copyText(demoCustomerSuccessMonthlyReviewExport)}>
                    复制月度复盘
                  </button>
                </div>
                <div className="demo-customer-success-monthly-review-items">
                  {demoCustomerSuccessMonthlyReview.map((item) => (
                    <article key={item.label}>
                      <small>{item.label}</small>
                      <strong>{item.owner}</strong>
                      <span>{item.detail}</span>
                    </article>
                  ))}
                </div>
                <div className="demo-customer-success-expansion-brief">
                  <div>
                    <small>客户成功扩容机会简报</small>
                    <strong>把新增场景、更多用户、私有化需求和商业时机交给销售跟进</strong>
                    <span>适合月度复盘后同步给创始人、销售负责人和客户成功，推动扩容或续费。</span>
                  </div>
                  <button type="button" disabled={props.disabled} onClick={() => void props.copyText(demoCustomerSuccessExpansionBriefExport)}>
                    复制扩容简报
                  </button>
                </div>
                <div className="demo-customer-success-expansion-brief-items">
                  {demoCustomerSuccessExpansionBrief.map((item) => (
                    <article key={item.label}>
                      <small>{item.label}</small>
                      <strong>{item.owner}</strong>
                      <span>{item.detail}</span>
                    </article>
                  ))}
                </div>
                <div className="demo-customer-success-renewal-risk-brief">
                  <div>
                    <small>客户成功续费风险简报</small>
                    <strong>提前暴露使用下降、支持未闭环、价值证明不足和预算风险</strong>
                    <span>适合月度复盘后同步给客户成功、销售和创始人，提前做续费恢复。</span>
                  </div>
                  <button type="button" disabled={props.disabled} onClick={() => void props.copyText(demoCustomerSuccessRenewalRiskBriefExport)}>
                    复制续费风险
                  </button>
                </div>
                <div className="demo-customer-success-renewal-risk-brief-items">
                  {demoCustomerSuccessRenewalRiskBrief.map((item) => (
                    <article key={item.label}>
                      <small>{item.label}</small>
                      <strong>{item.owner}</strong>
                      <span>{item.detail}</span>
                    </article>
                  ))}
                </div>
                <div className="demo-customer-success-recovery-plan">
                  <div>
                    <small>客户成功挽回计划</small>
                    <strong>把续费风险转成使用恢复、支持闭环、价值证明和高层沟通动作</strong>
                    <span>适合客户出现流失苗头后，由客户成功、支持、销售和创始人联合执行。</span>
                  </div>
                  <button type="button" disabled={props.disabled} onClick={() => void props.copyText(demoCustomerSuccessRecoveryPlanExport)}>
                    复制挽回计划
                  </button>
                </div>
                <div className="demo-customer-success-recovery-plan-items">
                  {demoCustomerSuccessRecoveryPlan.map((item) => (
                    <article key={item.label}>
                      <small>{item.label}</small>
                      <strong>{item.owner}</strong>
                      <span>{item.detail}</span>
                    </article>
                  ))}
                </div>
                <div className="demo-customer-churn-warning-rules">
                  <div>
                    <small>客户流失预警规则</small>
                    <strong>在流失前用使用、支持、互动和商业信号提前触发挽回</strong>
                    <span>适合客户成功每周巡检，发现苗头后直接启动续费风险简报和挽回计划。</span>
                  </div>
                  <button type="button" disabled={props.disabled} onClick={() => void props.copyText(demoCustomerChurnWarningRulesExport)}>
                    复制预警规则
                  </button>
                </div>
                <div className="demo-customer-churn-warning-rules-items">
                  {demoCustomerChurnWarningRules.map((item) => (
                    <article key={item.label}>
                      <small>{item.label}</small>
                      <strong>{item.owner}</strong>
                      <span>{item.detail}</span>
                    </article>
                  ))}
                </div>
                <div className="commercial-launch-internal-checklist">
                  <div>
                    <small>商用上线内部检查清单</small>
                    <strong>上线前集中检查产品、生产、支持、销售和创始人审批项</strong>
                    <span>适合每天收口上线状态，把 AI 可推进事项和需要负责人拍板的事项分清楚。</span>
                  </div>
                  <button type="button" disabled={props.disabled} onClick={() => void props.copyText(commercialLaunchInternalChecklistExport)}>
                    复制上线清单
                  </button>
                </div>
                <div className="commercial-launch-internal-checklist-items">
                  {commercialLaunchInternalChecklist.map((item) => (
                    <article key={item.label}>
                      <small>{item.label}</small>
                      <strong>{item.owner}</strong>
                      <span>{item.detail}</span>
                    </article>
                  ))}
                </div>
                <div className="first-customer-pilot-sop">
                  <div>
                    <small>首批客户商用 SOP</small>
                    <strong>把线索进入、客户筛选、演示、商用交付和验收转化变成标准动作</strong>
                    <span>适合第一个客户开始商用前复制给销售、客户成功、交付和创始人执行。</span>
                  </div>
                  <button type="button" disabled={props.disabled} onClick={() => void props.copyText(firstCustomerPilotSopExport)}>
                    复制商用 SOP
                  </button>
                </div>
                <div className="first-customer-pilot-sop-items">
                  {firstCustomerPilotSop.map((item) => (
                    <article key={item.label}>
                      <small>{item.label}</small>
                      <strong>{item.owner}</strong>
                      <span>{item.detail}</span>
                    </article>
                  ))}
                </div>
                <div className="sales-demo-script-package">
                  <div>
                    <small>销售演示脚本包</small>
                    <strong>把开场定位、客户确认、现场演示、异议处理和下一步收口固定下来</strong>
                    <span>适合创始人或销售在首次演示前复制，确保每次演示都能转成商用动作。</span>
                  </div>
                  <button type="button" disabled={props.disabled} onClick={() => void props.copyText(salesDemoScriptPackageExport)}>
                    复制演示脚本
                  </button>
                </div>
                <div className="sales-demo-script-package-items">
                  {salesDemoScriptPackage.map((item) => (
                    <article key={item.label}>
                      <small>{item.label}</small>
                      <strong>{item.owner}</strong>
                      <span>{item.detail}</span>
                    </article>
                  ))}
                </div>
                <div className="first-deal-pilot-proposal-package">
                  <div>
                    <small>首单商用交付方案包</small>
                    <strong>把商用范围、成功指标、交付排期、价格锚点和创始人审批固定下来</strong>
                    <span>适合演示结束后复制给客户或内部团队，快速进入首单商用谈判。</span>
                  </div>
                  <button type="button" disabled={props.disabled} onClick={() => void props.copyText(firstDealPilotProposalPackageExport)}>
                    复制商用方案
                  </button>
                </div>
                <div className="first-deal-pilot-proposal-package-items">
                  {firstDealPilotProposalPackage.map((item) => (
                    <article key={item.label}>
                      <small>{item.label}</small>
                      <strong>{item.owner}</strong>
                      <span>{item.detail}</span>
                    </article>
                  ))}
                </div>
                <div className="first-deal-contract-payment-checklist">
                  <div>
                    <small>首单合同与收款检查清单</small>
                    <strong>把合同条款、发票流程、付款触发、交付承诺和审批归档逐项确认</strong>
                    <span>适合首单签约前复制给创始人、销售、财务和交付负责人，避免成交后补漏洞。</span>
                  </div>
                  <button type="button" disabled={props.disabled} onClick={() => void props.copyText(firstDealContractPaymentChecklistExport)}>
                    复制合同收款清单
                  </button>
                </div>
                <div className="first-deal-contract-payment-checklist-items">
                  {firstDealContractPaymentChecklist.map((item) => (
                    <article key={item.label}>
                      <small>{item.label}</small>
                      <strong>{item.owner}</strong>
                      <span>{item.detail}</span>
                    </article>
                  ))}
                </div>
                {demoDebriefTemplate.sections.map((section) => (
                  <article key={section.heading} className="demo-debrief-section">
                    <strong>{section.heading}</strong>
                    {section.prompts.map((prompt) => (
                      <span key={prompt}>{prompt}</span>
                    ))}
                  </article>
                ))}
              </div>
            ) : null}
            <div className="demo-readiness-filter" role="group" aria-label="Demo readiness filter">
              {demoReadinessFilterOptions.map((option) => {
                const count = option.value === "all" ? demoReadiness.checks.length :
                  demoReadiness.checks.filter((check) => check.status === option.value).length;

                return (
                  <button
                    key={option.value}
                    type="button"
                    className={demoReadinessFilter === option.value ? "active" : ""}
                    onClick={() => setDemoReadinessFilter(option.value)}
                  >
                    {option.label} {count}
                  </button>
                );
              })}
            </div>
            <div className="demo-readiness-grid">
              {filteredDemoReadinessChecks.length === 0 ? <EmptyState text="当前筛选没有匹配的演示状态检查。" /> : null}
              {filteredDemoReadinessChecks.map((check) => (
                <article key={check.label} className={`demo-readiness-check ${check.status}`}>
                  <strong>{check.label}</strong>
                  <span>{check.detail}</span>
                  <small>{check.nextAction}</small>
                  <div className="demo-readiness-recovery">
                    <div>
                      <em>{recoveryPriorityLabel[check.recoveryAction.priority]}</em>
                      <span>{check.recoveryAction.reason}</span>
                      <code>{check.recoveryAction.docPath}</code>
                    </div>
                    <button
                      type="button"
                      disabled={props.disabled}
                      onClick={() => void props.copyText([
                        `恢复动作：${check.recoveryAction.label}`,
                        `优先级：${recoveryPriorityLabel[check.recoveryAction.priority]}`,
                        `原因：${check.recoveryAction.reason}`,
                        `检查项：${check.label}`,
                        `状态：${check.status}`,
                        `建议：${check.nextAction}`,
                        `命令或提示：${check.recoveryAction.command}`,
                        `Runbook：${check.recoveryAction.docPath}`
                      ].join("\n"))}
                    >
                      {check.recoveryAction.label}
                    </button>
                  </div>
                </article>
              ))}
            </div>
            {demoReadiness.prepChecklist.length > 0 ? (
              <div className="demo-prep-checklist">
                <div className="demo-prep-title">
                  <small>演示前清单</small>
                  <div className="demo-prep-actions">
                    <button
                      type="button"
                      disabled={props.disabled || filteredDemoPrepChecklist.length === 0}
                      onClick={() => void props.copyText(demoPrepChecklistExport)}
                    >
                      复制当前筛选
                    </button>
                    <button
                      type="button"
                      disabled={props.disabled || filteredDemoPrepChecklist.length === 0}
                      onClick={() => void props.copyText(groupedDemoPrepChecklistExport)}
                    >
                      按负责人导出
                    </button>
                  </div>
                </div>
                <div className="demo-prep-filter" role="group" aria-label="Demo prep checklist filter">
                  {demoPrepFilterOptions.map((option) => {
                    const count = demoReadiness.prepChecklist.filter((item) =>
                      (option.value === "all" ? true : item.state === option.value) &&
                      (demoPrepOwnerFilter === "all" ? true : item.ownerRole === demoPrepOwnerFilter)
                    ).length;

                    return (
                      <button
                        key={option.value}
                        type="button"
                        className={demoPrepFilter === option.value ? "active" : ""}
                        onClick={() => setDemoPrepFilter(option.value)}
                      >
                        {option.label} {count}
                      </button>
                    );
                  })}
                </div>
                <div className="demo-prep-filter" role="group" aria-label="Demo prep owner filter">
                  {demoPrepOwnerFilterOptions.map((option) => {
                    const count = demoReadiness.prepChecklist.filter((item) =>
                      (demoPrepFilter === "all" ? true : item.state === demoPrepFilter) &&
                      (option.value === "all" ? true : item.ownerRole === option.value)
                    ).length;

                    return (
                      <button
                        key={option.value}
                        type="button"
                        className={demoPrepOwnerFilter === option.value ? "active" : ""}
                        onClick={() => setDemoPrepOwnerFilter(option.value)}
                      >
                        {option.label} {count}
                      </button>
                    );
                  })}
                </div>
                {filteredDemoPrepChecklist.length === 0 ? <EmptyState text="当前筛选没有匹配的演示前清单项。" /> : null}
                {filteredDemoPrepChecklist.map((item, index) => (
                  <article key={`${item.label}-${item.priority}`} className={`demo-prep-item ${item.priority}`}>
                    <strong>{index + 1}. {item.label}</strong>
                    <span>{prepStateLabel[item.state]} - {recoveryPriorityLabel[item.priority]}</span>
                    <em>{item.ownerRole}</em>
                    <small>{item.ownerFocus}</small>
                    <small>{item.stateDetail}</small>
                    <small>{item.action}</small>
                    <code>{item.command}</code>
                  </article>
                ))}
              </div>
            ) : null}
            {(showDemoReadinessBlockers && demoReadiness.blockers.length > 0) || (showDemoReadinessWarnings && demoReadiness.warnings.length > 0) ? (
              <div className="demo-readiness-notes">
                {showDemoReadinessBlockers && demoReadiness.blockers.length > 0 ? (
                  <div>
                    <small>阻塞</small>
                    {demoReadiness.blockers.map((blocker) => (
                      <span key={blocker}>{blocker}</span>
                    ))}
                  </div>
                ) : null}
                {showDemoReadinessWarnings && demoReadiness.warnings.length > 0 ? (
                  <div>
                    <small>提醒</small>
                    {demoReadiness.warnings.map((warning) => (
                      <span key={warning}>{warning}</span>
                    ))}
                  </div>
                ) : null}
              </div>
            ) : null}
            {demoReadiness.history.length > 0 ? (
              <div className="demo-readiness-history">
                <small>最近快照</small>
                {filteredDemoReadinessHistory.length === 0 ? <EmptyState text="当前筛选没有匹配的历史快照。" /> : null}
                {filteredDemoReadinessHistory.map((entry) => (
                  <div key={`${entry.checkedAt}-${entry.summary}`} className={`demo-readiness-history-row ${entry.status}`}>
                    <strong>{entry.status}</strong>
                    <span>{entry.summary}</span>
                    <em>{entry.blockers} 阻塞 / {entry.warnings} 提醒</em>
                    <small>{new Date(entry.checkedAt).toLocaleString()}</small>
                  </div>
                ))}
              </div>
            ) : null}
          </div>
        ) : null}
      </div>

      <section className="grid">
        <div className="panel">
          <div className="panel-heading">
            <div>
              <p>团队</p>
              <h2>AI 员工</h2>
            </div>
            <Bot size={20} />
          </div>
          <div className="stack">
            {staff.map((member) => (
              <article key={member.role} className="project-item">
                <div>
                  <strong>{member.role}</strong>
                  <span>{member.owner} - {member.focus}</span>
                </div>
                <em>{member.status}</em>
              </article>
            ))}
          </div>
        </div>

        <div className="panel">
          <div className="panel-heading">
            <div>
              <p>执行</p>
              <h2>任务队列</h2>
            </div>
            <ListChecks size={20} />
          </div>
          <div className="stack">
            {queue.map((item) => (
              <article key={item.label} className={`queue-item ${item.status}`}>
                <CheckCircle2 size={18} />
                <div>
                  <strong>{item.label}</strong>
                  <span>{item.detail}</span>
                </div>
                <em>{item.status}</em>
              </article>
            ))}
          </div>
        </div>
      </section>

      <div className="panel">
        <div className="panel-heading">
          <div>
            <p>自动化</p>
            <h2>可执行能力</h2>
          </div>
          <Activity size={20} />
        </div>
        <div className="capability-grid">
          {capabilities.length === 0 ? <EmptyState text="API 可用后会加载 AI 员工能力状态。" /> : null}
          {capabilities.map((capability) => (
            <article key={capability.id} className={`capability-item ${capability.status}`}>
              <strong>{capability.label}</strong>
              <span>{capability.detail}</span>
              <em>{capability.status}</em>
            </article>
          ))}
        </div>
      </div>

      <div className="panel">
        <div className="panel-heading">
          <div>
            <p>Service checks</p>
            <h2>Operating Surface</h2>
          </div>
          <TerminalSquare size={20} />
        </div>
        <div className="service-grid">
          {serviceChecks.length === 0 ? <EmptyState text="Service checks will load after the API is available." /> : null}
          {serviceChecks.map((check) => (
            <article key={check.id} className={`service-check ${check.status}`}>
              <strong>{check.label}</strong>
              <span>{check.detail}</span>
              <small>{check.nextAction}</small>
              <em>{check.status}</em>
            </article>
          ))}
        </div>
      </div>

      <div className="panel">
        <div className="panel-heading">
          <div>
            <p>Operating playbooks</p>
            <h2>AI Workflows</h2>
          </div>
          <ListChecks size={20} />
        </div>
        <div className="playbook-grid">
          {playbooks.length === 0 ? <EmptyState text="Operating playbooks will load after the API is available." /> : null}
          {playbooks.map((playbook) => (
            <article key={playbook.id} className={`playbook-item ${playbook.status}`}>
              <div className="playbook-title">
                <div>
                  <strong>{playbook.title}</strong>
                  <span>{playbook.trigger}</span>
                </div>
                <em>{playbook.status}</em>
              </div>
              <small>{playbook.owner}</small>
              <ol>
                {playbook.steps.map((step) => (
                  <li key={step}>{step}</li>
                ))}
              </ol>
            </article>
          ))}
        </div>
      </div>

      <div className="panel">
        <div className="panel-heading">
          <div>
            <p>Launch readiness</p>
            <h2>China Market Checklist</h2>
          </div>
          <Shield size={20} />
        </div>
        <div className="launch-grid">
          {launchReadiness.length === 0 ? <EmptyState text="Launch readiness will load after the API is available." /> : null}
          {launchReadiness.map((item) => (
            <article key={item.id} className={`launch-item ${item.status}`}>
              <div>
                <strong>{item.area}</strong>
                <span>{item.detail}</span>
                <small>{item.nextAction}</small>
              </div>
              <div className="launch-meta">
                <em>{item.status}</em>
                <small>{item.owner}</small>
              </div>
            </article>
          ))}
        </div>
      </div>

      <div className="panel">
        <div className="panel-heading">
          <div>
            <p>Deployment paths</p>
            <h2>Delivery Profiles</h2>
          </div>
          <TerminalSquare size={20} />
        </div>
        <div className="deployment-grid">
          {deploymentProfiles.length === 0 ? <EmptyState text="Deployment profiles will load after the API is available." /> : null}
          {deploymentProfiles.map((profile) => (
            <article key={profile.id} className={`deployment-item ${profile.status}`}>
              <div className="deployment-title">
                <div>
                  <strong>{profile.name}</strong>
                  <span>{profile.fit}</span>
                </div>
                <em>{profile.status}</em>
              </div>
              <ul>
                {profile.requirements.map((requirement) => (
                  <li key={requirement}>{requirement}</li>
                ))}
              </ul>
              <small>{profile.nextAction}</small>
            </article>
          ))}
        </div>
      </div>

      <div className="panel">
        <div className="panel-heading">
          <div>
            <p>Customer focus</p>
            <h2>China Segments</h2>
          </div>
          <Bot size={20} />
        </div>
        <div className="segment-grid">
          {customerSegments.length === 0 ? <EmptyState text="Customer segments will load after the API is available." /> : null}
          {customerSegments.map((segment) => (
            <article key={segment.id} className={`segment-item ${segment.status}`}>
              <div className="segment-title">
                <strong>{segment.name}</strong>
                <em>{segment.status}</em>
              </div>
              <span>{segment.pain}</span>
              <small>{segment.promise}</small>
              <p>{segment.nextAction}</p>
            </article>
          ))}
        </div>
      </div>

      <div className="panel">
        <div className="panel-heading">
          <div>
            <p>Commercial packaging</p>
            <h2>Offer Packages</h2>
          </div>
          <ListChecks size={20} />
        </div>
        <div className="offer-grid">
          {offerPackages.length === 0 ? <EmptyState text="Offer packages will load after the API is available." /> : null}
          {offerPackages.map((offer) => (
            <article key={offer.id} className={`offer-item ${offer.status}`}>
              <div className="offer-title">
                <div>
                  <strong>{offer.name}</strong>
                  <span>{offer.targetSegment}</span>
                </div>
                <em>{offer.status}</em>
              </div>
              <ul>
                {offer.deliverables.map((deliverable) => (
                  <li key={deliverable}>{deliverable}</li>
                ))}
              </ul>
              <small>{offer.pricingNote}</small>
              <p>{offer.nextAction}</p>
            </article>
          ))}
        </div>
      </div>

      <div className="panel">
        <div className="panel-heading">
          <div>
            <p>Growth operations</p>
            <h2>Go-to-market Actions</h2>
          </div>
          <Activity size={20} />
        </div>
        <div className="gtm-grid">
          {goToMarketActions.length === 0 ? <EmptyState text="Go-to-market actions will load after the API is available." /> : null}
          {goToMarketActions.map((action) => (
            <article key={action.id} className={`gtm-item ${action.status}`}>
              <div className="gtm-title">
                <div>
                  <strong>{action.channel}</strong>
                  <span>{action.owner}</span>
                </div>
                <em>{action.status}</em>
              </div>
              <small>{action.objective}</small>
              <p>{action.nextAction}</p>
            </article>
          ))}
        </div>
      </div>

      <div className="panel">
        <div className="panel-heading">
          <div>
            <p>Sales enablement</p>
            <h2>Draftable Assets</h2>
          </div>
          <ListChecks size={20} />
        </div>
        <div className="asset-grid">
          {salesAssets.length === 0 ? <EmptyState text="Sales assets will load after the API is available." /> : null}
          {salesAssets.map((asset) => (
            <article key={asset.id} className={`asset-item ${asset.status}`}>
              <div className="asset-title">
                <div>
                  <strong>{asset.title}</strong>
                  <span>{asset.linkedAction}</span>
                </div>
                <em>{asset.status}</em>
              </div>
              <small>{asset.format} - {asset.owner}</small>
              <p>{asset.nextAction}</p>
            </article>
          ))}
        </div>
      </div>

      <div className="panel">
        <div className="panel-heading">
          <div>
            <p>Smoke checks</p>
            <h2>验收命令</h2>
          </div>
          <TerminalSquare size={20} />
        </div>
        <div className="smoke-filter-row" role="group" aria-label="Smoke check filter">
          {smokeFilterOptions.map((option) => {
            const count = smokeChecks.filter((check) => {
              if (option.value === "all") {
                return true;
              }
              if (option.value === "blocked") {
                return check.status === "blocked";
              }
              return check.lastResult.status === option.value;
            }).length;

            return (
              <button
                key={option.value}
                type="button"
                className={smokeFilter === option.value ? "active" : ""}
                onClick={() => setSmokeFilter(option.value)}
              >
                {option.label} {count}
              </button>
            );
          })}
        </div>
        <div className="smoke-grid">
          {smokeChecks.length === 0 ? <EmptyState text="Smoke checks will load after the API is available." /> : null}
          {smokeChecks.length > 0 && filteredSmokeChecks.length === 0 ? <EmptyState text="当前筛选没有匹配的 smoke check。" /> : null}
          {filteredSmokeChecks.map((check) => (
            <article key={check.id} className={`smoke-item ${check.status}`}>
              {(() => {
                const handoffText = [
                  `${check.title}: ${check.lastResult.status}`,
                  check.lastResult.summary,
                  check.lastResult.detail,
                  `Recovery: ${check.remediation.summary}`,
                  ...check.remediation.nextSteps.map((step, index) => `${index + 1}. ${step}`),
                  `Escalation: ${check.remediation.escalation}`,
                  `Command: ${check.command}`,
                  `Runbook: ${check.docPath}`
                ].join("\n");
                const showRemediation = check.lastResult.status !== "passed";

                return (
                  <>
                    <div className="smoke-title">
                      <div>
                        <strong>{check.title}</strong>
                        <span>{check.purpose}</span>
                      </div>
                      <em>{check.status}</em>
                    </div>
                    <div className={`smoke-result ${check.lastResult.status}`}>
                      <strong>{check.lastResult.status}</strong>
                      <span>{check.lastResult.summary}</span>
                      <small>{check.lastResult.checkedAt ? new Date(check.lastResult.checkedAt).toLocaleString() : "No recorded run yet"}</small>
                      <p>{check.lastResult.detail}</p>
                    </div>
                    {showRemediation ? (
                      <div className="smoke-remediation">
                        <div>
                          <strong>恢复指引</strong>
                          <span>{check.remediation.summary}</span>
                        </div>
                        <ol>
                          {check.remediation.nextSteps.map((step) => (
                            <li key={step}>{step}</li>
                          ))}
                        </ol>
                        <small>{check.remediation.escalation}</small>
                      </div>
                    ) : null}
                    {check.history.length > 0 ? (
                      <div className="smoke-history">
                        <small>最近记录</small>
                        {check.history.map((entry) => (
                          <div key={`${entry.checkedAt}-${entry.status}`} className={`smoke-history-row ${entry.status}`}>
                            <strong>{entry.status}</strong>
                            <span>{entry.summary}</span>
                            <em>{new Date(entry.checkedAt).toLocaleString()}</em>
                          </div>
                        ))}
                      </div>
                    ) : null}
                    <div className="control-command compact">
                      <code>{check.command}</code>
                      <button type="button" disabled={props.disabled} onClick={() => void props.copyText(check.command)}>
                        复制
                      </button>
                    </div>
                    <div className="smoke-runbook-actions">
                      <code>{check.docPath}</code>
                      <button type="button" disabled={props.disabled} onClick={() => void props.copyText(check.docPath)}>
                        复制 Runbook
                      </button>
                      <button type="button" disabled={props.disabled} onClick={() => void props.copyText(handoffText)}>
                        复制交接摘要
                      </button>
                    </div>
                    <div className="smoke-columns">
                      <div>
                        <small>通过标准</small>
                        <ul>
                          {check.passCriteria.map((criterion) => (
                            <li key={criterion}>{criterion}</li>
                          ))}
                        </ul>
                      </div>
                      <div>
                        <small>人工路径</small>
                        <ol>
                          {check.manualSteps.map((step) => (
                            <li key={step}>{step}</li>
                          ))}
                        </ol>
                      </div>
                    </div>
                  </>
                );
              })()}
            </article>
          ))}
        </div>
      </div>

      <div className="panel">
        <div className="panel-heading">
          <div>
            <p>Forge history</p>
            <h2>Recent Automation</h2>
          </div>
          <TerminalSquare size={20} />
        </div>
        <div className="stack">
          {recentRuns.length === 0 ? <EmptyState text="Forge history will load after the API is available." /> : null}
          {recentRuns.map((run) => (
            <article key={run.id} className="run-item">
              <div>
                <strong>{run.summary}</strong>
                <span>{new Date(run.completedAt).toLocaleString()}</span>
              </div>
              <code>{run.commit}</code>
              <em>{run.verification}</em>
            </article>
          ))}
        </div>
      </div>

      <section className="grid">
        <div className="panel">
          <div className="panel-heading">
            <div>
              <p>Human gates</p>
              <h2>Founder Approval</h2>
            </div>
            <Shield size={20} />
          </div>
          <div className="stack">
            {approvalRequests.length > 0 ? (
              <>
                {approvalRequests.map((request) => (
                  <article key={request.id} className={`approval-request ${request.priority}`}>
                    <div>
                      <strong>{request.title}</strong>
                      <span>{request.reason}</span>
                      <small>{request.blockedAction}</small>
                    </div>
                    <em>{request.priority}</em>
                  </article>
                ))}
              </>
            ) : null}
            {approvalGates.map((gate) => (
              <article key={gate} className="project-item">
                <div>
                  <strong>{gate}</strong>
                  <span>AI staff will pause and request approval.</span>
                </div>
                <em>approval</em>
              </article>
            ))}
          </div>
        </div>

        <div className="panel">
          <div className="panel-heading">
            <div>
              <p>Runtime posture</p>
              <h2>Automation Safety</h2>
            </div>
            <Activity size={20} />
          </div>
          <div className="stack">
            {props.runtimeStatus ? (
              <>
                <article className="project-item">
                  <div>
                    <strong>Auth delivery</strong>
                    <span>{props.runtimeStatus.auth.deliveryProvider}</span>
                  </div>
                  <em>{props.runtimeStatus.auth.returnTestTokens ? "test tokens" : "locked"}</em>
                </article>
                <article className="project-item">
                  <div>
                    <strong>Rate limit</strong>
                    <span>{props.runtimeStatus.rateLimit.provider}</span>
                  </div>
                  <em>runtime</em>
                </article>
                <article className="project-item">
                  <div>
                    <strong>SMS provider</strong>
                    <span>{props.runtimeStatus.sms.provider}</span>
                  </div>
                  <em>{props.runtimeStatus.sms.configured ? "ready" : "off"}</em>
                </article>
                {activeWarnings.length === 0 ? <EmptyState text="No runtime warnings reported." /> : null}
                {activeWarnings.map((warning) => (
                  <article key={warning} className="project-item">
                    <div>
                      <strong>Production note</strong>
                      <span>{warning}</span>
                    </div>
                    <em>watch</em>
                  </article>
                ))}
              </>
            ) : (
              <EmptyState text="Start the API to load live runtime safety status." />
            )}
          </div>
        </div>
      </section>
    </section>
  );
}

function MetricTile(props: { label: string; value: string; detail: string }) {
  return (
    <article className="metric-tile">
      <span>{props.label}</span>
      <strong>{props.value}</strong>
      <em>{props.detail}</em>
    </article>
  );
}

function RuntimeStatusStrip(props: { runtimeStatus: RuntimeStatusResponse }) {
  const authMode = props.runtimeStatus.auth.returnTestTokens ? "测试令牌开启" : "测试令牌关闭";
  const summary = launchSummary(buildLaunchChecks(props.runtimeStatus));
  const controlPlaneMode = props.runtimeStatus.controlPlane.tokenConfigured ? "控制面已保护" : "控制面本地开放";
  const writebackPolicy = props.runtimeStatus.forgeRunner.writebackPolicy;
  const benchmark = props.runtimeStatus.forgeRunner.capabilityBenchmark;
  const statusText = summary.blocked > 0
    ? `${summary.blocked} 项上线阻塞`
    : summary.warning > 0
      ? `${summary.warning} 项建议修复`
      : "上线配置已收敛";

  return (
    <section className={summary.status === "ready" ? "runtime-strip" : "runtime-strip warning"}>
      <Shield size={18} />
      <span>认证 {authMode}</span>
      <span>{controlPlaneMode}</span>
      <span>通知通道 {props.runtimeStatus.auth.deliveryProvider}</span>
      <span>SMS {props.runtimeStatus.sms.provider}</span>
      <span>支付宝 {props.runtimeStatus.billing.alipayConfigured ? "ready" : "off"}</span>
      <span>微信支付 {props.runtimeStatus.billing.wechatPayConfigured ? "ready" : "pending"}</span>
      <span>
        Forge 写回 {writebackPolicy.allowedPathPrefixes.length} 路径 / {writebackPolicy.requiredCommands.length} 命令
      </span>
      <span>
        AI 编码 {forgeBenchmarkLevelLabel(benchmark.level)} {benchmark.score}
      </span>
      {props.runtimeStatus.auth.deliveryProvider === "webhook" ? (
        <span>Webhook {props.runtimeStatus.auth.deliveryWebhookConfigured ? "已配置" : "未配置"}</span>
      ) : null}
      {props.runtimeStatus.auth.deliveryProvider === "webhook" ? (
        <span>重试 {props.runtimeStatus.auth.deliveryWebhookMaxAttempts} 次</span>
      ) : null}
      <span>
        限流 {props.runtimeStatus.rateLimit.provider} {props.runtimeStatus.rateLimit.authEmailMax}/
        {Math.round(props.runtimeStatus.rateLimit.authEmailWindowMs / 1000)}s
      </span>
      <strong>{statusText}</strong>
    </section>
  );
}

function ConnectionDiagnostics(props: {
  checks: DiagnosticCheck[];
  onRun: () => void;
  disabled: boolean;
}) {
  const failedCount = props.checks.filter((check) => check.status === "failed").length;
  const warningCount = props.checks.filter((check) => check.status === "warning").length;

  return (
    <section className="diagnostics-panel">
      <div>
        <span>连接诊断</span>
        <strong>
          {props.checks.length === 0
            ? "遇到连接问题时先跑一次诊断"
            : failedCount > 0
              ? `${failedCount} 个阻塞项`
              : warningCount > 0
                ? `${warningCount} 个提醒项`
                : "连接状态正常"}
        </strong>
        <p>自动检查 API 网关、运行配置、项目服务和登录状态，不会创建或修改任何数据。</p>
      </div>
      <button type="button" disabled={props.disabled} onClick={props.onRun}>
        诊断连接
      </button>
      {props.checks.length > 0 ? (
        <div className="diagnostics-grid">
          {props.checks.map((check) => (
            <article key={check.label} className={`diagnostic-check ${check.status}`}>
              <div>
                <span>{check.label}</span>
                <strong>{check.status === "passed" ? "正常" : check.status === "warning" ? "提醒" : "阻塞"}</strong>
              </div>
              <p>{check.detail}</p>
              <small>{check.nextAction}</small>
            </article>
          ))}
        </div>
      ) : null}
    </section>
  );
}
