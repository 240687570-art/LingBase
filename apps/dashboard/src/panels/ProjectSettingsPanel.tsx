import { Settings, KeyRound, Shield } from "lucide-react";
import type { LingBaseProject, RuntimeStatusResponse, ProjectApiKey } from "@lingbase/shared";
import type { Panel } from "../types";
import { EmptyState } from "../components/ui/EmptyState";

function buildLaunchChecks(runtimeStatus: RuntimeStatusResponse) {
  return [
    { label: "数据库", status: runtimeStatus.db.connected ? "ready" : "blocked" as const, detail: runtimeStatus.db.connected ? "已连接" : "未连接" },
    { label: "认证", status: runtimeStatus.auth.configured ? "ready" : "blocked" as const, detail: runtimeStatus.auth.configured ? "已配置" : "未配置" },
    { label: "存储", status: runtimeStatus.storage.configured ? "ready" : "blocked" as const, detail: runtimeStatus.storage.configured ? "已配置" : "未配置" },
    { label: "AI 中转", status: runtimeStatus.aiRelay.configured ? "ready" : "blocked" as const, detail: runtimeStatus.aiRelay.configured ? "已配置" : "未配置" },
    { label: "短信", status: runtimeStatus.sms.configured ? "ready" : "blocked" as const, detail: runtimeStatus.sms.configured ? "已配置" : "未配置" },
    { label: "支付", status: runtimeStatus.billing.alipayConfigured ? "ready" : "blocked" as const, detail: runtimeStatus.billing.alipayConfigured ? "已配置" : "未配置" }
  ];
}

export function ProjectSettingsPanel(props: {
  apiUrl: string;
  selectedProject: LingBaseProject | undefined;
  apiKeys: ProjectApiKey[];
  runtimeStatus: RuntimeStatusResponse | null;
  setActivePanel: (panel: Panel) => void;
  copyText: (value: string) => Promise<void>;
  disabled: boolean;
}) {
  const projectId = props.selectedProject?.id ?? "";
  const envSnippet = [
    `LINGBASE_API_URL=${props.apiUrl}`,
    `LINGBASE_PROJECT_ID=${projectId || "your-project-id"}`,
    "LINGBASE_API_KEY=lb_live_xxx"
  ].join("\n");
  const launchChecks = props.runtimeStatus ? buildLaunchChecks(props.runtimeStatus) : [];

  return (
    <section className="settings-layout">
      <div className="panel">
        <div className="panel-heading">
          <div>
            <p>上线检查</p>
            <h2>项目 readiness</h2>
          </div>
        </div>
        <div className="settings-list">
          {launchChecks.map((check) => (
            <article key={check.label} className={check.status === "ready" ? "settings-check done" : "settings-check"}>
              <span>{check.label}</span>
              <strong>{check.detail}</strong>
            </article>
          ))}
        </div>
      </div>

      <div className="panel">
        <div className="panel-heading">
          <div>
            <p>Settings</p>
            <h2>项目配置</h2>
          </div>
          <Settings size={20} />
        </div>
        <div className="settings-list">
          {([
            ["API Base URL", props.apiUrl],
            ["Project ID", projectId || "未选择项目"],
            ["Project name", props.selectedProject?.name ?? "未选择项目"],
            ["Region", props.selectedProject?.region ?? "local"],
            ["Status", props.selectedProject?.status ?? "unknown"]
          ] satisfies Array<[string, string]>).map(([label, value]) => (
            <article key={label}>
              <span>{label}</span>
              <code>{value}</code>
              <button type="button" disabled={props.disabled || !value || value === "未选择项目"} onClick={() => void props.copyText(value)}>
                复制
              </button>
            </article>
          ))}
        </div>
      </div>

      <div className="panel guide-copy-card">
        <div className="panel-heading">
          <div>
            <p>Environment</p>
            <h2>服务端环境变量</h2>
          </div>
          <button type="button" className="text-button" disabled={props.disabled} onClick={() => void props.copyText(envSnippet)}>
            复制
          </button>
        </div>
        <pre>{envSnippet}</pre>
      </div>

      <div className="panel">
        <div className="panel-heading">
          <div>
            <p>Keys</p>
            <h2>项目密钥说明</h2>
          </div>
          <KeyRound size={20} />
        </div>
        <div className="settings-key-list">
          {props.apiKeys.length === 0 ? <EmptyState text="当前项目还没有可管理的项目密钥。" /> : null}
          {props.apiKeys.map((key) => (
            <article key={key.id}>
              <strong>{key.name}</strong>
              <span>{key.prefix}</span>
              <em>{key.lastUsedAt ? `last used ${key.lastUsedAt}` : "not used yet"}</em>
            </article>
          ))}
        </div>
      </div>

      <div className="panel">
        <div className="panel-heading">
          <div>
            <p>Production</p>
            <h2>生产注意事项</h2>
          </div>
          <Shield size={20} />
        </div>
        <div className="settings-note-list">
          <article>项目密钥只放服务端，不放进浏览器源码。</article>
          <article>AI 调用走 Basevora 中转，不直接暴露上游 TokenAI 密钥。</article>
          <article>支付宝与微信支付可用于受控商用交付，微信回调上线前保留一次公网通知演练。</article>
          <article>涉及生产密钥、支付商户号和云账号的配置，只通过服务端或人工交接处理。</article>
        </div>
      </div>
    </section>
  );
}
