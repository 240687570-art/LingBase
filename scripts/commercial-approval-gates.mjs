import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const DEFAULT_ENV_EXAMPLE = "outputs/commercial-approval.env.example";
const DEFAULT_CHECKLIST = "outputs/commercial-approval-checklist.md";
const DEFAULT_INTAKE = "outputs/commercial-approval-intake.md";
const DEFAULT_ENV_FROM_INTAKE = "outputs/commercial-approval.from-intake.env";

const expectedTrue = "true";
const expectedIssued = "issued";
const expectedPassed = "passed";

const exampleValues = new Map([
  ["PRODUCTION_DOMAIN", "app.basevora.example.com"],
  ["LINGBASE_PUBLIC_API_URL", "https://api.basevora.example.com"],
  ["LINGBASE_PUBLIC_SITE_URL", "https://app.basevora.example.com"],
  ["TLS_CERTIFICATE_STATUS", "issued"],
  ["PRODUCTION_SECRET_MANAGER", "REPLACE_WITH_APPROVED_SECRET_MANAGER_NAME"],
  ["PRODUCTION_SECRETS_OWNER", "REPLACE_WITH_OWNER"],
  ["PROVIDER_CREDENTIALS_OWNER", "REPLACE_WITH_OWNER"],
  ["PROVIDER_CREDENTIALS_APPROVED", "false"],
  ["MONITORING_OWNER", "REPLACE_WITH_OWNER"],
  ["ALERT_CHANNEL", "REPLACE_WITH_ALERT_CHANNEL"],
  ["API_MONITORING_URL", "https://monitoring.example.com/basevora/api"],
  ["PAYMENT_ALERT_OWNER", "REPLACE_WITH_OWNER"],
  ["SMS_ALERT_OWNER", "REPLACE_WITH_OWNER"],
  ["AI_RELAY_ALERT_OWNER", "REPLACE_WITH_OWNER"],
  ["BACKUP_OWNER", "REPLACE_WITH_OWNER"],
  ["BACKUP_RETENTION_DAYS", "30"],
  ["BACKUP_RESTORE_DRILL_STATUS", "pending"],
  ["RPO_MINUTES", "15"],
  ["RTO_MINUTES", "60"],
  ["COMMERCIAL_APPROVAL_OWNER", "REPLACE_WITH_OWNER"],
  ["SUPPORT_OWNER", "REPLACE_WITH_OWNER"],
  ["PRICING_APPROVED", "false"],
  ["SLA_APPROVED", "false"],
  ["LEGAL_COPY_APPROVED", "false"],
  ["REFUND_POLICY_APPROVED", "false"]
]);

