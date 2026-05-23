const env = process.env;
const jsonOutput = process.argv.includes("--json");
const envFileArg = process.argv.find((arg) => arg.startsWith("--env-file="));
const envFilePath = envFileArg ? envFileArg.slice("--env-file=".length) : undefined;
const writeEnvExampleArg = process.argv.find((arg) => arg.startsWith("--write-env-example="));
const writeEnvExamplePath = writeEnvExampleArg
  ? writeEnvExampleArg.slice("--write-env-example=".length)
  : undefined;
const writeHandoverManifestArg = process.argv.find((arg) => arg.startsWith("--write-handover-manifest="));
const writeHandoverManifestPath = writeHandoverManifestArg
  ? writeHandoverManifestArg.slice("--write-handover-manifest=".length)
  : undefined;
const writeHandoverReportArg = process.argv.find((arg) => arg.startsWith("--write-handover-report="));
const writeHandoverReportPath = writeHandoverReportArg
  ? writeHandoverReportArg.slice("--write-handover-report=".length)
  : undefined;
const writeAcceptanceChecklistArg = process.argv.find((arg) =>
  arg.startsWith("--write-acceptance-checklist=")
);
const writeAcceptanceChecklistPath = writeAcceptanceChecklistArg
  ? writeAcceptanceChecklistArg.slice("--write-acceptance-checklist=".length)
  : undefined;
const writePackageManifestArg = process.argv.find((arg) => arg.startsWith("--write-package-manifest="));
const writePackageManifestPath = writePackageManifestArg
  ? writePackageManifestArg.slice("--write-package-manifest=".length)
  : undefined;
const writePackageDirArg = process.argv.find((arg) => arg.startsWith("--write-package-dir="));
const writePackageDirPath = writePackageDirArg ? writePackageDirArg.slice("--write-package-dir=".length) : undefined;
const writeBackupManifestArg = process.argv.find((arg) => arg.startsWith("--write-backup-manifest="));
const writeBackupManifestPath = writeBackupManifestArg
  ? writeBackupManifestArg.slice("--write-backup-manifest=".length)
  : undefined;

const required = [
  {
    name: "DATABASE_URL",
    detail: "Postgres connection string for LingBase control-plane data."
  },
  {
    name: "API_KEY_PEPPER",
    detail: "Pepper used when hashing project API keys."
  },
  {
    name: "JWT_SECRET",
    detail: "Secret used for Auth access token signing."
  },
  {
    name: "LINGBASE_CONTROL_PLANE_TOKEN",
    detail: "Shared token required for project and API key management routes."
  },
  {
    name: "VITE_LINGBASE_CONTROL_PLANE_TOKEN",
    detail: "Dashboard build-time token used to call protected control-plane routes."
  },
  {
    name: "AUTH_RETURN_TEST_TOKENS",
    expected: "false",
    detail: "Must be false outside local development."
  },
  {
    name: "AUTH_DELIVERY_PROVIDER",
    expected: "webhook",
    detail: "Private deployments should deliver Auth tokens through a customer-controlled gateway."
  },
  {
    name: "AUTH_DELIVERY_WEBHOOK_URL",
    detail: "Customer notification gateway endpoint for password reset and email verification."
  },
  {
    name: "AUTH_DELIVERY_WEBHOOK_SECRET",
    detail: "Shared secret for signing Auth delivery webhook events."
  },
  {
    name: "S3_ENDPOINT",
    aliases: ["MINIO_ENDPOINT"],
    detail: "S3-compatible object storage endpoint."
  },
  {
    name: "S3_ACCESS_KEY",
    aliases: ["MINIO_ACCESS_KEY"],
    detail: "Object storage access key."
  },
  {
    name: "S3_SECRET_KEY",
    aliases: ["MINIO_SECRET_KEY"],
    detail: "Object storage secret key."
  },
  {
    name: "S3_BUCKET",
    aliases: ["MINIO_BUCKET"],
    detail: "Object storage bucket for LingBase files."
  }
];

