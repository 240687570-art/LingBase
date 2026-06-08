import { spawn } from "node:child_process";
import { randomUUID } from "node:crypto";
import { access, cp, mkdir, mkdtemp, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import type {
  ForgePatchDraft,
  ForgeRun,
  ForgeSandboxApplyActor,
  ForgeSandboxApplyCheck,
  ForgeSandboxApplyResult,
  ForgeSandboxReleaseChecklistItem,
  ForgeSandboxReleaseCommand,
  ForgeSandboxReleasePackage,
  ForgeSandboxChange,
  ForgeSandboxCommandResult,
  ForgeSandboxPatchResult,
  ForgeSandboxRun,
  ForgeSandboxRunStatus
} from "@lingbase/shared";

interface AllowedCommand {
  executable: string;
  args: string[];
}

interface ProcessResult {
  exitCode?: number;
  timedOut: boolean;
  durationMs: number;
  stdout: string;
  stderr: string;
  error?: string;
}

export interface ForgeSandboxRunnerOptions {
  repositoryRoot?: string;
  workspaceRoot?: string;
  maxCommandTimeoutSeconds?: number;
  now?: Date;
}

export interface ForgeSandboxApplyOptions {
  repositoryRoot?: string;
  workspaceRoot?: string;
  actor?: ForgeSandboxApplyActor;
  allowedPathPrefixes?: string[];
  requiredCommands?: string[];
  requiredBranch?: string;
  now?: Date;
}

const excludedCopySegments = new Set([
  ".git",
  ".next",
  ".netlify",
  ".turbo",
  ".vercel",
  "build",
  "coverage",
  "dist",
  "node_modules",
  "playwright-report",
  "test-results"
]);

function commandExecutable(name: string): string {
  return process.platform === "win32" ? `${name}.cmd` : name;
}

function spawnTarget(executable: string, args: string[]): { executable: string; args: string[] } {
  if (process.platform === "win32" && /\.(cmd|bat)$/i.test(executable)) {
    return {
      executable: "cmd.exe",
      args: ["/d", "/s", "/c", executable, ...args]
    };
  }

  return { executable, args };
}


function isSafeRelativePath(filePath: string): boolean {
  if (!filePath || filePath.startsWith("/") || filePath.startsWith("\\") || filePath.includes("..") || filePath.includes(":")) {
    return false;
  }

  return /^[a-zA-Z0-9._@/\-]+$/.test(filePath);
}

function normalizePolicyPathPrefix(prefix: string): string {
  const normalized = prefix.trim().replaceAll("\\", "/").replace(/^\.\//, "");
  if (normalized === "*" || normalized === "/") {
    return "*";
  }

  return normalized.replace(/\*$/, "");
}

function isPathAllowedByPrefixes(filePath: string, prefixes: string[]): boolean {
  const normalizedPath = filePath.replaceAll("\\", "/").replace(/^\.\//, "");
  if (prefixes.length === 0) {
    return true;
  }

  return prefixes.some((prefix) => {
    const normalizedPrefix = normalizePolicyPathPrefix(prefix);
    if (!normalizedPrefix) {
      return false;
    }
    if (normalizedPrefix === "*") {
      return true;
    }
    if (normalizedPath === normalizedPrefix) {
      return true;
    }

    return normalizedPath.startsWith(normalizedPrefix.endsWith("/") ? normalizedPrefix : `${normalizedPrefix}/`);
  });
}

function normalizeRequiredCommands(commands: string[] | undefined): string[] {
  return (commands ?? []).map((command) => command.trim()).filter(Boolean);
}

function extractDiffTargetPath(unifiedDiff: string): string | undefined {
  const targetLine = unifiedDiff
    .split(/\r?\n/)
    .find((line) => line.startsWith("+++ b/"));
  return targetLine?.slice("+++ b/".length).trim();
}

function validatePatchDraft(patch: ForgePatchDraft): ForgeSandboxPatchResult {
  const targetPath = extractDiffTargetPath(patch.unifiedDiff) ?? patch.path;
  if (targetPath !== patch.path) {
    return {
      path: patch.path,
      status: "rejected",
      detail: `Diff target ${targetPath} does not match patch path ${patch.path}.`,
      appliedLines: 0
    };
  }

  if (!isSafeRelativePath(patch.path)) {
    return {
      path: patch.path,
      status: "rejected",
      detail: "Patch path must be a safe relative repository path.",
      appliedLines: 0
    };
  }

  if (!patch.unifiedDiff.includes(`diff --git a/${patch.path} b/${patch.path}`)) {
    return {
      path: patch.path,
      status: "rejected",
      detail: "Patch is missing a matching diff header.",
      appliedLines: 0
    };
  }

  const lines = patch.unifiedDiff.split(/\r?\n/);
  const hunkStart = lines.findIndex((line) => line.startsWith("@@"));
  if (hunkStart === -1) {
    return {
      path: patch.path,
      status: "rejected",
      detail: "Patch does not contain a unified diff hunk.",
      appliedLines: 0
    };
  }

  const appliedLines = lines
    .slice(hunkStart + 1)
    .filter((line) => line.startsWith("+") && !line.startsWith("+++"))
    .length;
  if (appliedLines === 0) {
    return {
      path: patch.path,
      status: "rejected",
      detail: "Patch hunk has no added lines to apply.",
      appliedLines: 0
    };
  }

  return {
    path: patch.path,
    status: "applied",
    detail: "Patch applied into the virtual workspace.",
    appliedLines
  };
}

function inferChangeType(patch: ForgePatchDraft): ForgeSandboxChange["changeType"] {
  if (patch.unifiedDiff.includes("new file mode") || patch.unifiedDiff.includes("--- /dev/null")) {
    return "create";
  }

  if (patch.unifiedDiff.includes("deleted file mode") || patch.unifiedDiff.includes("+++ /dev/null")) {
    return "delete";
  }

  if (patch.unifiedDiff.includes(`diff --git a/${patch.path} b/${patch.path}`)) {
    return "update";
  }

  return "unknown";
}

function diffPreview(unifiedDiff: string): string {
  return unifiedDiff.length > 2400 ? `${unifiedDiff.slice(0, 2400)}\n...` : unifiedDiff;
}

function buildChangeSet(run: ForgeRun, patchResults: ForgeSandboxPatchResult[]): ForgeSandboxChange[] {
  return run.patches.map((patch) => {
    const patchResult = patchResults.find((result) => result.path === patch.path);
    const status = patchResult?.status === "applied" ? "ready" : "blocked";
    return {
      path: patch.path,
      changeType: inferChangeType(patch),
      status,
      risk: patch.risk,
      summary: patch.summary,
      detail: status === "ready"
        ? "Patch is ready for a human writeback decision after sandbox verification."
        : patchResult?.detail ?? "Patch was not accepted by the sandbox preflight.",
      appliedLines: patchResult?.appliedLines ?? 0,
      diffPreview: diffPreview(patch.unifiedDiff),
      logPath: patchResult?.logPath
    };
  });
}

function buildPatchBundle(run: ForgeRun): string {
  return `${run.patches.map((patch) => patch.unifiedDiff).join("\n\n")}\n`;
}

function compactReleaseText(value: string | undefined, maxLength: number): string {
  const normalized = (value ?? "").replace(/\s+/g, " ").trim();
  if (!normalized) {
    return "Forge writeback";
  }
  if (normalized.length <= maxLength) {
    return normalized;
  }

  return `${normalized.slice(0, Math.max(maxLength - 3, 1)).trimEnd()}...`;
}

function releaseRiskLabel(risk: ForgeSandboxChange["risk"]): string {
  if (risk === "high") return "高风险";
  if (risk === "medium") return "中风险";
  return "低风险";
}

function releaseChangeTypeLabel(changeType: ForgeSandboxChange["changeType"]): string {
  if (changeType === "create") return "新增";
  if (changeType === "update") return "修改";
  if (changeType === "delete") return "删除";
  return "未知";
}

function uniqueNonEmpty(values: string[]): string[] {
  return Array.from(new Set(values.map((value) => value.trim()).filter(Boolean)));
}

function quoteGitArgument(value: string): string {
  return `"${value.replaceAll("\\", "/").replaceAll('"', '\\"')}"`;
}

function quoteCommitMessage(value: string): string {
  return `"${value.replaceAll('"', '\\"')}"`;
}

function buildForgeSandboxReleasePackage(
  run: ForgeRun,
  sandboxRun: ForgeSandboxRun,
  rollbackCommand: string | undefined,
  generatedAt: string,
  applyId: string
): ForgeSandboxReleasePackage {
  const changedFiles = sandboxRun.changeSet.filter((change) => change.status === "ready");
  const changeTitle = compactReleaseText(run.objective || changedFiles[0]?.summary, 58);
  const verificationCommands = uniqueNonEmpty(
    sandboxRun.commandResults.length > 0
      ? sandboxRun.commandResults.map((result) => result.command)
      : run.sandbox.commands.length > 0
        ? run.sandbox.commands.map((command) => command.command)
        : run.verification.map((step) => step.command)
  );
  const riskSummary = changedFiles.length > 0
    ? changedFiles.map(
        (change) =>
          `${releaseRiskLabel(change.risk)}：${change.path}，${releaseChangeTypeLabel(change.changeType)}，${change.summary}`
      )
    : ["未发现可发布文件变更，请人工复核写回结果。"];
  const verificationLines = verificationCommands.length > 0
    ? verificationCommands.map((command) => `- [ ] \`${command}\``)
    : ["- [ ] 人工复核 git diff 与目标功能。"];
  const changedFileLines = changedFiles.length > 0
    ? changedFiles.map(
        (change) =>
          `- ${change.path}：${releaseChangeTypeLabel(change.changeType)}，${releaseRiskLabel(change.risk)}，${change.appliedLines} 行，${change.summary}`
      )
    : ["- 无可发布文件变更。"];
  const changedPathArguments = changedFiles.map((change) => quoteGitArgument(change.path)).join(" ");
  const commitMessage = `feat: ${compactReleaseText(changeTitle, 66)}`;
  const gitCommands: ForgeSandboxReleaseCommand[] = [
    {
      label: "查看目标文件状态",
      command: changedPathArguments ? `git status --short -- ${changedPathArguments}` : "git status --short",
      purpose: "确认本次只准备提交 Forge 写回的目标文件。"
    },
    {
      label: "复核写回 diff",
      command: changedPathArguments ? `git diff -- ${changedPathArguments}` : "git diff",
      purpose: "提交前人工复核真实仓库里的代码变更。"
    },
    ...verificationCommands.map((command): ForgeSandboxReleaseCommand => ({
      label: "重新验证",
      command,
      purpose: "在真实仓库重新运行隔离执行器已通过的验证命令。"
    })),
    {
      label: "暂存变更",
      command: changedPathArguments ? `git add -- ${changedPathArguments}` : "git add -A",
      purpose: "只暂存本次写回文件，避免混入其他未提交改动。"
    },
    {
      label: "提交变更",
      command: `git commit -m ${quoteCommitMessage(commitMessage)}`,
      purpose: "使用发布包建议的提交信息创建 Git 提交。"
    }
  ];
  const releaseChecklist: ForgeSandboxReleaseChecklistItem[] = [
    {
      label: "目标文件干净",
      detail: "git status 只显示本次 Forge 写回文件，没有混入其他手工改动。"
    },
    {
      label: "Diff 已复核",
      detail: "开发者或负责人已经看过 git diff，并确认内容符合需求。"
    },
    {
      label: "验证命令通过",
      detail: verificationCommands.length > 0
        ? `已重新运行 ${verificationCommands.join("、")}。`
        : "已完成项目现有构建、类型检查或人工验证。"
    },
    {
      label: "PR 信息已填写",
      detail: "使用发布包生成的 PR 标题和描述，并保留 Forge run、Sandbox run、Apply run 审计 ID。"
    },
    {
      label: "回滚方案已确认",
      detail: rollbackCommand
        ? "发布前保存回滚命令，部署验证完成后再关闭本次发布。"
        : "发布前人工保留 patch bundle 或确认其他回滚方式。"
    }
  ];
  const rollbackPlan = rollbackCommand
    ? [
        "若尚未提交，先运行发布包里的回滚命令撤销写回 patch。",
        "若已经提交但尚未合并，使用 git reset 或关闭 PR 后重新生成任务。",
        "若已经合并，使用 git revert 回滚提交，再重新运行验证命令。",
        "回滚后刷新 Forge 写回审计，保留失败原因和处理记录。"
      ]
    : [
        "没有自动回滚命令，先人工保存 patch bundle 路径和 git diff。",
        "需要回退时，使用 git checkout 或 git restore 撤销目标文件改动。",
        "回滚后重新运行验证命令，并记录处理原因。"
      ];
  const userNextSteps = [
    "点击复制发布包，把内容发给负责合并代码的人。",
    "按 Git 命令区从上到下执行，先检查、再验证、最后提交。",
    "创建 PR 时使用发布包里的标题和描述。",
    "部署前逐项勾完发布检查。",
    "线上验证完成前，不要丢掉回滚命令。"
  ];
  const nextSteps = [
    "复核 git diff，确认写回内容符合产品意图。",
    "在目标仓库重新运行发布包里的验证命令。",
    "使用建议提交信息提交，或按发版分支规范微调。",
    "用生成的 PR 描述创建合并请求，并保留 Forge 审计 ID。",
    rollbackCommand ? "发布验证完成前保留回滚命令。" : "若无回滚命令，请先保留 patch bundle 后再发布。"
  ];
  const pullRequestTitle = `Forge: ${changeTitle}`;
  const pullRequestBody = [
    "## 摘要",
    `- ${run.objective}`,
    "",
    "## 变更文件",
    ...changedFileLines,
    "",
    "## 验证",
    ...verificationLines,
    "",
    "## 发布检查",
    ...releaseChecklist.map((item) => `- [ ] ${item.label}：${item.detail}`),
    "",
    "## 风险与回滚",
    ...riskSummary.map((risk) => `- ${risk}`),
    rollbackCommand ? `- 回滚命令：\`${rollbackCommand}\`` : "- 回滚命令：未生成，请人工保留 patch bundle。",
    ...rollbackPlan.map((step) => `- ${step}`),
    "",
    "## Git 命令",
    ...gitCommands.map((item) => `- ${item.label}：\`${item.command}\``),
    "",
    "## 审计",
    `- Forge run：${run.id}`,
    `- Sandbox run：${sandboxRun.id}`,
    `- Apply run：${applyId}`
  ].join("\n");

  return {
    title: "发布前变更包",
    commitMessage,
    pullRequestTitle,
    pullRequestBody,
    riskSummary,
    verificationCommands,
    gitCommands,
    releaseChecklist,
    rollbackCommand,
    rollbackPlan,
    changedFiles,
    nextSteps,
    userNextSteps,
    generatedAt
  };
}

function blockedApplyResult(
  base: Omit<ForgeSandboxApplyResult, "status" | "summary">,
  summary: string
): ForgeSandboxApplyResult {
  return {
    ...base,
    status: "blocked",
    summary
  };
}

function failedApplyResult(
  base: Omit<ForgeSandboxApplyResult, "status" | "summary">,
  summary: string
): ForgeSandboxApplyResult {
  return {
    ...base,
    status: "failed",
    summary
  };
}

function addApplyCheck(
  checks: ForgeSandboxApplyCheck[],
  id: string,
  label: string,
  status: ForgeSandboxApplyCheck["status"],
  detail: string
): void {
  checks.push({ id, label, status, detail });
}

function parseAllowedVerificationCommand(command: string): AllowedCommand | undefined {
  const normalized = command.trim();
  let match = normalized.match(/^npm run (typecheck|build|lint|test|test:[a-z0-9:_-]+)$/i);
  if (match?.[1]) {
    return { executable: commandExecutable("npm"), args: ["run", match[1]] };
  }

  if (/^npm test$/i.test(normalized)) {
    return { executable: commandExecutable("npm"), args: ["test"] };
  }

  match = normalized.match(/^pnpm (typecheck|build|lint|test)$/i);
  if (match?.[1]) {
    return { executable: commandExecutable("pnpm"), args: [match[1]] };
  }

  match = normalized.match(/^pnpm run (typecheck|build|lint|test|test:[a-z0-9:_-]+)$/i);
  if (match?.[1]) {
    return { executable: commandExecutable("pnpm"), args: ["run", match[1]] };
  }

  match = normalized.match(/^yarn (typecheck|build|lint|test)$/i);
  if (match?.[1]) {
    return { executable: commandExecutable("yarn"), args: [match[1]] };
  }

  match = normalized.match(/^yarn run (typecheck|build|lint|test|test:[a-z0-9:_-]+)$/i);
  if (match?.[1]) {
    return { executable: commandExecutable("yarn"), args: ["run", match[1]] };
  }

  if (/^npx playwright test$/i.test(normalized)) {
    return { executable: commandExecutable("npx"), args: ["playwright", "test"] };
  }

  return undefined;
}

function buildVirtualCommandResults(run: ForgeRun): ForgeSandboxCommandResult[] {
  return run.sandbox.commands.map((command) => {
    if (!parseAllowedVerificationCommand(command.command)) {
      return {
        command: command.command,
        purpose: command.purpose,
        timeoutSeconds: command.timeoutSeconds,
        status: "blocked",
        detail: "Command is outside the Forge sandbox allowlist and was not queued."
      };
    }

    return {
      command: command.command,
      purpose: command.purpose,
      timeoutSeconds: command.timeoutSeconds,
      status: "queued",
      detail: "Command is allowlisted. Attach a real repository workspace before executing it."
    };
  });
}

function statusFromResults(
  patchResults: ForgeSandboxPatchResult[],
  commandResults: ForgeSandboxCommandResult[],
  mode: ForgeSandboxRun["mode"]
): Pick<ForgeSandboxRun, "status" | "patchStatus" | "commandStatus" | "summary"> {
  const rejectedPatchCount = patchResults.filter((result) => result.status === "rejected").length;
  const blockedCommandCount = commandResults.filter((result) => result.status === "blocked").length;
  const failedCommandCount = commandResults.filter((result) => result.status === "failed").length;
  const queuedCommandCount = commandResults.filter((result) => result.status === "queued").length;
  const passedCommandCount = commandResults.filter((result) => result.status === "passed").length;
  const patchStatus: ForgeSandboxRunStatus = rejectedPatchCount > 0 ? "failed" : "passed";
  const commandStatus: ForgeSandboxRunStatus =
    blockedCommandCount > 0
      ? "blocked"
      : failedCommandCount > 0
        ? "failed"
        : queuedCommandCount > 0
          ? "queued"
          : "passed";
  const status: ForgeSandboxRunStatus =
    patchStatus === "failed"
      ? "failed"
      : commandStatus === "blocked"
        ? "blocked"
        : commandStatus === "failed"
          ? "failed"
          : "passed";
  const summary =
    mode === "isolated-runner"
      ? status === "passed"
        ? `Isolated runner applied ${patchResults.length} patch file(s) and passed ${passedCommandCount} command(s).`
        : `Isolated runner stopped with ${rejectedPatchCount} patch issue(s), ${blockedCommandCount} blocked command(s), ${failedCommandCount} failed command(s).`
      : status === "passed"
        ? `Virtual patch apply passed for ${patchResults.length} file(s); ${commandResults.length} command(s) are ready for a controlled runner.`
        : `Sandbox blocked: ${rejectedPatchCount} patch issue(s), ${blockedCommandCount} command issue(s).`;

  return {
    status,
    patchStatus,
    commandStatus,
    summary
  };
}

function buildSandboxReport(run: ForgeRun, sandboxRun: Omit<ForgeSandboxRun, "report">): string {
  return [
    "# Forge Sandbox Run",
    "",
    `Run ID: ${sandboxRun.id}`,
    `Forge Run: ${run.id}`,
    `Mode: ${sandboxRun.mode}`,
    `Status: ${sandboxRun.status}`,
    `Patch status: ${sandboxRun.patchStatus}`,
    `Command status: ${sandboxRun.commandStatus}`,
    sandboxRun.workspacePath ? `Workspace: ${sandboxRun.workspacePath}` : undefined,
    sandboxRun.durationMs !== undefined ? `Duration: ${sandboxRun.durationMs}ms` : undefined,
    "",
    "## Summary",
    sandboxRun.summary,
    "",
    "## Patch Apply",
    ...sandboxRun.patchResults.map(
      (result) =>
        `- ${result.path}: ${result.status}, ${result.appliedLines} line(s). ${result.detail}${result.logPath ? ` Log: ${result.logPath}` : ""}`
    ),
    "",
    "## Writeback Change Set",
    ...sandboxRun.changeSet.map(
      (change) =>
        `- ${change.path}: ${change.status}, ${change.changeType}, ${change.risk} risk, ${change.appliedLines} line(s). ${change.summary}`
    ),
    "",
    "## Verification Commands",
    ...sandboxRun.commandResults.map(
      (result) =>
        `- \`${result.command}\`: ${result.status}${result.exitCode !== undefined ? `, exit ${result.exitCode}` : ""}. ${result.detail}${result.logPath ? ` Log: ${result.logPath}` : ""}`
    ),
    "",
    "## Safety Boundary",
    sandboxRun.mode === "isolated-runner"
      ? "This runner copies the repository into an isolated workspace, applies the patch bundle there, and executes only allowlisted verification commands."
      : "This sandbox applies the patch bundle into a virtual workspace and queues only allowlisted verification commands.",
    "Arbitrary shell commands and unsafe patch paths are blocked before execution.",
    sandboxRun.artifactPaths?.length ? "" : undefined,
    sandboxRun.artifactPaths?.length ? "## Artifacts" : undefined,
    ...(sandboxRun.artifactPaths ?? []).map((artifactPath) => `- ${artifactPath}`)
  ]
    .filter((line): line is string => line !== undefined)
    .join("\n");
}

function normalizedRoot(rootPath: string): string {
  return path.resolve(rootPath);
}

function shouldCopyPath(sourceRoot: string, sourcePath: string): boolean {
  const relative = path.relative(sourceRoot, sourcePath).replace(/\\/g, "/");
  if (!relative) {
    return true;
  }

  const [firstSegment] = relative.split("/");
  if (firstSegment && excludedCopySegments.has(firstSegment)) {
    return false;
  }

  return !relative.split("/").some((segment) => excludedCopySegments.has(segment));
}

async function copyRepository(sourceRoot: string, workspacePath: string): Promise<void> {
  await cp(sourceRoot, workspacePath, {
    recursive: true,
    force: false,
    filter: (sourcePath) => shouldCopyPath(sourceRoot, sourcePath)
  });

  const sourceNodeModules = path.join(sourceRoot, "node_modules");
  const workspaceNodeModules = path.join(workspacePath, "node_modules");
  try {
    await access(sourceNodeModules);
    await symlink(sourceNodeModules, workspaceNodeModules, "junction");
  } catch {
    // The runner remains usable for patch checks even if dependencies cannot be linked.
  }
}

function outputPreview(stdout: string, stderr: string): string | undefined {
  const combined = [stdout.trim(), stderr.trim()].filter(Boolean).join("\n");
  if (!combined) {
    return undefined;
  }

  return combined.length > 1600 ? `${combined.slice(0, 1600)}\n...` : combined;
}

function runProcess(
  executable: string,
  args: string[],
  cwd: string,
  timeoutMs: number
): Promise<ProcessResult> {
  return new Promise((resolve) => {
    const startedAt = Date.now();
    const target = spawnTarget(executable, args);
    let child: ReturnType<typeof spawn>;
    try {
      child = spawn(target.executable, target.args, {
        cwd,
        shell: false,
        windowsHide: true,
        env: {
          ...process.env,
          CI: process.env.CI ?? "1"
        }
      });
    } catch (error) {
      resolve({
        timedOut: false,
        durationMs: Date.now() - startedAt,
        stdout: "",
        stderr: "",
        error: error instanceof Error ? error.message : "Process could not start."
      });
      return;
    }
    let stdout = "";
    let stderr = "";
    let settled = false;
    let timedOut = false;
    const timer = setTimeout(() => {
      timedOut = true;
      child.kill("SIGTERM");
    }, timeoutMs);

    child.stdout?.on("data", (chunk: Buffer) => {
      stdout += chunk.toString("utf8");
    });
    child.stderr?.on("data", (chunk: Buffer) => {
      stderr += chunk.toString("utf8");
    });
    child.on("error", (error) => {
      if (settled) {
        return;
      }
      settled = true;
      clearTimeout(timer);
      resolve({
        timedOut,
        durationMs: Date.now() - startedAt,
        stdout,
        stderr,
        error: error.message
      });
    });
    child.on("close", (code) => {
      if (settled) {
        return;
      }
      settled = true;
      clearTimeout(timer);
      resolve({
        exitCode: code ?? undefined,
        timedOut,
        durationMs: Date.now() - startedAt,
        stdout,
        stderr
      });
    });
  });
}

async function writeCommandLog(
  artifactDir: string,
  index: number,
  command: string,
  result: ProcessResult
): Promise<string> {
  const logPath = path.join(artifactDir, `command-${index + 1}.log`);
  await writeFile(
    logPath,
    [
      `$ ${command}`,
      `exitCode=${result.exitCode ?? "none"}`,
      `timedOut=${String(result.timedOut)}`,
      `durationMs=${result.durationMs}`,
      result.error ? `error=${result.error}` : undefined,
      "",
      "## stdout",
      result.stdout,
      "",
      "## stderr",
      result.stderr
    ]
      .filter((line): line is string => line !== undefined)
      .join("\n"),
    "utf8"
  );
  return logPath;
}

async function applyPatchBundle(
  run: ForgeRun,
  workspacePath: string,
  artifactDir: string
): Promise<{ patchResults: ForgeSandboxPatchResult[]; artifactPaths: string[] }> {
  const startedAt = Date.now();
  const patchResults = run.patches.map(validatePatchDraft);
  const artifactPaths: string[] = [];
  const rejected = patchResults.filter((result) => result.status === "rejected");
  if (rejected.length > 0) {
    return { patchResults, artifactPaths };
  }

  const patchBundlePath = path.join(artifactDir, "patch-bundle.diff");
  await writeFile(patchBundlePath, buildPatchBundle(run), "utf8");
  artifactPaths.push(patchBundlePath);

  const check = await runProcess("git", ["apply", "--check", "--whitespace=nowarn", patchBundlePath], workspacePath, 30_000);
  const checkLogPath = path.join(artifactDir, "git-apply-check.log");
  await writeFile(checkLogPath, `${check.stdout}\n${check.stderr}`, "utf8");
  artifactPaths.push(checkLogPath);
  if (check.exitCode !== 0 || check.timedOut || check.error) {
    return {
      patchResults: patchResults.map((result) => ({
        ...result,
        status: "rejected",
        detail: `git apply --check failed in the isolated workspace.${check.error ? ` ${check.error}` : ""}`,
        durationMs: Date.now() - startedAt,
        logPath: checkLogPath
      })),
      artifactPaths
    };
  }

  const applied = await runProcess("git", ["apply", "--whitespace=nowarn", patchBundlePath], workspacePath, 30_000);
  const applyLogPath = path.join(artifactDir, "git-apply.log");
  await writeFile(applyLogPath, `${applied.stdout}\n${applied.stderr}`, "utf8");
  artifactPaths.push(applyLogPath);
  if (applied.exitCode !== 0 || applied.timedOut || applied.error) {
    return {
      patchResults: patchResults.map((result) => ({
        ...result,
        status: "rejected",
        detail: `git apply failed in the isolated workspace.${applied.error ? ` ${applied.error}` : ""}`,
        durationMs: Date.now() - startedAt,
        logPath: applyLogPath
      })),
      artifactPaths
    };
  }

  return {
    patchResults: patchResults.map((result) => ({
      ...result,
      detail: "Patch applied with git apply in the isolated workspace.",
      durationMs: Date.now() - startedAt,
      logPath: applyLogPath
    })),
    artifactPaths
  };
}

async function executeSandboxCommands(
  run: ForgeRun,
  workspacePath: string,
  artifactDir: string,
  maxCommandTimeoutSeconds: number
): Promise<{ commandResults: ForgeSandboxCommandResult[]; artifactPaths: string[] }> {
  const commandResults: ForgeSandboxCommandResult[] = [];
  const artifactPaths: string[] = [];

  for (const [index, command] of run.sandbox.commands.entries()) {
    const allowed = parseAllowedVerificationCommand(command.command);
    if (!allowed) {
      commandResults.push({
        command: command.command,
        purpose: command.purpose,
        timeoutSeconds: command.timeoutSeconds,
        status: "blocked",
        detail: "Command is outside the Forge sandbox allowlist and was not executed."
      });
      continue;
    }

    const timeoutSeconds = Math.min(command.timeoutSeconds, maxCommandTimeoutSeconds);
    const result = await runProcess(allowed.executable, allowed.args, workspacePath, timeoutSeconds * 1000);
    const logPath = await writeCommandLog(artifactDir, index, command.command, result);
    artifactPaths.push(logPath);
    const status = result.exitCode === 0 && !result.timedOut && !result.error ? "passed" : "failed";
    commandResults.push({
      command: command.command,
      purpose: command.purpose,
      timeoutSeconds,
      status,
      exitCode: result.exitCode,
      durationMs: result.durationMs,
      outputPreview: outputPreview(result.stdout, result.stderr),
      logPath,
      detail: status === "passed"
        ? "Command passed in the isolated workspace."
        : result.timedOut
          ? "Command timed out in the isolated workspace."
          : result.error
            ? `Command could not start: ${result.error}`
            : "Command failed in the isolated workspace."
    });
  }

  return { commandResults, artifactPaths };
}

export function createForgeSandboxRun(run: ForgeRun, now = new Date()): ForgeSandboxRun {
  const patchResults = run.patches.map(validatePatchDraft);
  const commandResults = buildVirtualCommandResults(run);
  const changeSet = buildChangeSet(run, patchResults);
  const status = statusFromResults(patchResults, commandResults, "virtual-patch");
  const runBase: Omit<ForgeSandboxRun, "report"> = {
    id: `forge_sandbox_${randomUUID()}`,
    forgeRunId: run.id,
    codexRunId: run.id,
    mode: "virtual-patch",
    workspaceStrategy: "Apply patch bundle to an isolated virtual workspace before a real runner executes commands.",
    patchResults,
    commandResults,
    changeSet,
    createdAt: now.toISOString(),
    ...status
  };

  return {
    ...runBase,
    report: buildSandboxReport(run, runBase)
  };
}

export async function createForgeSandboxRunnerRun(
  run: ForgeRun,
  options: ForgeSandboxRunnerOptions = {}
): Promise<ForgeSandboxRun> {
  const startedAt = Date.now();
  const now = options.now ?? new Date();
  const id = `forge_sandbox_${randomUUID()}`;
  const repositoryRoot = normalizedRoot(options.repositoryRoot ?? process.cwd());
  const workspaceRoot = normalizedRoot(options.workspaceRoot ?? tmpdir());
  await mkdir(workspaceRoot, { recursive: true });
  const workspacePath = await mkdtemp(path.join(workspaceRoot, `${id}-`));
  const artifactDir = path.join(workspacePath, ".forge-artifacts");
  await mkdir(artifactDir, { recursive: true });
  await copyRepository(repositoryRoot, workspacePath);

  const patchApply = await applyPatchBundle(run, workspacePath, artifactDir);
  const commandExecution = patchApply.patchResults.some((result) => result.status === "rejected")
    ? {
        commandResults: run.sandbox.commands.map((command) => ({
          command: command.command,
          purpose: command.purpose,
          timeoutSeconds: command.timeoutSeconds,
          status: "blocked" as const,
          detail: "Patch apply failed, so this command was not executed."
        })),
        artifactPaths: []
      }
    : await executeSandboxCommands(
        run,
        workspacePath,
        artifactDir,
        Math.max(options.maxCommandTimeoutSeconds ?? 180, 1)
      );
  const artifactPaths = [...patchApply.artifactPaths, ...commandExecution.artifactPaths];
  const changeSet = buildChangeSet(run, patchApply.patchResults);
  const status = statusFromResults(patchApply.patchResults, commandExecution.commandResults, "isolated-runner");
  const runBase: Omit<ForgeSandboxRun, "report"> = {
    id,
    forgeRunId: run.id,
    codexRunId: run.id,
    mode: "isolated-runner",
    workspaceStrategy: "Copy the repository into an isolated workspace, apply the patch bundle with git apply, then run allowlisted verification commands.",
    workspacePath,
    artifactPaths,
    durationMs: Date.now() - startedAt,
    patchResults: patchApply.patchResults,
    commandResults: commandExecution.commandResults,
    changeSet,
    createdAt: now.toISOString(),
    ...status
  };

  return {
    ...runBase,
    report: buildSandboxReport(run, runBase)
  };
}

export async function applyForgeSandboxRunToRepository(
  run: ForgeRun,
  sandboxRun: ForgeSandboxRun,
  options: ForgeSandboxApplyOptions = {}
): Promise<ForgeSandboxApplyResult> {
  const now = options.now ?? new Date();
  const repositoryRoot = normalizedRoot(options.repositoryRoot ?? process.cwd());
  const workspaceRoot = normalizedRoot(options.workspaceRoot ?? tmpdir());
  const checks: ForgeSandboxApplyCheck[] = [];
  const base: Omit<ForgeSandboxApplyResult, "status" | "summary"> = {
    id: `forge_apply_${randomUUID()}`,
    forgeRunId: run.id,
    codexRunId: run.id,
    sandboxRunId: sandboxRun.id,
    repositoryRoot,
    actor: options.actor,
    changeSet: sandboxRun.changeSet,
    checks,
    createdAt: now.toISOString()
  };

  if (sandboxRun.forgeRunId !== run.id && sandboxRun.codexRunId !== run.id) {
    addApplyCheck(checks, "ownership", "沙箱归属", "blocked", "Sandbox run does not belong to this Forge run.");
    return blockedApplyResult(base, "Writeback blocked because the sandbox run does not match the Forge run.");
  }
  addApplyCheck(checks, "ownership", "沙箱归属", "passed", "Sandbox run belongs to this Forge run.");

  if (sandboxRun.mode !== "isolated-runner") {
    addApplyCheck(checks, "runner-mode", "隔离执行", "blocked", "Run the isolated runner before writing to the repository.");
    return blockedApplyResult(base, "Writeback blocked until the isolated runner passes.");
  }
  addApplyCheck(checks, "runner-mode", "隔离执行", "passed", "Sandbox run came from the isolated runner.");

  if (sandboxRun.status !== "passed" || sandboxRun.patchStatus !== "passed" || sandboxRun.commandStatus !== "passed") {
    addApplyCheck(
      checks,
      "runner-status",
      "执行结果",
      "blocked",
      `Sandbox status is ${sandboxRun.status}; patch ${sandboxRun.patchStatus}; commands ${sandboxRun.commandStatus}.`
    );
    return blockedApplyResult(base, "Writeback blocked because sandbox verification has not fully passed.");
  }
  addApplyCheck(checks, "runner-status", "执行结果", "passed", "Sandbox patch and verification commands passed.");

  const requiredCommands = normalizeRequiredCommands(options.requiredCommands);
  if (requiredCommands.length > 0) {
    const passedCommands = new Set(
      sandboxRun.commandResults
        .filter((result) => result.status === "passed")
        .map((result) => result.command.trim())
    );
    const missingCommand = requiredCommands.find((command) => !passedCommands.has(command));
    if (missingCommand) {
      addApplyCheck(
        checks,
        "required-commands",
        "必过命令",
        "blocked",
        `Required command did not pass in the isolated runner: ${missingCommand}.`
      );
      return blockedApplyResult(base, "Writeback blocked because a required verification command did not pass.");
    }
    addApplyCheck(
      checks,
      "required-commands",
      "必过命令",
      "passed",
      `${requiredCommands.length} required command(s) passed in the isolated runner.`
    );
  } else {
    addApplyCheck(checks, "required-commands", "必过命令", "passed", "No required command policy is configured.");
  }

  const patchResults = run.patches.map(validatePatchDraft);
  const rejectedPatch = patchResults.find((result) => result.status === "rejected");
  if (rejectedPatch) {
    addApplyCheck(checks, "patch-validation", "补丁结构", "blocked", rejectedPatch.detail);
    return blockedApplyResult(base, "Writeback blocked because the patch bundle failed validation.");
  }
  addApplyCheck(checks, "patch-validation", "补丁结构", "passed", `${patchResults.length} patch file(s) are valid.`);

  const targetPaths = run.patches.map((patch) => patch.path);
  const unsafePath = targetPaths.find((targetPath) => !isSafeRelativePath(targetPath));
  if (unsafePath) {
    addApplyCheck(checks, "target-paths", "目标文件", "blocked", `Unsafe target path: ${unsafePath}.`);
    return blockedApplyResult(base, "Writeback blocked because one target path is unsafe.");
  }
  addApplyCheck(checks, "target-paths", "目标文件", "passed", `${targetPaths.length} target path(s) are safe.`);

  const allowedPathPrefixes = options.allowedPathPrefixes ?? [];
  const disallowedPath = targetPaths.find((targetPath) => !isPathAllowedByPrefixes(targetPath, allowedPathPrefixes));
  if (disallowedPath) {
    addApplyCheck(
      checks,
      "path-policy",
      "路径策略",
      "blocked",
      `Target path ${disallowedPath} is outside the allowed writeback prefixes: ${allowedPathPrefixes.join(", ")}.`
    );
    return blockedApplyResult(base, "Writeback blocked because one target path is outside the configured policy.");
  }
  addApplyCheck(
    checks,
    "path-policy",
    "路径策略",
    "passed",
    allowedPathPrefixes.length > 0
      ? `${targetPaths.length} target path(s) match the allowed prefix policy.`
      : "No path prefix policy is configured; safe relative path checks still apply."
  );

  const gitRoot = await runProcess("git", ["rev-parse", "--show-toplevel"], repositoryRoot, 30_000);
  if (gitRoot.exitCode !== 0 || gitRoot.timedOut || gitRoot.error) {
    addApplyCheck(
      checks,
      "repository",
      "目标仓库",
      "blocked",
      `Could not verify repository root.${gitRoot.error ? ` ${gitRoot.error}` : ""}`
    );
    return blockedApplyResult(base, "Writeback blocked because the repository root is not a readable git worktree.");
  }
  addApplyCheck(checks, "repository", "目标仓库", "passed", `Repository root verified at ${repositoryRoot}.`);

  const requiredBranch = options.requiredBranch?.trim();
  if (requiredBranch) {
    const branch = await runProcess("git", ["rev-parse", "--abbrev-ref", "HEAD"], repositoryRoot, 30_000);
    const currentBranch = branch.stdout.trim();
    if (branch.exitCode !== 0 || branch.timedOut || branch.error || currentBranch !== requiredBranch) {
      addApplyCheck(
        checks,
        "branch-policy",
        "分支策略",
        "blocked",
        `Current branch is ${currentBranch || "unknown"}; required branch is ${requiredBranch}.`
      );
      return blockedApplyResult(base, "Writeback blocked because the repository branch does not match policy.");
    }
    addApplyCheck(checks, "branch-policy", "分支策略", "passed", `Repository branch matches ${requiredBranch}.`);
  } else {
    addApplyCheck(checks, "branch-policy", "分支策略", "passed", "No required branch policy is configured.");
  }

  const targetStatus = await runProcess("git", ["status", "--porcelain", "--", ...targetPaths], repositoryRoot, 30_000);
  if (targetStatus.exitCode !== 0 || targetStatus.timedOut || targetStatus.error) {
    addApplyCheck(
      checks,
      "target-clean",
      "目标文件干净",
      "blocked",
      `Could not inspect target file status.${targetStatus.error ? ` ${targetStatus.error}` : ""}`
    );
    return blockedApplyResult(base, "Writeback blocked because target file status could not be verified.");
  }

  const dirtyTargets = targetStatus.stdout.trim().split(/\r?\n/).filter(Boolean);
  if (dirtyTargets.length > 0) {
    addApplyCheck(
      checks,
      "target-clean",
      "目标文件干净",
      "blocked",
      `Target files have existing uncommitted changes: ${dirtyTargets.slice(0, 8).join("; ")}`
    );
    return blockedApplyResult(base, "Writeback blocked to avoid overwriting existing target-file changes.");
  }
  addApplyCheck(checks, "target-clean", "目标文件干净", "passed", "No target file has existing uncommitted changes.");

  await mkdir(workspaceRoot, { recursive: true });
  const artifactDir = await mkdtemp(path.join(workspaceRoot, `${base.id}-`));
  const patchBundlePath = path.join(artifactDir, "patch-bundle.diff");
  await writeFile(patchBundlePath, buildPatchBundle(run), "utf8");
  base.patchBundlePath = patchBundlePath;
  base.rollbackCommand = `git apply --reverse --whitespace=nowarn "${patchBundlePath}"`;

  const check = await runProcess("git", ["apply", "--check", "--whitespace=nowarn", patchBundlePath], repositoryRoot, 30_000);
  if (check.exitCode !== 0 || check.timedOut || check.error) {
    addApplyCheck(
      checks,
      "apply-check",
      "写入预检",
      "blocked",
      outputPreview(check.stdout, check.stderr) ?? check.error ?? "git apply --check failed."
    );
    return blockedApplyResult(base, "Writeback blocked because git apply --check failed.");
  }
  addApplyCheck(checks, "apply-check", "写入预检", "passed", "git apply --check passed in the target repository.");

  const applied = await runProcess("git", ["apply", "--whitespace=nowarn", patchBundlePath], repositoryRoot, 30_000);
  if (applied.exitCode !== 0 || applied.timedOut || applied.error) {
    addApplyCheck(
      checks,
      "apply",
      "写入仓库",
      "failed",
      outputPreview(applied.stdout, applied.stderr) ?? applied.error ?? "git apply failed."
    );
    return failedApplyResult(base, "Writeback failed during git apply. Review target worktree before retrying.");
  }
  addApplyCheck(checks, "apply", "写入仓库", "passed", "Patch bundle was applied to the target repository.");

  return {
    ...base,
    status: "applied",
    summary: `Applied ${targetPaths.length} file change(s) to the target repository.`,
    releasePackage: buildForgeSandboxReleasePackage(run, sandboxRun, base.rollbackCommand, now.toISOString(), base.id),
    appliedAt: now.toISOString()
  };
}