const gateDefinitions = [
  {
    id: "production_routing",
    title: "Production Domain, TLS, And Public Routing",
    checks: [
      {
        name: "PRODUCTION_DOMAIN",
        detail: "Production customer-facing domain is named and is not localhost.",
        validate: (source) => present(source, ["PRODUCTION_DOMAIN"], { rejectLocalhost: true })
      },
      {
        name: "LINGBASE_PUBLIC_API_URL",
        detail: "Public API URL uses HTTPS and does not point to localhost.",
        expected: "https public URL",
        validate: (source) => httpsPublicUrl(source, ["LINGBASE_PUBLIC_API_URL"])
      },
      {
        name: "BASEVORA_PUBLIC_SITE_URL or LINGBASE_PUBLIC_SITE_URL",
        detail: "Public dashboard/site URL uses HTTPS and does not point to localhost.",
        expected: "https public URL",
        validate: (source) =>
          httpsPublicUrl(source, ["BASEVORA_PUBLIC_SITE_URL", "LINGBASE_PUBLIC_SITE_URL"])
      },
      {
        name: "TLS_CERTIFICATE_STATUS",
        detail: "TLS certificate status has been confirmed for the production route.",
        expected: expectedIssued,
        validate: (source) => equals(source, ["TLS_CERTIFICATE_STATUS"], expectedIssued)
      }
    ]
  },
  {
    id: "provider_credentials",
    title: "Provider Credentials And Secret Ownership",
    checks: [
      {
        name: "PRODUCTION_SECRET_MANAGER",
        detail: "Approved production secret manager or deployment secret store is named.",
        validate: (source) => present(source, ["PRODUCTION_SECRET_MANAGER"])
      },
      {
        name: "PRODUCTION_SECRETS_OWNER",
        detail: "Owner accountable for production secret rotation and access is named.",
        validate: (source) => present(source, ["PRODUCTION_SECRETS_OWNER"])
      },
      {
        name: "PROVIDER_CREDENTIALS_OWNER",
        detail: "Provider credential owner for payment, SMS, Auth delivery, AI relay, and storage is named.",
        validate: (source) => present(source, ["PROVIDER_CREDENTIALS_OWNER"])
      },
      {
        name: "PROVIDER_CREDENTIALS_APPROVED",
        detail: "Provider credentials have been approved and stored outside repository docs.",
        expected: expectedTrue,
        validate: (source) => equals(source, ["PROVIDER_CREDENTIALS_APPROVED"], expectedTrue)
      }
    ]
  },
  {
    id: "monitoring_alerts",
    title: "Monitoring And Alert Ownership",
    checks: [
      {
        name: "MONITORING_OWNER",
        detail: "Primary monitoring owner is named.",
        validate: (source) => present(source, ["MONITORING_OWNER"])
      },
      {
        name: "ALERT_CHANNEL",
        detail: "Production alert channel is named.",
        validate: (source) => present(source, ["ALERT_CHANNEL"])
      },
      {
        name: "API_MONITORING_URL",
        detail: "API monitoring dashboard or check URL is registered.",
        validate: (source) => present(source, ["API_MONITORING_URL"])
      },
      {
        name: "PAYMENT_ALERT_OWNER",
        detail: "Payment callback and reconciliation alert owner is named.",
        validate: (source) => present(source, ["PAYMENT_ALERT_OWNER"])
      },
      {
        name: "SMS_ALERT_OWNER",
        detail: "SMS provider delivery alert owner is named.",
        validate: (source) => present(source, ["SMS_ALERT_OWNER"])
      },
      {
        name: "AI_RELAY_ALERT_OWNER",
        detail: "AI relay usage, error, and budget alert owner is named.",
        validate: (source) => present(source, ["AI_RELAY_ALERT_OWNER"])
      }
    ]
  },
  {
    id: "backup_restore",
    title: "Backup, Restore, Retention, RPO, And RTO",
    checks: [
      {
        name: "BACKUP_OWNER",
        detail: "Owner accountable for backup execution and restore drills is named.",
        validate: (source) => present(source, ["BACKUP_OWNER"])
      },
      {
        name: "BACKUP_RETENTION_DAYS",
        detail: "Backup retention period is configured as a positive number of days.",
        expected: "positive number",
        validate: (source) => positiveNumber(source, ["BACKUP_RETENTION_DAYS"])
      },
      {
        name: "BACKUP_RESTORE_DRILL_STATUS",
        detail: "Latest restore drill is recorded as passed.",
        expected: expectedPassed,
        validate: (source) => equals(source, ["BACKUP_RESTORE_DRILL_STATUS"], expectedPassed)
      },
      {
        name: "RPO_MINUTES",
        detail: "Recovery point objective is configured as a positive number of minutes.",
        expected: "positive number",
        validate: (source) => positiveNumber(source, ["RPO_MINUTES"])
      },
      {
        name: "RTO_MINUTES",
        detail: "Recovery time objective is configured as a positive number of minutes.",
        expected: "positive number",
        validate: (source) => positiveNumber(source, ["RTO_MINUTES"])
      }
    ]
  },
  {
    id: "business_legal_support",
    title: "Payment, Pricing, Support, SLA, And Legal Approval",
    checks: [
      {
        name: "COMMERCIAL_APPROVAL_OWNER",
        detail: "Founder or business owner responsible for final go-live approval is named.",
        validate: (source) => present(source, ["COMMERCIAL_APPROVAL_OWNER"])
      },
      {
        name: "SUPPORT_OWNER",
        detail: "Production support owner for customer escalation is named.",
        validate: (source) => present(source, ["SUPPORT_OWNER"])
      },
      {
        name: "PRICING_APPROVED",
        detail: "Pricing and package boundaries have business-owner approval.",
        expected: expectedTrue,
        validate: (source) => equals(source, ["PRICING_APPROVED"], expectedTrue)
      },
      {
        name: "SLA_APPROVED",
        detail: "SLA and support commitments have business-owner approval.",
        expected: expectedTrue,
        validate: (source) => equals(source, ["SLA_APPROVED"], expectedTrue)
      },
      {
        name: "LEGAL_COPY_APPROVED",
        detail: "Public claims, legal wording, and compliance copy have approval.",
        expected: expectedTrue,
        validate: (source) => equals(source, ["LEGAL_COPY_APPROVED"], expectedTrue)
      },
      {
        name: "REFUND_POLICY_APPROVED",
        detail: "Refund, cancellation, and dispute policy has approval.",
        expected: expectedTrue,
        validate: (source) => equals(source, ["REFUND_POLICY_APPROVED"], expectedTrue)
      }
    ]
  }
];

