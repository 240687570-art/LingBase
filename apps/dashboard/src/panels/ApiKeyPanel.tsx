import type { FormEvent } from "react";
import { KeyRound } from "lucide-react";
import type { ProjectApiKey } from "@lingbase/shared";
import type { Panel } from "../types";
import { EmptyState } from "../components/ui/EmptyState";
import { SecondaryPageHeader } from "../components/ui/SecondaryPageHeader";

export function ApiKeyPanel(props: {
  apiKeyInput: string;
  setApiKeyInput: (value: string) => void;
  apiKeys: ProjectApiKey[];
  keyStatus: string;
  handleCreateKey: (event: FormEvent<HTMLFormElement>) => void;
  handleVerifyKey: () => void;
  setActivePanel: (panel: Panel) => void;
  copyText: (value: string) => Promise<void>;
  hasProject: boolean;
  disabled: boolean;
}) {
  const hasEnteredKey = Boolean(props.apiKeyInput);
  const hasManagedKeys = props.apiKeys.length > 0;

  return (
    <section className="secondary-page api-key-page">
      <SecondaryPageHeader
        eyebrow="项目密钥"
        title="把服务端凭证准备好"
        description="密钥只应该放在服务端。先创建并保存原始密钥，再验证它能访问当前项目，之后才能安全接入数据、登录、文件和 AI 能力。"
        icon={KeyRound}
        statusItems={[
          {
            label: "项目",
            value: props.hasProject ? "已选择" : "待选择",
            detail: props.hasProject ? "可以管理当前项目密钥" : "先创建或选择项目",
            tone: props.hasProject ? "ready" : "pending"
          },
          {
            label: "凭证",
            value: hasEnteredKey ? "已填写" : "待填写",
            detail: props.keyStatus,
            tone: hasEnteredKey ? "ready" : "pending"
          },
          {
            label: "密钥数",
            value: `${props.apiKeys.length}`,
            detail: hasManagedKeys ? "已有可管理密钥" : "建议创建第一个密钥",
            tone: hasManagedKeys ? "ready" : "pending"
          }
        ]}
        actions={
          <>
            <button type="button" className="secondary" disabled={props.disabled} onClick={() => props.setActivePanel("apiDocs")}>
              查看接入代码
            </button>
            <button type="button" disabled={props.disabled || !props.hasProject || !hasEnteredKey} onClick={props.handleVerifyKey}>
              验证凭证
            </button>
          </>
        }
      />

      <div className="secondary-grid">
        <section className="panel secondary-tool-panel">
          <div className="panel-heading">
            <div>
              <p>第一步</p>
              <h2>创建并保存密钥</h2>
            </div>
            <KeyRound size={20} />
          </div>
          <p className="secondary-panel-copy">
            原始密钥只显示一次。创建后先保存到服务端环境变量或密钥管理系统，再继续验证。
          </p>
          <form onSubmit={props.handleCreateKey} className="form-row">
            <input value="控制台调试密钥" readOnly />
            <button type="submit" disabled={props.disabled || !props.hasProject}>创建密钥</button>
          </form>
        </section>

        <section className="panel secondary-tool-panel">
          <div className="panel-heading">
            <div>
              <p>第二步</p>
              <h2>验证当前凭证</h2>
            </div>
          </div>
          <div className="stack">
            <input
              id="project-api-key-input"
              value={props.apiKeyInput}
              onChange={(event) => props.setApiKeyInput(event.target.value)}
              placeholder="粘贴原始 API 密钥"
            />
            <div className="button-row">
              <button type="button" className="secondary" disabled={props.disabled || !hasEnteredKey} onClick={() => void props.copyText(props.apiKeyInput)}>
                复制密钥
              </button>
              <button type="button" disabled={props.disabled || !props.hasProject || !hasEnteredKey} onClick={props.handleVerifyKey}>
                验证密钥
              </button>
            </div>
            <p className="secondary-status-note">{props.keyStatus}</p>
          </div>
        </section>

        <section className="panel secondary-list-panel">
          <div className="panel-heading">
            <div>
              <p>密钥列表</p>
              <h2>当前项目的服务端凭证</h2>
            </div>
          </div>
        {!props.hasProject ? (
          <EmptyState
            text="先创建或选择项目，再管理 API 密钥。"
            hint="API 密钥用于服务端调用 Basevora 接口，每个项目可以有多个密钥。"
            actionLabel="去创建项目"
            onAction={() => props.setActivePanel("quickstart")}
            disabled={props.disabled}
          />
        ) : null}
        {props.hasProject && props.apiKeys.length === 0 ? (
          <EmptyState
            text="当前项目还没有 API 密钥。"
            hint="点击上方创建密钥，复制保存后再验证。"
            actionLabel="填写已有密钥"
            onAction={() => document.getElementById("project-api-key-input")?.focus()}
            disabled={props.disabled}
          />
        ) : null}
        {props.apiKeys.map((key) => (
          <article key={key.id} className="project-item">
            <div>
              <strong>{key.name}</strong>
              <span>{key.prefix}</span>
            </div>
            <em>{key.lastUsedAt ? "used" : "new"}</em>
          </article>
        ))}
        </section>
      </div>
    </section>
  );
}
