import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mkdir, mkdtemp, readFile, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import test from "node:test";
import { createForgeAgentRun } from "./forge-agent.js";
import { applyForgeSandboxRunToRepository, createForgeSandboxRun, createForgeSandboxRunnerRun } from "./forge-sandbox.js";

function runCommand(cwd: string, executable: string, args: string[]): Promise<void> {
  return new Promise((resolve, reject) => {
    const child = spawn(executable, args, { cwd, windowsHide: true });
    let stderr = "";
    child.stderr?.on("data", (chunk: Buffer) => {
      stderr += chunk.toString("utf8");
    });
    child.on("error", reject);
    child.on("close", (code) => {
      if (code === 0) {
        resolve();
      } else {
        reject(new Error(`${executable} ${args.join(" ")} failed: ${stderr}`));
      }
    });
  });
}

async function createWritebackFixture(label: string) {
  const tempRoot = await mkdtemp(path.join(tmpdir(), `forge-${label}-test-`));
  const repositoryRoot = path.join(tempRoot, "repo");
  const workspaceRoot = path.join(tempRoot, "workspaces");
  await mkdir(path.join(repositoryRoot, "src"), { recursive: true });
  await runCommand(repositoryRoot, "git", ["init"]);
  await writeFile(
    path.join(repositoryRoot, "package.json"),
    JSON.stringify({ scripts: { test: "node ./src/generated.js" } }),
    "utf8"
  );

  const run = createForgeAgentRun(
    {
      objective: "Generate a tiny runnable file",
      files: ["src/generated.js"],
      verificationCommands: ["npm test"]
    },
    new Date("2026-05-29T00:00:00.000Z")
  );
  run.patches = [
    {
      path: "src/generated.js",
      summary: "Create a small runner fixture.",
      risk: "low",
      unifiedDiff: [
        "diff --git a/src/generated.js b/src/generated.js",
        "new file mode 100644",
        "index 0000000..1111111",
        "--- /dev/null",
        "+++ b/src/generated.js",
        "@@ -0,0 +1 @@",
        `+console.log("${label}");`
      ].join("\n")
    }
  ];
  run.sandbox.commands = [
    {
      command: "npm test",
      purpose: "Run the generated fixture.",
      timeoutSeconds: 60,
      successSignal: "exit 0"
    }
  ];

  const sandboxRun = await createForgeSandboxRunnerRun(run, {
    repositoryRoot,
    workspaceRoot,
    now: new Date("2026-05-29T00:01:00.000Z")
  });

  return { tempRoot, repositoryRoot, workspaceRoot, run, sandboxRun };
}

test("applies Forge patch drafts into a virtual sandbox", () => {
  const run = createForgeAgentRun(
    {
      objective: "Build a customer upload page",
      files: ["src/pages/UploadCenter.tsx"],
      verificationCommands: ["npm run typecheck", "npm run build"]
    },
    new Date("2026-05-29T00:00:00.000Z")
  );
  const sandboxRun = createForgeSandboxRun(run, new Date("2026-05-29T00:01:00.000Z"));

  assert.match(sandboxRun.id, /^forge_sandbox_/);
  assert.equal(sandboxRun.forgeRunId, run.id);
  assert.equal(sandboxRun.codexRunId, run.id);
  assert.equal(sandboxRun.mode, "virtual-patch");
  assert.equal(sandboxRun.status, "passed");
  assert.equal(sandboxRun.patchStatus, "passed");
  assert.equal(sandboxRun.commandStatus, "queued");
  assert.equal(sandboxRun.patchResults[0]?.status, "applied");
  assert.equal(sandboxRun.changeSet[0]?.path, "src/pages/UploadCenter.tsx");
  assert.equal(sandboxRun.changeSet[0]?.status, "ready");
  assert.equal(sandboxRun.changeSet[0]?.changeType, "create");
  assert.match(sandboxRun.changeSet[0]?.diffPreview ?? "", /diff --git/);
  assert.equal(sandboxRun.commandResults.every((command) => command.status === "queued"), true);
  assert.match(sandboxRun.report, /Forge Sandbox Run/);
  assert.match(sandboxRun.report, /Writeback Change Set/);
});