const gateIntakeDetails = new Map([
  [
    "production_routing",
    {
      ownerRole: "DevOps",
      evidence: "DNS/ingress reference, HTTPS URL, and TLS certificate status."
    }
  ],
  [
    "provider_credentials",
    {
      ownerRole: "Security/Ops",
      evidence: "Secret manager item names or deployment secret references, not raw values."
    }
  ],
  [
    "monitoring_alerts",
    {
      ownerRole: "Ops/SRE",
      evidence: "Monitoring dashboard link, alert channel, and escalation owner records."
    }
  ],
  [
    "backup_restore",
    {
      ownerRole: "Ops/Data",
      evidence: "Backup policy, restore drill result, retention, RPO, and RTO approval."
    }
  ],
  [
    "business_legal_support",
    {
      ownerRole: "Founder/Business",
      evidence: "Commercial, legal, support, SLA, pricing, and refund approval note."
    }
  ]
]);

const unsafeApprovalValuePatterns = [
  { label: "OpenAI-style project key", pattern: /sk-proj-[A-Za-z0-9_-]{16,}/ },
  { label: "OpenAI-style secret key", pattern: /sk-[A-Za-z0-9_-]{24,}/ },
  { label: "private key block", pattern: /-----BEGIN [A-Z ]*PRIVATE KEY-----/ },
  { label: "AWS access key", pattern: /AKIA[0-9A-Z]{16}/ },
  { label: "LingBase raw API key", pattern: /lb_secret_[A-Za-z0-9_-]+/ }
];

function parseArgs(argv = process.argv.slice(2)) {
  const options = {
    envFilePath: undefined,
    json: false,
    writeEnvExamplePath: undefined,
    writeChecklistPath: undefined,
    writeIntakePath: undefined,
    writeEnvFromIntakePath: undefined,
    intakePath: DEFAULT_INTAKE
  };

  for (const arg of argv) {
    if (arg === "--json") {
      options.json = true;
      continue;
    }

    if (arg.startsWith("--env-file=")) {
      options.envFilePath = arg.slice("--env-file=".length);
      continue;
    }

    if (arg.startsWith("--intake-file=")) {
      options.intakePath = arg.slice("--intake-file=".length);
      continue;
    }

    if (arg.startsWith("--write-env-example=")) {
      options.writeEnvExamplePath = arg.slice("--write-env-example=".length);
      continue;
    }

    if (arg === "--write-env-example") {
      options.writeEnvExamplePath = DEFAULT_ENV_EXAMPLE;
      continue;
    }

    if (arg.startsWith("--write-checklist=")) {
      options.writeChecklistPath = arg.slice("--write-checklist=".length);
      continue;
    }

    if (arg === "--write-checklist") {
      options.writeChecklistPath = DEFAULT_CHECKLIST;
      continue;
    }

    if (arg.startsWith("--write-intake=")) {
      options.writeIntakePath = arg.slice("--write-intake=".length);
      continue;
    }

    if (arg === "--write-intake") {
      options.writeIntakePath = DEFAULT_INTAKE;
      continue;
    }

    if (arg.startsWith("--write-env-from-intake=")) {
      options.writeEnvFromIntakePath = arg.slice("--write-env-from-intake=".length);
      continue;
    }

    if (arg === "--write-env-from-intake") {
      options.writeEnvFromIntakePath = DEFAULT_ENV_FROM_INTAKE;
    }
  }

  return options;
}

