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
    name: "SESSION_TTL_SECONDS",
    detail: "Auth session TTL matched to customer policy."
  }
];

const approvals = [
  "Docker-capable host or verified runtime environment",
  "Backup location, retention policy, and restore owner",
  "Notification provider ownership and SMS/email sender approval",
  "Production secrets storage location",
  "Pilot pricing, SLA, and support commitments"
];

const exampleValues = new Map([
  ["DATABASE_URL", "postgres://lingbase:REPLACE_ME@postgres:5432/lingbase"],
  ["API_KEY_PEPPER", "REPLACE_WITH_RANDOM_32_BYTES"],
  ["JWT_SECRET", "REPLACE_WITH_RANDOM_32_BYTES"],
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
  ["SESSION_TTL_SECONDS", "604800"]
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