test("blocks unsafe sandbox commands", () => {
  const run = createForgeAgentRun(
    {
      objective: "Build a customer upload page",
      files: ["src/pages/UploadCenter.tsx"],
      verificationCommands: ["rm -rf ."]
    },
    new Date("2026-05-29T00:00:00.000Z")
  );
  const sandboxRun = createForgeSandboxRun(run);

  assert.equal(sandboxRun.status, "blocked");
  assert.equal(sandboxRun.commandStatus, "blocked");
  assert.equal(sandboxRun.commandResults[0]?.status, "blocked");
});

test("rejects patch paths that do not match the diff target", () => {
  const run = createForgeAgentRun(
    {
      objective: "Build a customer upload page",
      files: ["src/pages/UploadCenter.tsx"]
    },
    new Date("2026-05-29T00:00:00.000Z")
  );
  run.patches[0] = {
    ...run.patches[0]!,
    unifiedDiff: run.patches[0]!.unifiedDiff.replace("+++ b/src/pages/UploadCenter.tsx", "+++ b/../unsafe.ts")
  };
  const sandboxRun = createForgeSandboxRun(run);

  assert.equal(sandboxRun.status, "failed");
  assert.equal(sandboxRun.patchStatus, "failed");
  assert.equal(sandboxRun.patchResults[0]?.status, "rejected");
  assert.equal(sandboxRun.changeSet[0]?.status, "blocked");
});

test("applies Forge patch drafts and runs allowlisted commands in an isolated workspace", async () => {
  const tempRoot = await mkdtemp(path.join(tmpdir(), "forge-sandbox-test-"));
  const repositoryRoot = path.join(tempRoot, "repo");
  const workspaceRoot = path.join(tempRoot, "workspaces");
  await mkdir(path.join(repositoryRoot, "src"), { recursive: true });
  await runCommand(repositoryRoot, "git", ["init"]);
  await writeFile(
    path.join(repositoryRoot, "package.json"),
    JSON.stringify({ scripts: { test: "node ./src/generated.js" } }),
    "utf8"
  );
  const run = createForgeAgentRun(
    {
      objective: "Generate a tiny runnable file",
      files: ["src/generated.js"],
      verificationCommands: ["npm test"]
    },
    new Date("2026-05-29T00:00:00.000Z")
  );
  run.patches = [
    {
      path: "src/generated.js",
      summary: "Create a small runner fixture.",
      risk: "low",
      unifiedDiff: [
        "diff --git a/src/generated.js b/src/generated.js",
        "new file mode 100644",
        "index 0000000..1111111",
        "--- /dev/null",
        "+++ b/src/generated.js",
        "@@ -0,0 +1 @@",
        "+console.log(\"sandbox-ok\");"
      ].join("\n")
    }
  ];
  run.sandbox.commands = [
    {
      command: "npm test",
      purpose: "Run the generated fixture.",
      timeoutSeconds: 60,
      successSignal: "exit 0"
    }
  ];

  const sandboxRun = await createForgeSandboxRunnerRun(run, {
    repositoryRoot,
    workspaceRoot,
    now: new Date("2026-05-29T00:01:00.000Z")
  });

  assert.equal(sandboxRun.mode, "isolated-runner");
  assert.equal(sandboxRun.status, "passed");
  assert.equal(sandboxRun.patchStatus, "passed");
  assert.equal(sandboxRun.commandStatus, "passed");
  assert.equal(sandboxRun.patchResults[0]?.status, "applied");
  assert.equal(sandboxRun.changeSet[0]?.changeType, "create");
  assert.equal(sandboxRun.changeSet[0]?.status, "ready");
  assert.equal(sandboxRun.commandResults[0]?.status, "passed");
  assert.match(sandboxRun.commandResults[0]?.outputPreview ?? "", /sandbox-ok/);
  assert.ok(sandboxRun.workspacePath);
  assert.ok(sandboxRun.artifactPaths?.length);
  const generatedFile = await readFile(path.join(sandboxRun.workspacePath!, "src", "generated.js"), "utf8");
  assert.match(generatedFile, /sandbox-ok/);
  assert.match(sandboxRun.report, /isolated-runner/);
});