async function loadEnvFile(path) {
  if (!path) {
    return {};
  }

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

function firstValue(source, names) {
  for (const name of names) {
    const value = source[name];
    if (typeof value === "string" && value.trim() !== "") {
      return value.trim();
    }
  }
  return undefined;
}

function hasLocalhost(value) {
  const normalized = value.toLowerCase();
  return (
    normalized.includes("localhost") ||
    normalized.includes("127.0.0.1") ||
    normalized.includes("::1") ||
    normalized.includes("0.0.0.0")
  );
}

function present(source, names, options = {}) {
  const value = firstValue(source, names);
  if (!value) {
    return false;
  }

  if (options.rejectLocalhost && hasLocalhost(value)) {
    return false;
  }

  return true;
}

function equals(source, names, expected) {
  const value = firstValue(source, names);
  return value?.toLowerCase() === expected.toLowerCase();
}

function positiveNumber(source, names) {
  const value = firstValue(source, names);
  if (!value) {
    return false;
  }

  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed > 0;
}

function httpsPublicUrl(source, names) {
  const value = firstValue(source, names);
  if (!value) {
    return false;
  }

  try {
    const url = new URL(value);
    return url.protocol === "https:" && !hasLocalhost(url.hostname);
  } catch {
    return false;
  }
}

function checkStatus(check, source) {
  const passed = check.validate(source);
  return {
    name: check.name,
    status: passed ? "passed" : "blocked",
    detail: check.detail,
    ...(check.expected ? { expected: check.expected } : {})
  };
}

export function buildCommercialApprovalReport(source, options = {}) {
  const gates = gateDefinitions.map((gate) => {
    const checks = gate.checks.map((check) => checkStatus(check, source));
    return {
      id: gate.id,
      title: gate.title,
      status: checks.every((check) => check.status === "passed") ? "passed" : "blocked",
      checks
    };
  });

  const allChecks = gates.flatMap((gate) => gate.checks);
  const blocked = allChecks.filter((check) => check.status === "blocked").length;
  const passed = allChecks.length - blocked;
  const gatesBlocked = gates.filter((gate) => gate.status === "blocked").length;
  const result = blocked > 0 ? "blocked" : "pass";

  return {
    ok: result === "pass",
    result,
    generatedAt: new Date().toISOString(),
    source: options.source ?? "environment",
    summary: {
      passed,
      blocked,
      total: allChecks.length,
      gatesPassed: gates.length - gatesBlocked,
      gatesBlocked,
      gatesTotal: gates.length
    },
    gates,
    secretBoundary: [
      "This report records approval variable names, statuses, and expected conditions only.",
      "Do not paste raw provider credentials, API keys, private keys, payment secrets, or customer data into env examples, reports, docs, screenshots, or chat.",
      "Final production values must stay in the approved secret manager or deployment platform."
    ]
  };
}

function uniqueEnvNames() {
  const names = [];
  for (const gate of gateDefinitions) {
    for (const check of gate.checks) {
      if (check.name.includes(" or ")) {
        names.push(check.name.split(" or ").at(-1));
      } else {
        names.push(check.name);
      }
    }
  }
  return names;
}

function envNameFromCheck(check) {
  return check.name.includes(" or ") ? check.name.split(" or ").at(-1) : check.name;
}

function approvalCheckMap() {
  const checks = new Map();
  for (const gate of gateDefinitions) {
    for (const check of gate.checks) {
      checks.set(check.name, {
        gateId: gate.id,
        gateTitle: gate.title,
        envName: envNameFromCheck(check),
        expected: check.expected ?? "configured",
        detail: check.detail
      });
    }
  }
  return checks;
}

export function buildCommercialApprovalEnvExample() {
  const lines = [
    "# Basevora commercial approval gates template",
    "# Placeholder and approval-status values only. Do not write real secrets in this file.",
    "# Store final production secrets in the approved secret manager or deployment platform.",
    ""
  ];

  for (const gate of gateDefinitions) {
    lines.push(`# ${gate.title}`);
    for (const check of gate.checks) {
      const envName = envNameFromCheck(check);
      lines.push(`# ${check.detail}`);
      if (check.expected) {
        lines.push(`# Expected: ${check.expected}`);
      }
      lines.push(`${envName}=${exampleValues.get(envName) ?? "REPLACE_ME"}`, "");
    }
  }

  return lines.join("\n");
}

async function writeTextFile(path, content) {
  const resolvedPath = resolve(path);
  await mkdir(dirname(resolvedPath), { recursive: true });
  await writeFile(resolvedPath, content, "utf8");
  return resolvedPath;
}

export async function writeCommercialApprovalEnvExample(path = DEFAULT_ENV_EXAMPLE) {
  const outputPath = await writeTextFile(path, buildCommercialApprovalEnvExample());
  return {
    ok: true,
    result: "template-written",
    path: outputPath,
    summary: {
      variables: uniqueEnvNames().length,
      gates: gateDefinitions.length
    }
  };
}

function buildIntakeTable(gate) {
  const lines = [
    "| Variable | Expected | Approval Value | Evidence Or Reference |",
    "| --- | --- | --- | --- |"
  ];

  for (const check of gate.checks) {
    lines.push(`| ${check.name} | ${check.expected ?? "configured"} |  |  |`);
  }

  return lines.join("\n");
}

export function buildCommercialApprovalIntakeForm() {
  const lines = [
    "# Basevora Commercial Approval Intake",
    "",
    `Generated at: ${new Date().toISOString()}`,
    "",
    "## Purpose",
    "",
    "Collect the real production approval values needed to move the final go-live check from NO-GO to GO without writing raw secrets or customer data into repository files.",
    "",
    "## Instructions",
    "",
    "- Fill values in a local approval env file or a customer-approved deployment system, not in this Markdown file.",
    "- Use this form to collect owner names, public URLs, approval status, and non-secret evidence references.",
    "- Do not paste raw provider credentials, API keys, private keys, payment secrets, customer data, or real connection strings.",
    "- After collecting values, create a local `commercial-approval.env` from `outputs/commercial-approval.env.example` and rerun `node scripts/commercial-go-live-check.mjs --env-file=commercial-approval.env`.",
    ""
  ];

  for (const gate of gateDefinitions) {
    const details = gateIntakeDetails.get(gate.id) ?? {
      ownerRole: "Launch owner",
      evidence: "Non-secret approval evidence."
    };

    lines.push(
      `## ${gate.title}`,
      "",
      `Owner role: ${details.ownerRole}`,
      "",
      `Evidence expected: ${details.evidence}`,
      "",
      buildIntakeTable(gate),
      ""
    );
  }

  lines.push(
    "## Final Review",
    "",
    "- [ ] Values were moved into the approved local env file or deployment secret system.",
    "- [ ] No raw secrets were written into this intake form.",
    "- [ ] `npm run check:commercial-go-live` or `node scripts/commercial-go-live-check.mjs --env-file=...` was rerun.",
    "- [ ] Updated reports and launch package were regenerated.",
    ""
  );

  return lines.join("\n");
}

export async function writeCommercialApprovalIntakeForm(path = DEFAULT_INTAKE) {
  const outputPath = await writeTextFile(path, buildCommercialApprovalIntakeForm());
  return {
    ok: true,
    result: "intake-written",
    path: outputPath,
    summary: {
      variables: uniqueEnvNames().length,
      gates: gateDefinitions.length
    }
  };
}

function parseMarkdownTableRow(line) {
  const trimmed = line.trim();
  if (!trimmed.startsWith("|") || !trimmed.endsWith("|")) {
    return undefined;
  }

  const cells = trimmed
    .slice(1, -1)
    .split("|")
    .map((cell) => cell.trim());

  if (cells.length < 4 || cells[0] === "Variable" || /^-+$/.test(cells[0])) {
    return undefined;
  }

  return cells;
}

function assertSafeApprovalValue(name, value) {
  for (const unsafe of unsafeApprovalValuePatterns) {
    if (unsafe.pattern.test(value)) {
      throw new Error(`Refusing to write ${name}: matched ${unsafe.label}.`);
    }
  }
}

export function parseCommercialApprovalIntake(text) {
  const checks = approvalCheckMap();
  const values = {};
  const rows = [];
  const missing = [];
  const unknown = [];

  for (const line of text.split(/\r?\n/)) {
    const cells = parseMarkdownTableRow(line);
    if (!cells) {
      continue;
    }

    const [variableName, expected, approvalValue, evidence] = cells;
    const check = checks.get(variableName);
    if (!check) {
      unknown.push(variableName);
      continue;
    }

    rows.push({
      variableName,
      envName: check.envName,
      expected: expected || check.expected,
      approvalValue,
      evidence,
      gateId: check.gateId,
      gateTitle: check.gateTitle
    });

    if (!approvalValue) {
      missing.push(check.envName);
      continue;
    }

    assertSafeApprovalValue(check.envName, approvalValue);
    values[check.envName] = approvalValue;
  }

  for (const check of checks.values()) {
    if (!Object.hasOwn(values, check.envName) && !missing.includes(check.envName)) {
      missing.push(check.envName);
    }
  }

  return {
    ok: missing.length === 0 && unknown.length === 0,
    result: missing.length === 0 && unknown.length === 0 ? "pass" : "blocked",
    values,
    rows,
    missing: [...new Set(missing)],
    unknown,
    summary: {
      parsed: rows.length,
      values: Object.keys(values).length,
      missing: new Set(missing).size,
      unknown: unknown.length,
      total: checks.size
    }
  };
}

function envLine(key, value) {
  return `${key}=${value.replace(/\r?\n/g, " ").trim()}`;
}

export function buildCommercialApprovalEnvFromIntake(parsed) {
  const lines = [
    "# Basevora commercial approval env generated from intake",
    "# Generated non-secret approval values only.",
    "# Review before use. Do not add raw provider credentials, API keys, private keys, payment secrets, customer data, or real connection strings.",
    ""
  ];

  for (const key of uniqueEnvNames()) {
    if (Object.hasOwn(parsed.values, key)) {
      lines.push(envLine(key, parsed.values[key]));
    }
  }

  if (parsed.missing.length > 0) {
    lines.push("", "# Missing approval values");
    for (const key of parsed.missing) {
      lines.push(`# ${key}=`);
    }
  }

  return `${lines.join("\n")}\n`;
}

export async function writeCommercialApprovalEnvFromIntake({
  intakePath = DEFAULT_INTAKE,
  outputPath = DEFAULT_ENV_FROM_INTAKE
} = {}) {
  const text = await readFile(intakePath, "utf8");
  const parsed = parseCommercialApprovalIntake(text);
  const resolvedPath = await writeTextFile(outputPath, buildCommercialApprovalEnvFromIntake(parsed));

  return {
    ok: parsed.ok,
    result: parsed.ok ? "env-from-intake-written" : "env-from-intake-blocked",
    path: resolvedPath,
    intakePath: resolve(intakePath),
    summary: parsed.summary,
    missing: parsed.missing,
    unknown: parsed.unknown
  };
}

function statusLabel(status) {
  return status === "passed" ? "PASS" : "BLOCKED";
}

function renderChecklistTable(checks) {
  const lines = ["| Check | Status | Expected | Detail |", "| --- | --- | --- | --- |"];
  for (const check of checks) {
    lines.push(
      `| ${check.name} | ${statusLabel(check.status)} | ${check.expected ?? "configured"} | ${check.detail} |`
    );
  }
  return lines.join("\n");
}

export function buildCommercialApprovalChecklist(report) {
  const lines = [
    "# Basevora Commercial Approval Gates",
    "",
    `Generated at: ${report.generatedAt}`,
    `Source: ${report.source}`,
    `Result: ${report.result === "pass" ? "PASS" : "BLOCKED"}`,
    "",
    "## Summary",
    "",
    `- Checks passed: ${report.summary.passed}/${report.summary.total}`,
    `- Gates passed: ${report.summary.gatesPassed}/${report.summary.gatesTotal}`,
    "",
    "## Secret Boundary",
    "",
    ...report.secretBoundary.map((item) => `- ${item}`),
    ""
  ];

  for (const gate of report.gates) {
    lines.push(`## ${gate.title}`, "", `Status: ${statusLabel(gate.status)}`, "", renderChecklistTable(gate.checks), "");
  }

  lines.push(
    "## Final Sign-off",
    "",
    "- [ ] Founder/business owner approves the commercial launch boundary.",
    "- [ ] Technical owner confirms the target environment passed `npm run test:commercial-readiness`.",
    "- [ ] Operations owner confirms this approval checklist is PASS for the target environment.",
    "- [ ] Support owner confirms production escalation coverage.",
    ""
  );

  return lines.join("\n");
}

export async function writeCommercialApprovalChecklist(path = DEFAULT_CHECKLIST, report) {
  const outputPath = await writeTextFile(path, buildCommercialApprovalChecklist(report));
  return {
    ok: true,
    result: "checklist-written",
    path: outputPath,
    readiness: report.result,
    summary: report.summary
  };
}

function renderText(report) {
  const lines = ["Basevora commercial approval gates", ""];
  for (const gate of report.gates) {
    lines.push(`${statusLabel(gate.status)} ${gate.title}`);
    for (const check of gate.checks) {
      lines.push(`  ${statusLabel(check.status)} ${check.name} - ${check.detail}`);
    }
    lines.push("");
  }

  if (report.result === "blocked") {
    lines.push(
      `Result: blocked (${report.summary.blocked} check(s) blocked across ${report.summary.gatesBlocked} gate(s)).`
    );
  } else {
    lines.push("Result: pass.");
  }

  return lines.join("\n");
}

export async function runCommercialApprovalGates(argv = process.argv.slice(2), env = process.env) {
  const options = parseArgs(argv);

  if (options.writeEnvExamplePath !== undefined) {
    const templateResult = await writeCommercialApprovalEnvExample(options.writeEnvExamplePath);
    return { options, output: templateResult, exitCode: 0 };
  }

  if (options.writeIntakePath !== undefined) {
    const intakeResult = await writeCommercialApprovalIntakeForm(options.writeIntakePath);
    return { options, output: intakeResult, exitCode: 0 };
  }

  if (options.writeEnvFromIntakePath !== undefined) {
    const envFromIntakeResult = await writeCommercialApprovalEnvFromIntake({
      intakePath: options.intakePath,
      outputPath: options.writeEnvFromIntakePath
    });
    return { options, output: envFromIntakeResult, exitCode: envFromIntakeResult.ok ? 0 : 1 };
  }

  const envFileValues = await loadEnvFile(options.envFilePath);
  const report = buildCommercialApprovalReport(
    {
      ...env,
      ...envFileValues
    },
    {
      source: options.envFilePath ? "env-file" : "environment"
    }
  );

  if (options.writeChecklistPath !== undefined) {
    const checklistResult = await writeCommercialApprovalChecklist(options.writeChecklistPath, report);
    return { options, output: checklistResult, report, exitCode: 0 };
  }

  return { options, output: report, report, exitCode: report.ok ? 0 : 1 };
}

function isMainModule() {
  return process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url);
}

