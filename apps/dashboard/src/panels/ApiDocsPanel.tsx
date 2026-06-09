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

function typeScriptTypeForColumn(type: string) {
  const normalizedType = type.toLowerCase();
  if (normalizedType.includes("int") || normalizedType.includes("numeric") || normalizedType.includes("float")) return "number";
  if (normalizedType.includes("bool")) return "boolean";
  if (normalizedType.includes("json")) return "Record<string, unknown>";
  return "string";
}

function typePropertyName(name: string) {
  return /^[A-Za-z_$][\w$]*$/.test(name) ? name : JSON.stringify(name);
}

function componentNameFromStarter(starterId: string) {
  return starterId
    .split("-")
    .filter(Boolean)
    .map((part) => `${part[0]?.toUpperCase() ?? ""}${part.slice(1)}`)
    .join("");
}

type ForgeInlineDiffKind = "same" | "add" | "remove";

interface ForgeInlineDiffLine {
  kind: ForgeInlineDiffKind;
  oldLine?: number;
  newLine?: number;
  text: string;
}

function splitCodeLines(value: string) {
  return value.length > 0 ? value.split("\n") : [];
}

function buildForgeInlineDiff(original: string, updated: string, maxLines = 260) {
  const originalLines = splitCodeLines(original);
  const updatedLines = splitCodeLines(updated);
  let prefix = 0;

  while (
    prefix < originalLines.length
    && prefix < updatedLines.length
    && originalLines[prefix] === updatedLines[prefix]
  ) {
    prefix += 1;
  }

  let suffix = 0;
  while (
    suffix < originalLines.length - prefix
    && suffix < updatedLines.length - prefix
    && originalLines[originalLines.length - 1 - suffix] === updatedLines[updatedLines.length - 1 - suffix]
  ) {
    suffix += 1;
  }

  const lines: ForgeInlineDiffLine[] = [];
  let oldLine = 1;
  let newLine = 1;

  for (let index = 0; index < prefix; index += 1) {
    lines.push({ kind: "same", oldLine: oldLine++, newLine: newLine++, text: originalLines[index] ?? "" });
  }

  const removed = originalLines.slice(prefix, originalLines.length - suffix);
  const added = updatedLines.slice(prefix, updatedLines.length - suffix);

  for (const text of removed) {
    lines.push({ kind: "remove", oldLine: oldLine++, text });
  }

  for (const text of added) {
    lines.push({ kind: "add", newLine: newLine++, text });
  }

  const suffixStart = originalLines.length - suffix;
  for (let index = suffixStart; index < originalLines.length; index += 1) {
    lines.push({ kind: "same", oldLine: oldLine++, newLine: newLine++, text: originalLines[index] ?? "" });
  }

  return {
    added: added.length,
    removed: removed.length,
    changed: added.length + removed.length,
    truncated: lines.length > maxLines,
    lines: lines.slice(0, maxLines)
  };
}

function buildForgeDraftPatch(path: string, original: string, updated: string) {
  const diff = buildForgeInlineDiff(original, updated, Number.MAX_SAFE_INTEGER);
  const oldLineCount = Math.max(splitCodeLines(original).length, 1);
  const newLineCount = Math.max(splitCodeLines(updated).length, 1);
  const lines = [
    `diff --git a/${path} b/${path}`,
    "index 0000000..1111111 100644",
    `--- a/${path}`,
    `+++ b/${path}`,
    `@@ -1,${oldLineCount} +1,${newLineCount} @@`,
    ...diff.lines.map((line) => `${line.kind === "add" ? "+" : line.kind === "remove" ? "-" : " "}${line.text}`)
  ];

  return lines.join("\n");
}