test("applies a passed Forge sandbox run to the target repository", async () => {
  const tempRoot = await mkdtemp(path.join(tmpdir(), "forge-apply-test-"));
  const repositoryRoot = path.join(tempRoot, "repo");
  const workspaceRoot = path.join(tempRoot, "workspaces");
  const applyWorkspaceRoot = path.join(tempRoot, "apply");
  await mkdir(path.join(repositoryRoot, "src"), { recursive: true });
  await runCommand(repositoryRoot, "git", ["init"]);
  await writeFile(
    path.join(repositoryRoot, "package.json"),
    JSON.stringify({ scripts: { test: "node ./src/generated.js" } }),
    "utf8"
  );

  const run = createForgeAgentRun(
    {
      objective: "Generate a tiny runnable file",
      files: ["src/generated.js"],
      verificationCommands: ["npm test"]
    },
    new Date("2026-05-29T00:00:00.000Z")
  );
  run.patches = [
    {
      path: "src/generated.js",
      summary: "Create a small runner fixture.",
      risk: "low",
      unifiedDiff: [
        "diff --git a/src/generated.js b/src/generated.js",
        "new file mode 100644",
        "index 0000000..1111111",
        "--- /dev/null",
        "+++ b/src/generated.js",
        "@@ -0,0 +1 @@",
        "+console.log(\"writeback-ok\");"
      ].join("\n")
    }
  ];
  run.sandbox.commands = [
    {
      command: "npm test",
      purpose: "Run the generated fixture.",
      timeoutSeconds: 60,
      successSignal: "exit 0"
    }
  ];

  const sandboxRun = await createForgeSandboxRunnerRun(run, {
    repositoryRoot,
    workspaceRoot,
    now: new Date("2026-05-29T00:01:00.000Z")
  });
  const applyResult = await applyForgeSandboxRunToRepository(run, sandboxRun, {
    repositoryRoot,
    workspaceRoot: applyWorkspaceRoot,
    actor: {
      type: "platform-account",
      id: "acct_admin",
      email: "admin@example.com"
    },
    now: new Date("2026-05-29T00:02:00.000Z")
  });

  assert.equal(applyResult.status, "applied");
  assert.equal(applyResult.sandboxRunId, sandboxRun.id);
  assert.equal(applyResult.actor?.email, "admin@example.com");
  assert.equal(applyResult.changeSet[0]?.status, "ready");
  assert.equal(applyResult.checks.every((check) => check.status === "passed"), true);
  assert.ok(applyResult.patchBundlePath);
  assert.match(applyResult.rollbackCommand ?? "", /git apply --reverse/);
  assert.equal(applyResult.releasePackage?.commitMessage, "feat: Generate a tiny runnable file");
  assert.equal(applyResult.releasePackage?.changedFiles[0]?.path, "src/generated.js");
  assert.deepEqual(applyResult.releasePackage?.verificationCommands, ["npm test"]);
  assert.equal(applyResult.releasePackage?.gitCommands?.some((item) => item.command === "npm test"), true);
  assert.match(applyResult.releasePackage?.gitCommands?.find((item) => item.label === "提交变更")?.command ?? "", /git commit/);
  assert.equal(applyResult.releasePackage?.releaseChecklist?.some((item) => item.label === "回滚方案已确认"), true);
  assert.match(applyResult.releasePackage?.rollbackPlan?.join("\n") ?? "", /回滚命令/);
  assert.match(applyResult.releasePackage?.userNextSteps?.join("\n") ?? "", /复制发布包/);
  assert.match(applyResult.releasePackage?.pullRequestBody ?? "", /Apply run/);
  const generatedFile = await readFile(path.join(repositoryRoot, "src", "generated.js"), "utf8");
  assert.match(generatedFile, /writeback-ok/);
});

