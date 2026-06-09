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

export function DataGoalPanel(props: {
  selectedProject: LingBaseProject | undefined;
  hasRuntimeKey: boolean;
  tables: AppTable[];
  previewTableName: string;
  previewRows: unknown[];
  guidedTableName: string;
  selectedTemplateTitle: string;
  setSelectedTemplateTitle: (value: string) => void;
  setAppIdea: (value: string) => void;
  handleCreateTemplateTables: (nextPanel?: Panel) => void;
  handlePreviewTable: (tableName: string) => void;
  setActivePanel: (panel: Panel) => void;
  copyText: (value: string) => void;
  disabled: boolean;
}) {
  const hasProject = Boolean(props.selectedProject);
  const selectedTemplate = chinaAppTemplates.find((template) => template.title === props.selectedTemplateTitle);
  const tableNames = new Set(props.tables.map((table) => table.tableName));
  const createdTemplateTables = selectedTemplate
    ? selectedTemplate.tables.filter((table) => tableNames.has(table.tableName))
    : [];
  const templateReady = Boolean(selectedTemplate && createdTemplateTables.length === selectedTemplate.tables.length);
  const seedRowCount = selectedTemplate
    ? Object.values(chinaAppTemplateSeedRows[selectedTemplate.title] ?? {}).reduce((total, rows) => total + rows.length, 0)
    : 0;
  const columnCount = selectedTemplate
    ? selectedTemplate.tables.reduce((total, table) => total + table.columns.length, 0)
    : 0;
  const hasPreview = Boolean(
    selectedTemplate &&
    props.previewTableName === selectedTemplate.sdkHandoff.tableName &&
    props.previewRows.length > 0
  );
  const createDisabled = props.disabled || !hasProject || !props.hasRuntimeKey || !selectedTemplate;
  const previewDisabled = props.disabled || !selectedTemplate || !templateReady;
  const projectId = props.selectedProject?.id ?? "PROJECT_ID";
  const handoffSnippet = selectedTemplate
    ? `const rows = await lingbase
  .from("${projectId}", "${selectedTemplate.sdkHandoff.tableName}")
  .select({ limit: 20 });`
    : "";
  const previewText = hasPreview
    ? JSON.stringify(props.previewRows.slice(0, 5), null, 2)
    : "生成模板表后，点击预览首表，这里会显示前 5 条示例数据。";
  const steps = [
    {
      label: "1",
      title: "准备项目",
      done: hasProject,
      detail: hasProject ? `当前项目：${props.selectedProject?.name}` : "先创建一个项目，业务数据会保存在这个项目下。",
      action: "创建项目",
      onAction: () => props.setActivePanel("quickstart"),
      disabled: props.disabled
    },
    {
      label: "2",
      title: "验证服务端凭证",
      done: props.hasRuntimeKey,
      detail: props.hasRuntimeKey ? "服务端凭证已验证，可以安全写入业务表。" : "创建或粘贴项目密钥，并验证它能访问当前项目。",
      action: "验证凭证",
      onAction: () => props.setActivePanel("keys"),
      disabled: props.disabled || !hasProject
    },
    {
      label: "3",
      title: "选择业务模板",
      done: Boolean(selectedTemplate),
      detail: selectedTemplate ? `已选择 ${selectedTemplate.title}，首表是 ${selectedTemplate.sdkHandoff.tableName}。` : "先选一个最接近客户业务的中文模板。",
      action: "选择模板",
      onAction: () => undefined,
      disabled: true
    },
    {
      label: "4",
      title: "生成表和示例数据",
      done: templateReady,
      detail: templateReady
        ? `已生成 ${createdTemplateTables.length} 张表，可继续预览首表。`
        : selectedTemplate
          ? `将创建 ${selectedTemplate.tables.length} 张表、${columnCount} 个字段和 ${seedRowCount} 条示例数据。`
          : "选择模板后，可以一键生成业务表和示例数据。",
      action: "生成表和示例数据",
      onAction: () => props.handleCreateTemplateTables("dataGoal"),
      disabled: createDisabled
    },
    {
      label: "5",
      title: "预览首表并交接",
      done: hasPreview,
      detail: hasPreview
        ? `已预览 ${props.previewTableName} 的示例数据。`
        : selectedTemplate
          ? `预览 ${selectedTemplate.sdkHandoff.tableName}，确认前端能拿到真实记录。`
          : "模板生成后，预览首表再交给前端调用。",
      action: "预览首表",
      onAction: () => {
        if (selectedTemplate) {
          props.handlePreviewTable(selectedTemplate.sdkHandoff.tableName);
        }
      },
      disabled: previewDisabled
    }
  ];
  const completedCount = steps.filter((step) => step.done).length;
  const progressPercent = Math.round((completedCount / steps.length) * 100);
  const nextStep = steps.find((step) => !step.done);

  return (
    <section className="data-goal">
      <div className="data-goal-hero panel">
        <div>
          <p>数据模板</p>
          <h2>保存业务数据</h2>
          <span>
            先选一个业务场景，Basevora 会准备数据结构和示例记录。普通用户不用理解数据库术语，也能把会员、订单、工单等数据跑起来。
          </span>
        </div>
        <div className="data-goal-progress">
          <div className="activation-progress" aria-label={`数据任务进度 ${progressPercent}%`}>
            <span style={{ width: `${progressPercent}%` }} />
          </div>
          <strong>{completedCount}/{steps.length} 完成</strong>
          <button
            type="button"
            disabled={nextStep?.disabled ?? props.disabled}
            onClick={nextStep?.onAction ?? (() => props.setActivePanel("database"))}
          >
            {nextStep?.action ?? "打开完整数据表"}
            <ArrowRight size={15} />
          </button>
        </div>
      </div>

      <div className="task-step-list data-step-list">
        {steps.map((step) => (
          <article key={step.title} className={step.done ? "task-step done" : "task-step"}>
            <div className="task-step-index">{step.done ? "✓" : step.label}</div>
            <div>
              <strong>{step.title}</strong>
              <span>{step.detail}</span>
            </div>
            {!step.done && step.action !== "选择模板" ? (
              <button type="button" disabled={step.disabled} onClick={step.onAction}>
                {step.action}
              </button>
            ) : null}
          </article>
        ))}
      </div>

      <div className="data-goal-grid">
        <section className="panel">
          <div className="panel-heading">
            <div>
              <p>Business template</p>
              <h2>选择最接近的业务场景</h2>
            </div>
            <Braces size={20} />
          </div>
          <div className="data-template-select">
            {chinaAppTemplates.map((template) => (
              <button
                key={template.title}
                type="button"
                className={props.selectedTemplateTitle === template.title ? "data-template-card active" : "data-template-card"}
                disabled={props.disabled}
                onClick={() => {
                  props.setSelectedTemplateTitle(template.title);
                  props.setAppIdea(template.prompt);
                }}
              >
                <strong>{template.title}</strong>
                <span>{template.scene}</span>
                <em>{template.tables.length} 张表</em>
              </button>
            ))}
          </div>
          {selectedTemplate ? (
            <div className="data-template-plan">
              <strong>{selectedTemplate.title} 会生成这些表</strong>
              <span>{selectedTemplate.tables.map((table) => table.tableName).join(" / ")}</span>
              <ol>
                {selectedTemplate.demoFlow.map((step) => (
                  <li key={step}>{step}</li>
                ))}
              </ol>
            </div>
          ) : (
            <EmptyState text="先选择一个业务模板。模板会自动带出表结构、演示数据和前端交接建议。" />
          )}
        </section>

        <section className="panel data-preview-card">
          <div className="panel-heading">
            <div>
              <p>数据预览</p>
              <h2>{selectedTemplate?.sdkHandoff.tableName ?? "首表预览"}</h2>
            </div>
            <Database size={20} />
          </div>
          <div className="data-action-row">
            <button
              type="button"
              className="data-create-template"
              disabled={createDisabled}
              onClick={() => props.handleCreateTemplateTables("dataGoal")}
            >
              生成表和示例数据
            </button>
            <button
              type="button"
              className="data-preview-table"
              disabled={previewDisabled}
              onClick={() => selectedTemplate ? props.handlePreviewTable(selectedTemplate.sdkHandoff.tableName) : undefined}
            >
              预览首表
            </button>
            <button type="button" disabled={props.disabled} onClick={() => props.setActivePanel("database")}>
              打开完整数据表
            </button>
          </div>
          {selectedTemplate ? (
            <div className={templateReady ? "data-goal-result ready" : "data-goal-result"}>
              <CheckCircle2 size={18} />
              <div>
                <strong>{templateReady ? "业务表已生成" : "等待生成业务表"}</strong>
                <span>
                  {templateReady
                    ? `${createdTemplateTables.length} 张模板表已在当前项目中，可以继续接入前端。`
                    : `将写入 ${selectedTemplate.tables.length} 张表和 ${seedRowCount} 条示例数据。`}
                </span>
              </div>
            </div>
          ) : null}
          <pre className="data-preview-output">{previewText}</pre>
        </section>
      </div>

      <section className="panel data-handoff">
        <div>
          <p>交付准备</p>
          <h2>{hasPreview ? "可以交给前端接入" : "预览首表后再交接"}</h2>
          <span>
            交接时只需要确认项目 ID、服务端凭证保存位置、首表表名和查询目标。前端从这个查询开始，就能把业务列表跑起来。
          </span>
        </div>
        <div className="data-handoff-list">
          <span>{hasProject ? `项目：${props.selectedProject?.name}` : "待创建项目"}</span>
          <span>{props.hasRuntimeKey ? "凭证已验证" : "待验证凭证"}</span>
          <span>{selectedTemplate ? `首表：${selectedTemplate.sdkHandoff.tableName}` : "待选择模板"}</span>
          <span>{hasPreview ? `${props.previewRows.length} 条预览数据` : "待预览数据"}</span>
        </div>
        <div className="data-sdk">
          <div className="template-sdk-heading">
            <strong>SDK 查询示例</strong>
            <button type="button" disabled={props.disabled || !handoffSnippet} onClick={() => props.copyText(handoffSnippet)}>
              <Copy size={14} />
              复制
            </button>
          </div>
          {selectedTemplate ? <p>{selectedTemplate.sdkHandoff.queryGoal}</p> : null}
          <pre>{handoffSnippet || "选择模板并生成表后，这里会出现可复制的查询代码。"}</pre>
        </div>
      </section>
    </section>
  );
}