const recommended = [
  {
    name: "LINGBASE_PUBLIC_API_URL",
    detail: "Smoke test target API URL."
  },
  {
    name: "S3_REGION",
    detail: "Object storage region; use local only for development."
  },
  {
    name: "REDIS_URL",
    detail: "Redis connection string for distributed Auth rate limiting."
  },
  {
    name: "SESSION_TTL_SECONDS",
    detail: "Auth session TTL matched to customer policy."
  },
  {
    name: "AUTH_DELIVERY_WEBHOOK_MAX_ATTEMPTS",
    detail: "Webhook delivery retry attempts for transient notification gateway failures."
  },
  {
    name: "AUTH_DELIVERY_WEBHOOK_RETRY_DELAY_MS",
    detail: "Delay between Auth delivery webhook retry attempts."
  },
  {
    name: "AUTH_EMAIL_RATE_LIMIT_MAX",
    detail: "Max Auth email-based requests per rate-limit window."
  },
  {
    name: "AUTH_EMAIL_RATE_LIMIT_WINDOW_MS",
    detail: "Window for Auth signup, signin, password reset, and email verification limits."
  },
  {
    name: "AUTH_REFRESH_RATE_LIMIT_MAX",
    detail: "Max Auth refresh requests per rate-limit window."
  },
  {
    name: "AUTH_REFRESH_RATE_LIMIT_WINDOW_MS",
    detail: "Window for Auth refresh request limits."
  }
];

const approvals = [
  "Docker-capable host or verified runtime environment",
  "Backup location, retention policy, and restore owner",
  "Notification provider ownership and SMS/email sender approval",
  "Production secrets storage location",
  "Pilot pricing, SLA, and support commitments"
];

const acceptanceChecks = [
  {
    area: "Runtime",
    checks: [
      "API health endpoint returns OK.",
      "Dashboard can reach the target API.",
      "Runtime status warnings are reviewed and assigned."
    ]
  },
  {
    area: "Project And API Keys",
    checks: [
      "A project can be created.",
      "A project API key can be generated.",
      "API key verification succeeds without exposing the raw key after creation.",
      "Raw API key is stored only in the customer-approved secret location."
    ]
  },
  {
    area: "Auth",
    checks: [
      "Email/password signup works.",
      "Signin works.",
      "Refresh token rotation works.",
      "Password reset request is delivered through the configured webhook.",
      "Email verification request is delivered through the configured webhook."
    ]
  },
  {
    area: "Database",
    checks: [
      "An app table can be created.",
      "A row can be inserted.",
      "Rows can be listed through the API and SDK."
    ]
  },
  {
    area: "Storage",
    checks: [
      "A storage bucket can be created.",
      "Signed upload URL generation works.",
      "Signed download URL generation works.",
      "Object metadata remains project-isolated."
    ]
  },
  {
    area: "Operations Handover",
    checks: [
      "Deployment env template is generated or reviewed.",
      "Non-secret handover manifest is generated.",
      "Readable handover report is generated.",
      "Backup and restore owner is named.",
      "Known warnings, blocked items, and approval gates are recorded."
    ]
  }
];