test("blocks repository writeback when a target file already has changes", async () => {
  const tempRoot = await mkdtemp(path.join(tmpdir(), "forge-apply-block-test-"));
  const repositoryRoot = path.join(tempRoot, "repo");
  const workspaceRoot = path.join(tempRoot, "workspaces");
  await mkdir(path.join(repositoryRoot, "src"), { recursive: true });
  await runCommand(repositoryRoot, "git", ["init"]);
  await writeFile(
    path.join(repositoryRoot, "package.json"),
    JSON.stringify({ scripts: { test: "node ./src/generated.js" } }),
    "utf8"
  );

  const run = createForgeAgentRun(
    {
      objective: "Generate a tiny runnable file",
      files: ["src/generated.js"],
      verificationCommands: ["npm test"]
    },
    new Date("2026-05-29T00:00:00.000Z")
  );
  run.patches = [
    {
      path: "src/generated.js",
      summary: "Create a small runner fixture.",
      risk: "low",
      unifiedDiff: [
        "diff --git a/src/generated.js b/src/generated.js",
        "new file mode 100644",
        "index 0000000..1111111",
        "--- /dev/null",
        "+++ b/src/generated.js",
        "@@ -0,0 +1 @@",
        "+console.log(\"writeback-blocked\");"
      ].join("\n")
    }
  ];
  run.sandbox.commands = [
    {
      command: "npm test",
      purpose: "Run the generated fixture.",
      timeoutSeconds: 60,
      successSignal: "exit 0"
    }
  ];

  const sandboxRun = await createForgeSandboxRunnerRun(run, {
    repositoryRoot,
    workspaceRoot,
    now: new Date("2026-05-29T00:01:00.000Z")
  });
  await writeFile(path.join(repositoryRoot, "src", "generated.js"), "local draft", "utf8");

  const applyResult = await applyForgeSandboxRunToRepository(run, sandboxRun, {
    repositoryRoot,
    workspaceRoot: path.join(tempRoot, "apply"),
    now: new Date("2026-05-29T00:02:00.000Z")
  });

  assert.equal(applyResult.status, "blocked");
  assert.match(applyResult.summary, /overwriting/);
  assert.equal(applyResult.checks.find((check) => check.id === "target-clean")?.status, "blocked");
  const generatedFile = await readFile(path.join(repositoryRoot, "src", "generated.js"), "utf8");
  assert.equal(generatedFile, "local draft");
});

test("blocks repository writeback when required policy commands are missing", async () => {
  const { tempRoot, repositoryRoot, run, sandboxRun } = await createWritebackFixture("writeback-command-policy");

  const applyResult = await applyForgeSandboxRunToRepository(run, sandboxRun, {
    repositoryRoot,
    workspaceRoot: path.join(tempRoot, "apply"),
    requiredCommands: ["npm run build"],
    now: new Date("2026-05-29T00:02:00.000Z")
  });

  assert.equal(applyResult.status, "blocked");
  assert.match(applyResult.summary, /required verification command/);
  assert.equal(applyResult.checks.find((check) => check.id === "required-commands")?.status, "blocked");
});

test("blocks repository writeback outside the allowed path policy", async () => {
  const { tempRoot, repositoryRoot, run, sandboxRun } = await createWritebackFixture("writeback-path-policy");

  const applyResult = await applyForgeSandboxRunToRepository(run, sandboxRun, {
    repositoryRoot,
    workspaceRoot: path.join(tempRoot, "apply"),
    allowedPathPrefixes: ["apps/"],
    requiredCommands: ["npm test"],
    now: new Date("2026-05-29T00:02:00.000Z")
  });

  assert.equal(applyResult.status, "blocked");
  assert.match(applyResult.summary, /configured policy/);
  assert.equal(applyResult.checks.find((check) => check.id === "path-policy")?.status, "blocked");
});

test("blocks repository writeback on the wrong branch", async () => {
  const { tempRoot, repositoryRoot, run, sandboxRun } = await createWritebackFixture("writeback-branch-policy");
  await runCommand(repositoryRoot, "git", ["checkout", "-b", "feature/writeback"]);

  const applyResult = await applyForgeSandboxRunToRepository(run, sandboxRun, {
    repositoryRoot,
    workspaceRoot: path.join(tempRoot, "apply"),
    allowedPathPrefixes: ["src/"],
    requiredCommands: ["npm test"],
    requiredBranch: "main",
    now: new Date("2026-05-29T00:02:00.000Z")
  });

  assert.equal(applyResult.status, "blocked");
  assert.match(applyResult.summary, /branch/);
  assert.equal(applyResult.checks.find((check) => check.id === "branch-policy")?.status, "blocked");
});
