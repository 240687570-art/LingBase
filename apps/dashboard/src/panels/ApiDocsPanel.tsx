import type { LingBaseProject, AppTable } from "@lingbase/shared";
import type { Panel } from "../types";

function sampleValueForColumn(name: string, type: string) {
  const normalizedName = name.toLowerCase();
  const normalizedType = type.toLowerCase();

  if (normalizedName.includes("phone")) return "13800000000";
  if (normalizedName.includes("email")) return "user@example.com";
  if (normalizedName.includes("status")) return "active";
  if (normalizedName.includes("amount") || normalizedName.includes("price")) return 9900;
  if (normalizedName.includes("score") || normalizedName.includes("points")) return 100;
  if (normalizedName.endsWith("_id")) return `demo-${normalizedName.replace(/_id$/, "")}`;
  if (normalizedType.includes("int")) return 1;
  if (normalizedType.includes("bool")) return false;
  if (normalizedType.includes("json")) return { source: "quickstart" };
  if (normalizedType.includes("time") || normalizedType.includes("date")) return "2026-05-25T08:00:00.000Z";

  return `示例 ${name}`;
}

export function ApiDocsPanel(props: {
  selectedProject: LingBaseProject | undefined;
  hasRuntimeKey: boolean;
  defaultTableName: string;
  defaultTable: AppTable | undefined;
  setActivePanel: (panel: Panel) => void;
  copyText: (value: string) => Promise<void>;
  disabled: boolean;
}) {
  const projectId = props.selectedProject?.id ?? "your-project-id";
  const tableName = props.defaultTableName || "app_todos";
  const sampleColumns = props.defaultTable
    ? (props.defaultTable.columns.filter((column) => !column.nullable).length > 0
      ? props.defaultTable.columns.filter((column) => !column.nullable)
      : props.defaultTable.columns).slice(0, 6)
    : [];
  const sampleInsertRow = sampleColumns.reduce<Record<string, unknown>>((row, column) => {
    row[column.name] = sampleValueForColumn(column.name, column.type);
    return row;
  }, {});
  const insertSnippet = props.defaultTable
    ? [
      `const row = await lingbase.from("${projectId}", "${tableName}").insert(`,
      JSON.stringify(sampleInsertRow, null, 2).split("\n").map((line) => `  ${line}`).join("\n"),
      ");"
    ].join("\n")
    : [
      `const row = await lingbase.from("${projectId}", "app_todos").insert({`,
      "  title: \"上线第一个客户项目\",",
      "  done: false",
      "});"
    ].join("\n");
  const snippets = [
    {
      label: "Install",
      title: "安装 SDK",
      body: "npm install @lingbase/sdk-js"
    },
    {
      label: "Client",
      title: "初始化客户端",
      body: [
        "import { createClient } from \"@lingbase/sdk-js\";",
        "",
        "const lingbase = createClient({",
        "  baseUrl: \"https://basevora.tokenaicloud.com/api\",",
        "  apiKey: process.env.LINGBASE_API_KEY",
        "});"
      ].join("\n")
    },
    {
      label: "Database",
      title: "查询数据",
      body: `const rows = await lingbase.from("${projectId}", "${tableName}").select({ limit: 20 });`
    },
    {
      label: "Database",
      title: "插入数据",
      body: insertSnippet
    },
    {
      label: "Auth",
      title: "账号登录",
      body: [
        `const session = await lingbase.signIn("${projectId}", {`,
        "  email: \"user@example.com\",",
        "  password: \"password123\"",
        "});"
      ].join("\n")
    },
    {
      label: "AI relay",
      title: "调用 AI 中转",
      body: [
        `const completion = await lingbase.createChatCompletion("${projectId}", {`,
        "  model: \"deepseek-chat\",",
        "  messages: [{ role: \"user\", content: \"总结这个客户项目\" }]",
        "});"
      ].join("\n")
    },
    {
      label: "curl",
      title: "健康检查",
      body: "curl https://basevora.tokenaicloud.com/api/health"
    }
  ];

  return (
    <section className="api-docs">
      <div className="docs-header panel">
        <div>
          <p>接入代码</p>
          <h2>复制即用的接入代码</h2>
          <span>{props.hasRuntimeKey ? "当前项目已具备服务端凭证，可以开始接入。" : "先创建并验证项目密钥，再把下面代码放进服务端。"}</span>
        </div>
        <div className="overview-actions">
          <button type="button" disabled={props.disabled} onClick={() => props.setActivePanel("keys")}>管理项目密钥</button>
          <button type="button" className="secondary" disabled={props.disabled} onClick={() => props.setActivePanel("settings")}>项目设置</button>
        </div>
      </div>

      <div className="docs-grid">
        {snippets.map((snippet) => (
          <article key={`${snippet.label}-${snippet.title}`} className="panel guide-copy-card">
            <div className="panel-heading">
              <div>
                <p>{snippet.label}</p>
                <h2>{snippet.title}</h2>
              </div>
              <button type="button" className="text-button" disabled={props.disabled} onClick={() => void props.copyText(snippet.body)}>
                复制
              </button>
            </div>
            <pre>{snippet.body}</pre>
          </article>
        ))}
      </div>
    </section>
  );
}
