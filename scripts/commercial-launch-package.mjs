import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { basename, dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { writeProductionEnvHandoff } from "./production-env-handoff.mjs";

const DEFAULT_PACKAGE_DIR = "outputs/commercial-launch-package";

const packageFiles = [
  {
    source: "outputs/commercial-readiness-report.md",
    target: "commercial-readiness-report.md",
    description: "Automated commercial readiness GO/NO-GO report."
  },
  {
    source: "outputs/commercial-go-live-report.md",
    target: "commercial-go-live-report.md",
    description: "Final combined controlled commercial launch GO/NO-GO decision."
  },
  {
    source: "outputs/commercial-approval-checklist.md",
    target: "commercial-approval-checklist.md",
    description: "Human approval gate checklist."
  },
  {
    source: "outputs/commercial-approval-intake.md",
    target: "commercial-approval-intake.md",
    description: "Fillable non-secret approval intake form."
  },
  {
    source: "outputs/commercial-launch-workorders.md",
    target: "commercial-launch-workorders.md",
    description: "Owner-role workorders for remaining NO-GO blockers."
  },
  {
    source: "outputs/commercial-approval.env.example",
    target: "commercial-approval.env.example",
    description: "Non-secret approval env template with placeholders only."
  },
  {
    source: "outputs/commercial-readiness.json",
    target: "commercial-readiness.json",
    description: "Machine-readable automated readiness smoke summary."
  },
  {
    source: "outputs/first-batch-user-launch-checklist.md",
    target: "first-batch-user-launch-checklist.md",
    description: "Executable checklist for the first invited user wave."
  },
  {
    source: "outputs/production-env-handoff/README.md",
    target: "production-env-handoff/README.md",
    description: "Production environment handoff guide."
  },
  {
    source: "outputs/production-env-handoff/basevora.production.env.example",
    target: "production-env-handoff/basevora.production.env.example",
    description: "Placeholder-only production environment template."
  },
  {
    source: "outputs/production-env-handoff/production-env-checklist.md",
    target: "production-env-handoff/production-env-checklist.md",
    description: "Production environment operator checklist."
  },
  {
    source: "outputs/production-env-handoff/production-env-manifest.json",
    target: "production-env-handoff/production-env-manifest.json",
    description: "Machine-readable production environment handoff inventory."
  },
  {
    source: "docs/operations/commercial-readiness-smoke.md",
    target: "docs/commercial-readiness-smoke.md",
    description: "Readiness smoke runbook."
  },
  {
    source: "docs/operations/commercial-approval-gates.md",
    target: "docs/commercial-approval-gates.md",
    description: "Approval gate runbook."
  },
  {
    source: "docs/operations/commercial-go-live-check.md",
    target: "docs/commercial-go-live-check.md",
    description: "Final go-live check runbook."
  },
  {
    source: "docs/operations/first-batch-user-launch-checklist.md",
    target: "docs/first-batch-user-launch-checklist.md",
    description: "First-batch user launch operating checklist."
  }
];

const unsafePatterns = [
  { label: "test fixture secret", pattern: /super-secret/i },
  { label: "OpenAI-style project key", pattern: /sk-proj-[A-Za-z0-9_-]{16,}/ },
  { label: "OpenAI-style secret key", pattern: /sk-[A-Za-z0-9_-]{24,}/ },
  { label: "private key block", pattern: /-----BEGIN [A-Z ]*PRIVATE KEY-----/ },
  { label: "AWS access key", pattern: /AKIA[0-9A-Z]{16}/ },
  { label: "LingBase raw API key", pattern: /lb_secret_[A-Za-z0-9_-]+/ }
];

function parseArgs(argv = process.argv.slice(2)) {
  const options = {
    packageDir: DEFAULT_PACKAGE_DIR,
    json: false
  };

  for (const arg of argv) {
    if (arg === "--json") {
      options.json = true;
      continue;
    }

    if (arg.startsWith("--dir=")) {
      options.packageDir = arg.slice("--dir=".length);
    }
  }

  return options;
}

function assertSafeContent(path, content) {
  for (const unsafe of unsafePatterns) {
    if (unsafe.pattern.test(content)) {
      throw new Error(`Refusing to package ${path}: matched ${unsafe.label}.`);
    }
  }
}

async function writePackageFile(path, content) {
  await mkdir(dirname(path), { recursive: true });
  await writeFile(path, content, "utf8");
}

function sha256(content) {
  return createHash("sha256").update(content).digest("hex");
}

function buildReadme(manifest) {
  const lines = [
    "# Basevora Commercial Launch Package",
    "",
    `Generated at: ${manifest.generatedAt}`,
    "",
    "## Purpose",
    "",
    "This package collects the non-secret commercial launch evidence, final GO/NO-GO decision, approval checklist, and remaining workorders for handoff.",
    "",
    "## Current Decision",
    "",
    `- Decision: ${manifest.decision}`,
    `- Package status: ${manifest.status}`,
    "",
    "## Files",
    "",
    "| File | Description | SHA-256 |",
    "| --- | --- | --- |",
    ...manifest.files.map((file) => `| ${file.path} | ${file.description} | \`${file.sha256}\` |`),
    "",
    "## Completion Commands",
    "",
    "```bash",
    "npm run test:commercial-readiness",
    "npm run write:commercial-readiness-report",
    "npm run check:commercial-approvals",
    "npm run write:commercial-approval-intake",
    "npm run write:commercial-approval-checklist",
    "npm run check:commercial-go-live",
    "npm run write:commercial-go-live-report",
    "npm run write:commercial-launch-workorders",
    "npm run write:production-env-handoff",
    "npm run write:commercial-launch-package",
    "```",
    "",
    "## Secret Boundary",
    "",
    ...manifest.secretBoundary.map((item) => `- ${item}`),
    ""
  ];

  return lines.join("\n");
}

function decisionFromGoLive(content) {
  const match = content.match(/^Decision:\s*(GO|NO-GO)\s*$/m);
  return match?.[1] ?? "UNKNOWN";
}

export async function writeCommercialLaunchPackage(options = {}) {
  const cwd = options.cwd ?? resolve(fileURLToPath(new URL("..", import.meta.url)));
  const packageDir = resolve(cwd, options.packageDir ?? DEFAULT_PACKAGE_DIR);
  await mkdir(packageDir, { recursive: true });
  await writeProductionEnvHandoff({ cwd, outputDir: "outputs/production-env-handoff" });

  const copiedFiles = [];
  let decision = "UNKNOWN";

  for (const item of packageFiles) {
    const sourcePath = resolve(cwd, item.source);
    const targetPath = resolve(packageDir, item.target);
    const content = await readFile(sourcePath, "utf8");
    assertSafeContent(item.source, content);

    if (item.target === "commercial-go-live-report.md") {
      decision = decisionFromGoLive(content);
    }

    await writePackageFile(targetPath, content);
    copiedFiles.push({
      path: item.target,
      source: item.source,
      description: item.description,
      bytes: Buffer.byteLength(content),
      sha256: sha256(content)
    });
  }

  const manifest = {
    generatedAt: new Date().toISOString(),
    kind: "basevora-commercial-launch-package",
    decision,
    status: decision === "GO" ? "ready-for-final-signoff" : "blocked",
    files: copiedFiles,
    secretBoundary: [
      "This package is intended to contain non-secret launch evidence only.",
      "Do not add production secrets, provider credentials, private keys, customer data, payment credentials, or real connection strings.",
      "Use the approved secret manager or deployment platform for final production values."
    ]
  };

  const manifestContent = `${JSON.stringify(manifest, null, 2)}\n`;
  assertSafeContent("commercial-launch-package-manifest.json", manifestContent);
  await writePackageFile(join(packageDir, "commercial-launch-package-manifest.json"), manifestContent);

  const readmeContent = buildReadme(manifest);
  assertSafeContent("README.md", readmeContent);
  await writePackageFile(join(packageDir, "README.md"), readmeContent);

  return {
    ok: true,
    result: "package-written",
    path: packageDir,
    decision,
    status: manifest.status,
    files: copiedFiles.length + 2
  };
}

export async function main(argv = process.argv.slice(2)) {
  const options = parseArgs(argv);
  const result = await writeCommercialLaunchPackage(options);
  if (options.json) {
    console.log(JSON.stringify(result, null, 2));
  } else {
    console.log(`Wrote Basevora commercial launch package to ${result.path}`);
    console.log(`Decision: ${result.decision}`);
    console.log(`Files: ${result.files}`);
  }
  return result;
}

function isMainModule() {
  return process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url);
}

if (isMainModule()) {
  try {
    await main();
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    if (process.argv.includes("--json")) {
      console.log(JSON.stringify({ ok: false, result: "error", error: message }, null, 2));
    } else {
      console.error(`Commercial launch package failed: ${message}`);
    }
    process.exitCode = 1;
  }
}