if (isMainModule()) {
  try {
    const result = await runCommercialApprovalGates();
    if (result.options.json) {
      console.log(JSON.stringify(result.output, null, 2));
    } else if (result.output.result === "template-written") {
      console.log(`Wrote Basevora commercial approval env template to ${result.output.path}`);
    } else if (result.output.result === "intake-written") {
      console.log(`Wrote Basevora commercial approval intake form to ${result.output.path}`);
    } else if (
      result.output.result === "env-from-intake-written" ||
      result.output.result === "env-from-intake-blocked"
    ) {
      console.log(`Wrote Basevora commercial approval env from intake to ${result.output.path}`);
      if (!result.output.ok) {
        console.log(
          `Intake is incomplete: ${result.output.summary.missing} missing value(s), ${result.output.summary.unknown} unknown row(s).`
        );
      }
    } else if (result.output.result === "checklist-written") {
      console.log(`Wrote Basevora commercial approval checklist to ${result.output.path}`);
      console.log(`Approval readiness: ${result.output.readiness}`);
    } else {
      console.log(renderText(result.output));
    }
    process.exitCode = result.exitCode;
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    if (process.argv.includes("--json")) {
      console.log(JSON.stringify({ ok: false, result: "error", error: message }, null, 2));
    } else {
      console.error(`Commercial approval gates failed: ${message}`);
    }
    process.exitCode = 1;
  }
}