const deliveryArtifacts = [
  {
    name: "deployment.env.example",
    command: "npm run write:deployment-env-example",
    audience: "Customer operator",
    secretPolicy: "Placeholders only; final values stay in the customer secret manager."
  },
  {
    name: "deployment-handover.json",
    command: "npm run write:deployment-handover",
    audience: "Automation, CI, and AI staff",
    secretPolicy: "Non-secret readiness status only."
  },
  {
    name: "deployment-handover.md",
    command: "npm run write:deployment-handover-report",
    audience: "Customer operator and implementation team",
    secretPolicy: "Readable status without raw secrets."
  },
  {
    name: "deployment-acceptance.md",
    command: "npm run write:deployment-acceptance",
    audience: "Customer technical owner and LingBase implementation owner",
    secretPolicy: "Checklist only; no customer data or credentials."
  },
  {
    name: "backup-manifest.json",
    command: "npm run write:backup-manifest",
    audience: "Customer operator and LingBase implementation owner",
    secretPolicy: "Non-secret backup target and ownership inventory."
  },
  {
    name: "deployment-package-checksums.json",
    command: "npm run write:deployment-package",
    audience: "Customer operator, implementation team, and AI staff",
    secretPolicy: "Hashes and file sizes for generated non-secret package artifacts."
  },
  {
    name: "docs/operations/private-deployment-checklist.md",
    command: "tracked in repository",
    audience: "Implementation team",
    secretPolicy: "Operational procedure only."
  },
  {
    name: "docs/operations/backup-restore-plan.md",
    command: "tracked in repository",
    audience: "Customer operator and implementation team",
    secretPolicy: "Names backup targets without storing customer data."
  },
  {
    name: "docs/operations/verification-log.md",
    command: "tracked in repository",
    audience: "LingBase implementation owner and AI staff",
    secretPolicy: "Records results, blockers, and commands without raw secrets."
  }
];

const backupTargets = [
  {
    name: "Postgres control-plane database",
    scope:
      "Projects, API key metadata, Auth config, Auth users, sessions, audit logs, app table metadata, and Storage metadata.",
    suggestedCommand: 'pg_dump "$DATABASE_URL" --format=custom --file=lingbase-control.dump',
    owner: "Customer database operator",
    secretPolicy:
      "Command uses DATABASE_URL from the customer secret manager; do not write the connection string into docs."
  },
  {
    name: "Object storage bucket",
    scope: "Configured S3_BUCKET and project-isolated object prefixes.",
    suggestedCommand: "Use customer-approved S3, MinIO, OSS, or COS replication/export tooling.",
    owner: "Customer storage operator",
    secretPolicy: "Object data stays in customer-controlled backup storage."
  },
  {
    name: "Configuration inventory",
    scope: "Names and readiness status for deployment configuration, without raw values.",
    suggestedCommand: "npm run write:deployment-handover",
    owner: "LingBase implementation owner",
    secretPolicy: "Record variable names and statuses only."
  },
  {
    name: "Operations handover documents",
    scope:
      "Private deployment checklist, backup/restore plan, generated handover report, acceptance checklist, and verification log.",
    suggestedCommand: "npm run write:deployment-package",
    owner: "LingBase implementation owner",
    secretPolicy: "Generated outputs must remain non-secret."
  }
];

const exampleValues = new Map([
  ["DATABASE_URL", "postgres://lingbase:REPLACE_ME@postgres:5432/lingbase"],
  ["API_KEY_PEPPER", "REPLACE_WITH_RANDOM_32_BYTES"],
  ["JWT_SECRET", "REPLACE_WITH_RANDOM_32_BYTES"],
  ["LINGBASE_CONTROL_PLANE_TOKEN", "REPLACE_WITH_RANDOM_32_BYTES"],
  ["VITE_LINGBASE_CONTROL_PLANE_TOKEN", "REPLACE_WITH_RANDOM_32_BYTES"],
  ["AUTH_RETURN_TEST_TOKENS", "false"],
  ["AUTH_DELIVERY_PROVIDER", "webhook"],
  ["AUTH_DELIVERY_WEBHOOK_URL", "https://notify.example.com/lingbase/auth"],
  ["AUTH_DELIVERY_WEBHOOK_SECRET", "REPLACE_WITH_WEBHOOK_SIGNING_SECRET"],
  ["S3_ENDPOINT", "https://s3.example.com"],
  ["S3_ACCESS_KEY", "REPLACE_WITH_S3_ACCESS_KEY"],
  ["S3_SECRET_KEY", "REPLACE_WITH_S3_SECRET_KEY"],
  ["S3_BUCKET", "lingbase-private"],
  ["LINGBASE_PUBLIC_API_URL", "https://api.example.com"],
  ["S3_REGION", "cn-east-1"],
  ["REDIS_URL", "redis://redis:6379"],
  ["SESSION_TTL_SECONDS", "604800"],
  ["AUTH_DELIVERY_WEBHOOK_MAX_ATTEMPTS", "3"],
  ["AUTH_DELIVERY_WEBHOOK_RETRY_DELAY_MS", "250"],
  ["AUTH_EMAIL_RATE_LIMIT_MAX", "8"],
  ["AUTH_EMAIL_RATE_LIMIT_WINDOW_MS", "60000"],
  ["AUTH_REFRESH_RATE_LIMIT_MAX", "30"],
  ["AUTH_REFRESH_RATE_LIMIT_WINDOW_MS", "60000"]
]);

