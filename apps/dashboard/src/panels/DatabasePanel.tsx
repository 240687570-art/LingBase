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

export function DatabasePanel(props: {
  tables: AppTable[];
  todoTitle: string;
  setTodoTitle: (value: string) => void;
  guidedTableName: string;
  previewTableName: string;
  previewRows: unknown[];
  handleCreateTodosTable: () => void;
  handleInsertTodo: (event: FormEvent<HTMLFormElement>) => void;
  handlePreviewTable: (tableName: string) => void;
  refreshDatabaseData: () => void;
  hasProject: boolean;
  hasRuntimeKey: boolean;
  setActivePanel: (panel: Panel) => void;
  disabled: boolean;
}) {
  const databaseDisabled = props.disabled || !props.hasProject || !props.hasRuntimeKey;

  return (
    <section className="grid">
      <div className="panel">
        <div className="panel-heading">
          <div>
            <p>Database</p>
            <h2>app_todos</h2>
          </div>
          <Database size={20} />
        </div>
        <div className="stack">
          <button type="button" disabled={databaseDisabled} onClick={props.handleCreateTodosTable}>Create app_todos</button>
          <form onSubmit={props.handleInsertTodo} className="form-row">
            <input
              value={props.todoTitle}
              onChange={(event) => props.setTodoTitle(event.target.value)}
              placeholder="Todo title"
            />
            <button type="submit" disabled={databaseDisabled}>Insert</button>
          </form>
          <button type="button" disabled={databaseDisabled} onClick={props.refreshDatabaseData}>Refresh rows</button>
          {!props.hasProject ? (
            <EmptyState
              text="先创建或选择项目，再使用数据表。数据表用于保存会员、订单、工单、知识库等业务数据。"
              actionLabel="去创建项目"
              onAction={() => props.setActivePanel("quickstart")}
              disabled={props.disabled}
            />
          ) : null}
          {props.hasProject && !props.hasRuntimeKey ? (
            <EmptyState
              text="先验证项目 API 密钥，再读取或写入数据表。密钥只应该放在服务端。"
              actionLabel="验证密钥"
              onAction={() => props.setActivePanel("keys")}
              disabled={props.disabled}
            />
          ) : null}
        </div>
      </div>
      <div className="panel">
        <div className="panel-heading">
          <div>
            <p>Tables & rows</p>
            <h2>{props.tables.length} table(s)</h2>
          </div>
        </div>
        <div className="stack">
          {props.guidedTableName ? (
            <div className="guided-table">
              <strong>模板演示首表</strong>
              <span>先查看 {props.guidedTableName}，确认模板表和示例数据已经生成。</span>
            </div>
          ) : null}
          {props.tables.length === 0 ? (
            <EmptyState
              text="还没有业务表。建议先去数据模板，用门店会员、私域电商、企业工单或知识库模板生成第一套表。"
              actionLabel="用模板建表"
              onAction={() => props.setActivePanel("ai")}
              disabled={props.disabled}
            />
          ) : null}
          {props.tables.map((table) => (
            <article
              key={table.tableName}
              className={table.tableName === props.guidedTableName ? "project-item highlighted" : "project-item"}
            >
              <div>
                <strong>{table.tableName}</strong>
                <span>{table.columns.length} column(s)</span>
              </div>
              <div className="item-actions">
                <em>{table.tableName === props.guidedTableName ? "首表" : table.tableName === props.previewTableName ? "预览中" : "app"}</em>
                <button type="button" disabled={databaseDisabled} onClick={() => props.handlePreviewTable(table.tableName)}>
                  预览
                </button>
              </div>
            </article>
          ))}
          <div className="row-preview-heading">
            <strong>{props.previewTableName || "No table selected"}</strong>
            <span>{props.previewRows.length} row(s) loaded</span>
          </div>
          <pre className="prompt-output">{JSON.stringify(props.previewRows, null, 2)}</pre>
        </div>
      </div>
    </section>
  );
}
