import { FormEvent } from "react";
import { Database } from "lucide-react";
import type { AppTable } from "@lingbase/shared";
import type { Panel } from "../types";
import { EmptyState } from "../components/ui/EmptyState";
import { SecondaryPageHeader } from "../components/ui/SecondaryPageHeader";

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
  const hasTables = props.tables.length > 0;

  return (
    <section className="secondary-page database-page">
      <SecondaryPageHeader
        eyebrow="业务数据"
        title="确认数据表能真实读写"
        description="普通用户只需要知道业务数据是否已经准备好。开发者可以在这里创建测试表、写入一条记录，并预览当前项目里的表数据。"
        icon={Database}
        statusItems={[
          {
            label: "项目",
            value: props.hasProject ? "已选择" : "待选择",
            detail: props.hasProject ? "数据会归属当前项目" : "先创建或选择项目",
            tone: props.hasProject ? "ready" : "pending"
          },
          {
            label: "凭证",
            value: props.hasRuntimeKey ? "已验证" : "待验证",
            detail: props.hasRuntimeKey ? "可以读写数据表" : "先验证项目密钥",
            tone: props.hasRuntimeKey ? "ready" : "pending"
          },
          {
            label: "业务表",
            value: `${props.tables.length}`,
            detail: hasTables ? "已有可预览表" : "建议先用模板生成",
            tone: hasTables ? "ready" : "info"
          }
        ]}
        actions={
          <>
            <button type="button" className="secondary" disabled={props.disabled} onClick={() => props.setActivePanel("dataGoal")}>
              用业务模板
            </button>
            <button type="button" disabled={databaseDisabled} onClick={props.refreshDatabaseData}>
              刷新数据
            </button>
          </>
        }
      />

      <div className="secondary-grid">
      <section className="panel secondary-tool-panel">
        <div className="panel-heading">
          <div>
            <p>快速验证</p>
            <h2>创建 app_todos 测试表</h2>
          </div>
          <Database size={20} />
        </div>
        <p className="secondary-panel-copy">
          这一步用于确认当前项目的数据读写链路可用。正式业务建议从「业务模板」开始生成会员、订单、工单或知识库表。
        </p>
        <div className="stack">
          <button type="button" disabled={databaseDisabled} onClick={props.handleCreateTodosTable}>创建 app_todos</button>
          <form onSubmit={props.handleInsertTodo} className="form-row">
            <input
              value={props.todoTitle}
              onChange={(event) => props.setTodoTitle(event.target.value)}
              placeholder="输入一条待办标题"
            />
            <button type="submit" disabled={databaseDisabled}>写入</button>
          </form>
          <button type="button" className="secondary" disabled={databaseDisabled} onClick={props.refreshDatabaseData}>刷新行数据</button>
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
      </section>
      <section className="panel secondary-list-panel">
        <div className="panel-heading">
          <div>
            <p>表和预览</p>
            <h2>{props.tables.length} 张业务表</h2>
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
              onAction={() => props.setActivePanel("dataGoal")}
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
                <span>{table.columns.length} 个字段</span>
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
            <span>{props.previewRows.length} 行已加载</span>
          </div>
          <pre className="prompt-output">{JSON.stringify(props.previewRows, null, 2)}</pre>
        </div>
      </section>
      </div>
    </section>
  );
}
