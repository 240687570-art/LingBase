import type { ForgeRun, ForgeSandboxRun, RuntimeStatusResponse, ForgeSandboxApplyResult, ForgeRunCapability } from "@lingbase/shared";
import type { ForgeCapabilityBenchmarkStatus, Panel, ForgeStarter } from "../types";
import { forgeStarters } from "../constants/forge";

export function inferForgeStarter(run: ForgeRun) {
  const byFile = forgeStarters.find((starter: ForgeStarter) =>
    starter.files.some((file: string) => run.files.some((plannedFile: { path: string }) => plannedFile.path === file))
  );
  if (byFile) {
    return byFile;
  }

  const byCapability = forgeStarters.find((starter: ForgeStarter) =>
    starter.capabilities.every((capability: string) => run.capabilities.includes(capability as unknown as ForgeRunCapability))
  );
  return byCapability ?? forgeStarters[0]!;
}

export function displayForgeCopy(value: string) {
  return value
    .replace(/\bCODEX\b/g, "Forge")
    .replace(/\bCodex\b/g, "Forge")
    .replace(/\bAgent Run\b/g, "开发任务");
}

export function forgeChangeTypeLabel(changeType: ForgeSandboxRun["changeSet"][number]["changeType"]) {
  if (changeType === "create") return "新增";
  if (changeType === "update") return "修改";
  if (changeType === "delete") return "删除";
  return "未知";
}

export function forgeChangeStatusLabel(status: ForgeSandboxRun["changeSet"][number]["status"]) {
  return status === "ready" ? "可确认写入" : "暂不写入";
}

export function forgeRiskLabel(risk: ForgeSandboxRun["changeSet"][number]["risk"]) {
  if (risk === "high") return "高风险";
  if (risk === "medium") return "中风险";
  return "低风险";
}

export function forgeApplyStatusLabel(status: ForgeSandboxApplyResult["status"]) {
  if (status === "applied") return "已写入";
  if (status === "blocked") return "已拦截";
  return "写入失败";
}

export function forgeApplyCheckLabel(status: ForgeSandboxApplyResult["checks"][number]["status"]) {
  if (status === "passed") return "通过";
  if (status === "blocked") return "拦截";
  return "失败";
}

export function forgeApplyActorLabel(actor: ForgeSandboxApplyResult["actor"]) {
  if (!actor) return "未知操作者";
  if (actor.type === "control-plane") return "Control Plane";
  return actor.email ?? actor.id ?? "Admin";
}

export function forgeSandboxRunStatusLabel(status: ForgeSandboxRun["status"]) {
  if (status === "passed") return "已通过";
  if (status === "failed") return "未通过";
  if (status === "blocked") return "已拦截";
  return "等待执行";
}

export function forgeSandboxPatchResultLabel(status: ForgeSandboxRun["patchResults"][number]["status"]) {
  return status === "applied" ? "补丁可应用" : "补丁被拒绝";
}

export function forgeSandboxCommandResultLabel(status: ForgeSandboxRun["commandResults"][number]["status"]) {
  if (status === "passed") return "命令通过";
  if (status === "failed") return "命令失败";
  if (status === "blocked") return "命令拦截";
  return "等待执行";
}

export function forgeSandboxModeLabel(mode: ForgeSandboxRun["mode"]) {
  return mode === "isolated-runner" ? "隔离执行器" : "预检沙箱";
}

export function forgeCapabilityStatusLabel(status: ForgeCapabilityBenchmarkStatus) {
  if (status === "ready") return "已具备";
  if (status === "partial") return "建设中";
  if (status === "blocked") return "阻塞";
  return "规划";
}

export function forgeBenchmarkLevelLabel(level: RuntimeStatusResponse["forgeRunner"]["capabilityBenchmark"]["level"]) {
  if (level === "writeback-ready") return "验证后写回";
  if (level === "sandboxed") return "隔离运行";
  return "预检阶段";
}

export function goalCanStartWithoutProject(panel: Panel) {
  return panel === "billingGoal" || panel === "forge";
}

export function storagePathInUrl(url: string, path: string) {
  const encodedPath = path.split("/").map(encodeURIComponent).join("/");
  return Boolean(url && path && (url.includes(path) || url.includes(encodedPath)));
}

export function buildUploadCurl(uploadUrl: string, uploadHeaders: Record<string, string>, fileName = "./avatar.png") {
  const uploadHeaderFlags = Object.entries(uploadHeaders)
    .map(([name, value]) => `-H "${name}: ${value}"`)
    .join(" ");
  return `curl -X PUT ${uploadHeaderFlags ? `${uploadHeaderFlags} ` : ""}"${uploadUrl}" --upload-file ${fileName}`;
}

export function extractAiAssistantContent(response: unknown) {
  if (response == null) return String(response);
  const completion = response as { choices?: Array<{ message?: { content?: unknown } }> };
  const content = completion.choices?.[0]?.message?.content;
  if (typeof content === "string" && content.trim()) {
    return content;
  }
  return JSON.stringify(response, null, 2);
}

export function formatCny(amountCents: number) {
  return `¥${(amountCents / 100).toFixed(2)}`;
}

export function formatNumber(value: number): string {
  if (value >= 1_000_000) return `${(value / 1_000_000).toFixed(1)}M`;
  if (value >= 1_000) return `${(value / 1_000).toFixed(1)}k`;
  return String(value);
}