async function loadEnvFile(path) {
  if (!path) {
    return {};
  }

  const { readFile } = await import("node:fs/promises");
  const text = await readFile(path, "utf8");
  const values = {};

  for (const rawLine of text.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) {
      continue;
    }

    const separator = line.indexOf("=");
    if (separator === -1) {
      continue;
    }

    const key = line.slice(0, separator).trim();
    const rawValue = line.slice(separator + 1).trim();
    if (!key) {
      continue;
    }

    values[key] = rawValue.replace(/^["']|["']$/g, "");
  }

  return values;
}

function envExampleLine(item) {
  const value = item.expected ?? exampleValues.get(item.name) ?? "REPLACE_ME";
  return [`# ${item.detail}`, `${item.name}=${value}`].join("\n");
}

function buildEnvExample() {
  const lines = [
    "# LingBase private deployment environment template",
    "# Generated placeholders only. Do not commit real customer secrets.",
    "# Store final values in the customer-approved secret manager or deployment system.",
    "",
    "# Required configuration"
  ];

  for (const item of required) {
    lines.push(envExampleLine(item), "");
  }

  lines.push("# Recommended configuration");
  for (const item of recommended) {
    lines.push(envExampleLine(item), "");
  }

  return lines.join("\n");
}

async function writeEnvExample(path) {
  if (!path) {
    throw new Error("--write-env-example requires a target path.");
  }

  const { writeFile } = await import("node:fs/promises");
  await writeFile(path, buildEnvExample(), "utf8");
  return {
    ok: true,
    result: "template-written",
    path,
    summary: {
      required: required.length,
      recommended: recommended.length
    }
  };
}

function publicCheckItem(item) {
  const publicItem = {
    name: item.name,
    status: item.status,
    detail: item.detail
  };

  if (item.expected) {
    publicItem.expected = item.expected;
  }

  return publicItem;
}

function buildHandoverManifest(report) {
  return {
    generatedAt: new Date().toISOString(),
    kind: "lingbase-private-deployment-handover",
    source: report.source,
    readiness: report.result,
    summary: report.summary,
    required: report.required.map(publicCheckItem),
    recommended: report.recommended.map(publicCheckItem),
    approvalGates: report.approvals,
    secretBoundary: [
      "This manifest records configuration names and statuses only.",
      "Raw secrets, API keys, provider credentials, customer data, and private keys must stay outside project docs.",
      "Use the customer-approved secret manager or deployment system for final values."
    ],
    nextActions:
      report.result === "blocked"
        ? [
            "Fill missing or invalid required configuration through the customer secret process.",
            "Run npm run check:deployment again before starting the private stack."
          ]
        : [
            "Start the private stack.",
            "Run npm run test:smoke against the target API.",
            "Record verification results in docs/operations/verification-log.md."
          ]
  };
}

async function writeHandoverManifest(path, report) {
  if (!path) {
    throw new Error("--write-handover-manifest requires a target path.");
  }

  const manifest = buildHandoverManifest(report);
  const { writeFile } = await import("node:fs/promises");
  await writeFile(path, `${JSON.stringify(manifest, null, 2)}\n`, "utf8");
  return {
    ok: true,
    result: "manifest-written",
    path,
    readiness: report.result,
    summary: report.summary
  };
}

function renderMarkdownTable(items) {
  const lines = ["| Name | Status | Detail |", "| --- | --- | --- |"];
  for (const item of items) {
    const expected = item.expected ? ` Expected: ${item.expected}.` : "";
    lines.push(`| ${item.name} | ${item.status} | ${item.detail}${expected} |`);
  }
  return lines.join("\n");
}

function buildHandoverReport(report) {
  const manifest = buildHandoverManifest(report);
  const lines = [
    "# LingBase Private Deployment Handover",
    "",
    `Generated at: ${manifest.generatedAt}`,
    `Source: ${manifest.source}`,
    `Readiness: ${manifest.readiness}`,
    "",
    "## Summary",
    "",
    `- Missing or invalid required configuration: ${manifest.summary.missingOrInvalidRequired}`,
    `- Missing recommended configuration: ${manifest.summary.missingRecommended}`,
    "",
    "## Required Configuration",
    "",
    renderMarkdownTable(manifest.required),
    "",
    "## Recommended Configuration",
    "",
    renderMarkdownTable(manifest.recommended),
    "",
    "## Approval Gates",
    "",
    ...manifest.approvalGates.map((item) => `- ${item}`),
    "",
    "## Secret Boundary",
    "",
    ...manifest.secretBoundary.map((item) => `- ${item}`),
    "",
    "## Next Actions",
    "",
    ...manifest.nextActions.map((item) => `- ${item}`),
    ""
  ];

  return lines.join("\n");
}

async function writeHandoverReport(path, report) {
  if (!path) {
    throw new Error("--write-handover-report requires a target path.");
  }

  const { writeFile } = await import("node:fs/promises");
  await writeFile(path, buildHandoverReport(report), "utf8");
  return {
    ok: true,
    result: "report-written",
    path,
    readiness: report.result,
    summary: report.summary
  };
}

function buildAcceptanceChecklist(report) {
  const lines = [
    "# LingBase Private Deployment Acceptance Checklist",
    "",
    `Generated at: ${new Date().toISOString()}`,
    `Source: ${report.source}`,
    `Deployment readiness: ${report.result}`,
    "",
    "## Preflight",
    "",
    `- Required configuration missing or invalid: ${report.summary.missingOrInvalidRequired}`,
    `- Recommended configuration missing: ${report.summary.missingRecommended}`,
    "- Confirm this checklist is completed without writing raw secrets into docs.",
    ""
  ];

  for (const group of acceptanceChecks) {
    lines.push(`## ${group.area}`, "");
    for (const check of group.checks) {
      lines.push(`- [ ] ${check}`);
    }
    lines.push("");
  }

  lines.push(
    "## Approval Gates",
    "",
    ...report.approvals.map((item) => `- [ ] ${item}`),
    "",
    "## Sign-off",
    "",
    "- [ ] Customer technical owner accepts the pilot environment.",
    "- [ ] LingBase implementation owner records verification results in docs/operations/verification-log.md.",
    "- [ ] Founder-approved commercial, SLA, and support boundaries are recorded separately.",
    ""
  );

  return lines.join("\n");
}

async function writeAcceptanceChecklist(path, report) {
  if (!path) {
    throw new Error("--write-acceptance-checklist requires a target path.");
  }

  const { writeFile } = await import("node:fs/promises");
  await writeFile(path, buildAcceptanceChecklist(report), "utf8");
  return {
    ok: true,
    result: "acceptance-checklist-written",
    path,
    readiness: report.result,
    summary: report.summary
  };
}

function buildPackageManifest(report) {
  return {
    generatedAt: new Date().toISOString(),
    kind: "lingbase-private-deployment-package",
    source: report.source,
    readiness: report.result,
    summary: report.summary,
    artifacts: deliveryArtifacts,
    approvalGates: report.approvals,
    packageRules: [
      "Do not include raw API keys, provider credentials, customer data, private keys, or production secrets.",
      "Generate customer-specific files from the target deployment environment or customer-approved env file.",
      "Keep generated package outputs outside git unless the file is a non-secret template or sample.",
      "Record verification outcomes in docs/operations/verification-log.md."
    ],
    nextActions:
      report.result === "blocked"
        ? [
            "Resolve missing or invalid required configuration before building a customer package.",
            "Regenerate package artifacts after the environment check passes."
          ]
        : [
            "Generate all listed artifacts.",
            "Run npm run test:smoke against the target API.",
            "Review acceptance checklist with the customer technical owner."
          ]
  };
}

async function writePackageManifest(path, report) {
  if (!path) {
    throw new Error("--write-package-manifest requires a target path.");
  }

  const manifest = buildPackageManifest(report);
  const { writeFile } = await import("node:fs/promises");
  await writeFile(path, `${JSON.stringify(manifest, null, 2)}\n`, "utf8");
  return {
    ok: true,
    result: "package-manifest-written",
    path,
    readiness: report.result,
    summary: report.summary,
    artifacts: manifest.artifacts.length
  };
}

function buildBackupManifest(report) {
  return {
    generatedAt: new Date().toISOString(),
    kind: "lingbase-private-deployment-backup-manifest",
    source: report.source,
    readiness: report.result,
    summary: report.summary,
    targets: backupTargets,
    acceptanceCriteria: [
      "Backup owner is named.",
      "Backup location is customer-controlled.",
      "Secret handling boundary is documented.",
      "Postgres backup and restore status is recorded.",
      "Object storage backup and restore status is recorded.",
      "Verification result is recorded in docs/operations/verification-log.md."
    ],
    openGaps: [
      "Automated pg_dump execution is environment-specific and not run by this local manifest.",
      "Object storage export depends on the customer provider and credentials.",
      "RPO, RTO, SLA, and retention policy require founder and customer approval."
    ],
    secretBoundary: [
      "Do not store raw API keys, provider credentials, customer data, private keys, webhook secrets, or DATABASE_URL in this manifest.",
      "Use customer-approved backup storage and secret management for final backup jobs."
    ]
  };
}

async function writeBackupManifest(path, report) {
  if (!path) {
    throw new Error("--write-backup-manifest requires a target path.");
  }

  const manifest = buildBackupManifest(report);
  const { writeFile } = await import("node:fs/promises");
  await writeFile(path, `${JSON.stringify(manifest, null, 2)}\n`, "utf8");
  return {
    ok: true,
    result: "backup-manifest-written",
    path,
    readiness: report.result,
    summary: report.summary,
    targets: manifest.targets.length
  };
}

async function writePackageChecksumManifest(path, report, artifactFiles) {
  if (!path) {
    throw new Error("Package checksum manifest requires a target path.");
  }

  const { createHash } = await import("node:crypto");
  const { readFile, writeFile } = await import("node:fs/promises");
  const { basename } = await import("node:path");
  const artifacts = [];

  for (const filePath of artifactFiles) {
    const content = await readFile(filePath);
    artifacts.push({
      name: basename(filePath),
      bytes: content.length,
      sha256: createHash("sha256").update(content).digest("hex")
    });
  }

  const manifest = {
    generatedAt: new Date().toISOString(),
    kind: "lingbase-private-deployment-package-checksums",
    source: report.source,
    readiness: report.result,
    artifacts,
    verification: [
      "Compare file byte size and sha256 before customer handover.",
      "Regenerate the package after any deployment configuration change.",
      "Do not add customer secrets or raw data to the generated package directory."
    ],
    secretBoundary: [
      "Checksums prove file integrity but do not make secret files safe.",
      "Only hash the non-secret package artifacts generated by this tool."
    ]
  };

  await writeFile(path, `${JSON.stringify(manifest, null, 2)}\n`, "utf8");
}

async function writeDeploymentPackage(path, report) {
  if (!path) {
    throw new Error("--write-package-dir requires a target directory.");
  }

  const { mkdir } = await import("node:fs/promises");
  const { join } = await import("node:path");
  await mkdir(path, { recursive: true });

  const files = {
    envExample: join(path, "deployment.env.example"),
    handoverManifest: join(path, "deployment-handover.json"),
    handoverReport: join(path, "deployment-handover.md"),
    acceptanceChecklist: join(path, "deployment-acceptance.md"),
    backupManifest: join(path, "backup-manifest.json"),
    packageManifest: join(path, "deployment-package.json"),
    checksumManifest: join(path, "deployment-package-checksums.json")
  };

  await writeEnvExample(files.envExample);
  await writeHandoverManifest(files.handoverManifest, report);
  await writeHandoverReport(files.handoverReport, report);
  await writeAcceptanceChecklist(files.acceptanceChecklist, report);
  await writeBackupManifest(files.backupManifest, report);
  await writePackageManifest(files.packageManifest, report);
  await writePackageChecksumManifest(files.checksumManifest, report, [
    files.envExample,
    files.handoverManifest,
    files.handoverReport,
    files.acceptanceChecklist,
    files.backupManifest,
    files.packageManifest
  ]);

  return {
    ok: true,
    result: "package-written",
    path,
    readiness: report.result,
    summary: report.summary,
    files: Object.values(files)
  };
}

function readVar(source, item) {
  const keys = [item.name, ...(item.aliases ?? [])];
  const found = keys.find((key) => source[key] && source[key]?.trim() !== "");
  return found
    ? { ok: true, key: found, value: source[found] }
    : { ok: false, key: item.name, value: undefined };
}

function statusLine(status, name, detail) {
  return `${status} ${name} - ${detail}`;
}

function buildReport(source) {
  const errors = [];
  const warnings = [];
  const requiredResults = [];
  const recommendedResults = [];

  for (const item of required) {
    const result = readVar(source, item);
    if (!result.ok) {
      errors.push(item.name);
      requiredResults.push({
        status: "missing",
        name: item.name,
        detail: item.detail
      });
      continue;
    }

    if (item.expected && result.value !== item.expected) {
      errors.push(item.name);
      requiredResults.push({
        status: "invalid",
        name: item.name,
        expected: item.expected,
        detail: item.detail
      });
      continue;
    }

    requiredResults.push({
      status: "ok",
      name: result.key,
      detail: item.detail
    });
  }

  for (const item of recommended) {
    const result = readVar(source, item);
    if (!result.ok) {
      warnings.push(item.name);
      recommendedResults.push({
        status: "warning",
        name: item.name,
        detail: item.detail
      });
      continue;
    }

    recommendedResults.push({
      status: "ok",
      name: result.key,
      detail: item.detail
    });
  }

  return {
    ok: errors.length === 0,
    result: errors.length > 0 ? "blocked" : warnings.length > 0 ? "pass-with-warnings" : "pass",
    required: requiredResults,
    recommended: recommendedResults,
    approvals,
    source: envFilePath ? "env-file" : "environment",
    summary: {
      missingOrInvalidRequired: errors.length,
      missingRecommended: warnings.length
    }
  };
}

function renderText(report) {
  const lines = ["LingBase private deployment check", ""];

  lines.push("Required environment:");
  for (const item of report.required) {
    if (item.status === "missing") {
      lines.push(statusLine("MISSING", item.name, item.detail));
      continue;
    }

    if (item.status === "invalid") {
      lines.push(statusLine("INVALID", item.name, `expected ${item.expected}; ${item.detail}`));
      continue;
    }

    lines.push(statusLine("OK", item.name, item.detail));
  }

  lines.push("", "Recommended environment:");
  for (const item of report.recommended) {
    if (item.status === "warning") {
      lines.push(statusLine("WARN", item.name, item.detail));
      continue;
    }

    lines.push(statusLine("OK", item.name, item.detail));
  }

  lines.push("", "Approval-gated items:");
  for (const item of report.approvals) {
    lines.push(`APPROVAL ${item}`);
  }

  lines.push("");
  if (report.result === "blocked") {
    lines.push(`Result: blocked (${report.summary.missingOrInvalidRequired} required item(s) missing or invalid).`);
    return lines.join("\n");
  }

  if (report.result === "pass-with-warnings") {
    lines.push(`Result: pass with warnings (${report.summary.missingRecommended} recommended item(s) missing).`);
    return lines.join("\n");
  }

  lines.push("Result: pass.");
  return lines.join("\n");
}

async function main() {
  if (writeEnvExamplePath !== undefined) {
    const report = await writeEnvExample(writeEnvExamplePath);
    if (jsonOutput) {
      console.log(JSON.stringify(report, null, 2));
    } else {
      console.log(`Wrote LingBase deployment environment template to ${writeEnvExamplePath}`);
    }
    return;
  }

  const envFileValues = await loadEnvFile(envFilePath);
  const report = buildReport({ ...env, ...envFileValues });

  if (writeHandoverManifestPath !== undefined) {
    const manifestReport = await writeHandoverManifest(writeHandoverManifestPath, report);
    if (jsonOutput) {
      console.log(JSON.stringify(manifestReport, null, 2));
    } else {
      console.log(`Wrote LingBase deployment handover manifest to ${writeHandoverManifestPath}`);
    }
    if (!report.ok) {
      process.exitCode = 1;
    }
    return;
  }

  if (writeHandoverReportPath !== undefined) {
    const handoverReport = await writeHandoverReport(writeHandoverReportPath, report);
    if (jsonOutput) {
      console.log(JSON.stringify(handoverReport, null, 2));
    } else {
      console.log(`Wrote LingBase deployment handover report to ${writeHandoverReportPath}`);
    }
    if (!report.ok) {
      process.exitCode = 1;
    }
    return;
  }

  if (writeAcceptanceChecklistPath !== undefined) {
    const acceptanceChecklist = await writeAcceptanceChecklist(writeAcceptanceChecklistPath, report);
    if (jsonOutput) {
      console.log(JSON.stringify(acceptanceChecklist, null, 2));
    } else {
      console.log(`Wrote LingBase deployment acceptance checklist to ${writeAcceptanceChecklistPath}`);
    }
    if (!report.ok) {
      process.exitCode = 1;
    }
    return;
  }

  if (writePackageManifestPath !== undefined) {
    const packageManifest = await writePackageManifest(writePackageManifestPath, report);
    if (jsonOutput) {
      console.log(JSON.stringify(packageManifest, null, 2));
    } else {
      console.log(`Wrote LingBase deployment package manifest to ${writePackageManifestPath}`);
    }
    if (!report.ok) {
      process.exitCode = 1;
    }
    return;
  }

  if (writeBackupManifestPath !== undefined) {
    const backupManifest = await writeBackupManifest(writeBackupManifestPath, report);
    if (jsonOutput) {
      console.log(JSON.stringify(backupManifest, null, 2));
    } else {
      console.log(`Wrote LingBase backup manifest to ${writeBackupManifestPath}`);
    }
    if (!report.ok) {
      process.exitCode = 1;
    }
    return;
  }

  if (writePackageDirPath !== undefined) {
    const deploymentPackage = await writeDeploymentPackage(writePackageDirPath, report);
    if (jsonOutput) {
      console.log(JSON.stringify(deploymentPackage, null, 2));
    } else {
      console.log(`Wrote LingBase deployment package to ${writePackageDirPath}`);
    }
    if (!report.ok) {
      process.exitCode = 1;
    }
    return;
  }

  if (jsonOutput) {
    console.log(JSON.stringify(report, null, 2));
  } else {
    console.log(renderText(report));
  }

  if (!report.ok) {
    process.exitCode = 1;
  }
}

main().catch((error) => {
  const message = error instanceof Error ? error.message : String(error);
  if (jsonOutput) {
    console.log(JSON.stringify({ ok: false, result: "error", error: message }, null, 2));
  } else {
    console.error(`Deployment check failed: ${message}`);
  }
  process.exitCode = 1;
});
