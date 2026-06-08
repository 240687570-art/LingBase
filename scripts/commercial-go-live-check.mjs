import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { runCommercialApprovalGates } from "./commercial-approval-gates.mjs";

const DEFAULT_READINESS_INPUT = "outputs/commercial-readiness.json";
const DEFAULT_REPORT_OUTPUT = "outputs/commercial-go-live-report.md";
const DEFAULT_WORKORDERS_OUTPUT = "outputs/commercial-launch-workorders.md";

const approvalWorkorderDetails = new Map([
  [
    "production_routing",
    {
      ownerRole: "DevOps",
      objective: "Publish the production API and dashboard routes behind HTTPS.",
      acceptance: [
        "Production customer-facing domain is selected and points at the production ingress.",
        "API and dashboard public URLs use HTTPS and do not point to localhost.",
        "TLS certificate status is recorded as issued."
      ],
      evidence: [
        "DNS record screenshot or provider export.",
        "TLS certificate status from the hosting/CDN provider.",
        "Successful `npm run check:commercial-go-live -- --env-file=...` after variables are filled."
      ]
    }
  ],
  [
    "provider_credentials",
    {
      ownerRole: "Security/Ops",
      objective: "Approve provider credentials and store them outside repository docs.",
      acceptance: [
        "Approved production secret manager or deployment secret store is named.",
        "Secret rotation and provider credential owners are named.",
        "Payment, SMS, Auth delivery, AI relay, and storage credentials are approved for production."
      ],
      evidence: [
        "Secret manager item names or deployment secret references, not raw values.",
        "Owner sign-off record.",
        "Provider credential approval status set to true."
      ]
    }
  ],
  [
    "monitoring_alerts",
    {
      ownerRole: "Ops/SRE",
      objective: "Assign monitoring and alert coverage for production launch.",
      acceptance: [
        "Primary monitoring owner and alert channel are named.",
        "API monitoring dashboard or check URL is registered.",
        "Payment, SMS, and AI relay alert owners are named."
      ],
      evidence: [
        "Monitoring dashboard link.",
        "Alert routing policy or channel name.",
        "Named escalation owners for payment, SMS, and AI relay incidents."
      ]
    }
  ],
  [
    "backup_restore",
    {
      ownerRole: "Ops/Data",
      objective: "Approve backup retention, restore drill status, RPO, and RTO.",
      acceptance: [
        "Backup owner is named.",
        "Backup retention days, RPO, and RTO are positive numbers.",
        "Latest restore drill is recorded as passed."
      ],
      evidence: [
        "Backup policy record without customer data or credentials.",
        "Restore drill result.",
        "Approved RPO/RTO values."
      ]
    }
  ],
  [
    "business_legal_support",
    {
      ownerRole: "Founder/Business",
      objective: "Approve commercial, legal, support, and refund launch boundaries.",
      acceptance: [
        "Final commercial approval owner and support owner are named.",
        "Pricing, SLA, legal copy, and refund policy are approved.",
        "Support escalation coverage is confirmed for controlled commercial launch."
      ],
      evidence: [
        "Founder or business-owner approval note.",
        "Support/SLA approval record.",
        "Public copy and refund policy approval record."
      ]
    }
  ]
]);

function parseArgs(argv = process.argv.slice(2)) {
  const options = {
    readinessPath: process.env.COMMERCIAL_READINESS_INPUT ?? DEFAULT_READINESS_INPUT,
    envFilePath: undefined,
    json: false,
    writeReportPath: undefined
  };

  for (const arg of argv) {
    if (arg === "--json") {
      options.json = true;
      continue;
    }

    if (arg.startsWith("--readiness=")) {
      options.readinessPath = arg.slice("--readiness=".length);
      continue;
    }

    if (arg.startsWith("--env-file=")) {
      options.envFilePath = arg.slice("--env-file=".length);
      continue;
    }

    if (arg.startsWith("--write-report=")) {
      options.writeReportPath = arg.slice("--write-report=".length);
      continue;
    }

    if (arg === "--write-report") {
      options.writeReportPath = DEFAULT_REPORT_OUTPUT;
      continue;
    }

    if (arg.startsWith("--write-workorders=")) {
      options.writeWorkordersPath = arg.slice("--write-workorders=".length);
      continue;
    }

    if (arg === "--write-workorders") {
      options.writeWorkordersPath = DEFAULT_WORKORDERS_OUTPUT;
    }
  }

  return options;
}

function readinessPassed(readiness) {
  return readiness?.ok === true && readiness?.status === "passed";
}

function approvalPassed(approvals) {
  return approvals?.ok === true && approvals?.result === "pass";
}

function readinessSummary(readiness) {
  return {
    status: readiness?.status ?? "missing",
    ok: readinessPassed(readiness),
    passed: readiness?.summary?.passed ?? 0,
    failed: readiness?.summary?.failed ?? 0,
    skipped: readiness?.summary?.skipped ?? 0,
    total: readiness?.summary?.total ?? readiness?.checks?.length ?? 0
  };
}

function approvalSummary(approvals) {
  return {
    result: approvals?.result ?? "missing",
    ok: approvalPassed(approvals),
    checksPassed: approvals?.summary?.passed ?? 0,
    checksBlocked: approvals?.summary?.blocked ?? 0,
    checksTotal: approvals?.summary?.total ?? 0,
    gatesPassed: approvals?.summary?.gatesPassed ?? 0,
    gatesBlocked: approvals?.summary?.gatesBlocked ?? 0,
    gatesTotal: approvals?.summary?.gatesTotal ?? 0
  };
}

function buildReadinessBlockers(readiness) {
  if (readinessPassed(readiness)) {
    return [];
  }

  const blockers = [
    {
      type: "automated-readiness",
      title: "Commercial readiness smoke must pass before controlled commercial launch.",
      detail: `Current readiness status: ${readiness?.status ?? "missing"}.`
    }
  ];

  const failedOrSkipped = (readiness?.checks ?? []).filter((check) =>
    ["failed", "skipped"].includes(check.status)
  );
  for (const check of failedOrSkipped) {
    blockers.push({
      type: "readiness-check",
      title: check.label ?? check.id,
      detail: `${check.status}. ${check.summary || check.detail || "No detail."}`
    });
  }

  return blockers;
}

function buildApprovalBlockers(approvals) {
  if (approvalPassed(approvals)) {
    return [];
  }

  const blockers = [
    {
      type: "approval-gates",
      title: "Commercial approval gates must pass before controlled commercial launch.",
      detail: `Current approval result: ${approvals?.result ?? "missing"}.`
    }
  ];

  for (const gate of approvals?.gates ?? []) {
    if (gate.status !== "blocked") {
      continue;
    }

    const blockedChecks = gate.checks
      .filter((check) => check.status === "blocked")
      .map((check) => check.name)
      .join(", ");
    blockers.push({
      type: "approval-gate",
      title: gate.title,
      detail: blockedChecks ? `Blocked checks: ${blockedChecks}.` : "Gate is blocked."
    });
  }

  return blockers;
}

export function buildCommercialGoLiveDecision(readiness, approvals, options = {}) {
  const readinessOk = readinessPassed(readiness);
  const approvalsOk = approvalPassed(approvals);
  const decision = readinessOk && approvalsOk ? "GO" : "NO-GO";
  const blockers = [...buildReadinessBlockers(readiness), ...buildApprovalBlockers(approvals)];

  return {
    ok: decision === "GO",
    decision,
    generatedAt: new Date().toISOString(),
    source: {
      readiness: options.readinessPath ?? DEFAULT_READINESS_INPUT,
      approvals: approvals?.source ?? "environment"
    },
    summary: {
      readiness: readinessSummary(readiness),
      approvals: approvalSummary(approvals),
      blockers: blockers.length
    },
    blockers,
    readiness: {
      status: readiness?.status ?? "missing",
      checks: (readiness?.checks ?? []).map((check) => ({
        id: check.id,
        label: check.label,
        status: check.status,
        command: check.command,
        summary: check.summary || ""
      }))
    },
    approvals: {
      result: approvals?.result ?? "missing",
      gates: (approvals?.gates ?? []).map((gate) => ({
        id: gate.id,
        title: gate.title,
        status: gate.status,
        blockedChecks: gate.checks
          .filter((check) => check.status === "blocked")
          .map((check) => check.name)
      }))
    },
    evidence: [
      "outputs/commercial-readiness.json",
      "outputs/commercial-readiness-report.md",
      "outputs/commercial-approval-checklist.md",
      "docs/operations/smoke-check-results.json"
    ],
    secretBoundary: [
      "This report records go-live status, check names, commands, and approval statuses only.",
      "Do not store production secrets, provider credentials, private keys, customer data, or payment credentials in this report.",
      "Use the approved secret manager or deployment platform for final production values."
    ]
  };
}

function statusLabel(status) {
  return ["passed", "pass", "GO"].includes(status) ? "PASS" : "BLOCKED";
}

function renderReadinessTable(checks) {
  if (checks.length === 0) {
    return "- No readiness checks found.";
  }

  return [
    "| Check | Status | Command | Summary |",
    "| --- | --- | --- | --- |",
    ...checks.map((check) =>
      `| ${check.label ?? check.id} | ${check.status} | \`${check.command ?? "n/a"}\` | ${
        check.summary || "n/a"
      } |`
    )
  ].join("\n");
}

function renderApprovalTable(gates) {
  if (gates.length === 0) {
    return "- No approval gates found.";
  }

  return [
    "| Gate | Status | Blocked Checks |",
    "| --- | --- | --- |",
    ...gates.map((gate) =>
      `| ${gate.title} | ${statusLabel(gate.status)} | ${gate.blockedChecks.join(", ") || "None"} |`
    )
  ].join("\n");
}

function workorderStatus(report) {
  return report.decision === "GO" ? "complete" : "blocked";
}

export function buildCommercialLaunchWorkorders(report) {
  const lines = [
    "# Basevora Commercial Launch Workorders",
    "",
    `Generated at: ${report.generatedAt}`,
    `Go-live decision: ${report.decision}`,
    `Status: ${workorderStatus(report)}`,
    "",
    "## Goal",
    "",
    "Clear the remaining launch blockers without storing raw production secrets, provider credentials, private keys, customer data, or payment credentials in repository files.",
    "",
    "## Summary",
    "",
    `- Automated readiness: ${report.summary.readiness.ok ? "PASS" : "BLOCKED"} (${report.summary.readiness.passed}/${report.summary.readiness.total} checks passed)`,
    `- Approval gates: ${report.summary.approvals.ok ? "PASS" : "BLOCKED"} (${report.summary.approvals.gatesPassed}/${report.summary.approvals.gatesTotal} gates passed)`,
    `- Blockers: ${report.summary.blockers}`,
    ""
  ];

  const failedReadiness = report.readiness.checks.filter((check) => check.status !== "passed");
  if (failedReadiness.length > 0) {
    lines.push("## Automated Readiness Fixes", "");
    for (const check of failedReadiness) {
      lines.push(
        `### ${check.label ?? check.id}`,
        "",
        "- Owner role: Engineering/QA",
        `- Command: \`${check.command ?? "n/a"}\``,
        `- Current status: ${check.status}`,
        `- Acceptance: rerun the command and confirm it reports passed.`,
        ""
      );
    }
  }

  const blockedGates = report.approvals.gates.filter((gate) => gate.status !== "passed");
  if (blockedGates.length === 0 && failedReadiness.length === 0) {
    lines.push("## Workorders", "", "- None. The current report is GO.", "");
  } else {
    lines.push("## Approval Workorders", "");
    for (const gate of blockedGates) {
      const details = approvalWorkorderDetails.get(gate.id) ?? {
        ownerRole: "Launch owner",
        objective: "Clear the blocked approval gate.",
        acceptance: ["All blocked checks are filled and the approval gate passes."],
        evidence: ["Updated non-secret approval checklist."]
      };

      lines.push(
        `### ${gate.title}`,
        "",
        `- Owner role: ${details.ownerRole}`,
        `- Objective: ${details.objective}`,
        `- Blocked variables: ${gate.blockedChecks.join(", ") || "None"}`,
        "",
        "Acceptance:",
        "",
        ...details.acceptance.map((item) => `- [ ] ${item}`),
        "",
        "Evidence to attach or reference:",
        "",
        ...details.evidence.map((item) => `- ${item}`),
        ""
      );
    }
  }

  lines.push(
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
    "```",
    "",
    "## Secret Boundary",
    "",
    ...report.secretBoundary.map((item) => `- ${item}`),
    ""
  );

  return lines.join("\n");
}

export function buildCommercialGoLiveMarkdown(report) {
  const lines = [
    "# Basevora Commercial Go-Live Decision",
    "",
    `Generated at: ${report.generatedAt}`,
    `Decision: ${report.decision}`,
    "",
    "## Summary",
    "",
    `- Automated readiness: ${report.summary.readiness.ok ? "PASS" : "BLOCKED"} (${report.summary.readiness.passed}/${report.summary.readiness.total} checks passed)`,
    `- Approval gates: ${report.summary.approvals.ok ? "PASS" : "BLOCKED"} (${report.summary.approvals.gatesPassed}/${report.summary.approvals.gatesTotal} gates passed)`,
    `- Blockers: ${report.summary.blockers}`,
    "",
    "## Blockers",
    ""
  ];

  if (report.blockers.length === 0) {
    lines.push("- None.");
  } else {
    for (const blocker of report.blockers) {
      lines.push(`- ${blocker.title} ${blocker.detail}`);
    }
  }

  lines.push(
    "",
    "## Automated Readiness",
    "",
    renderReadinessTable(report.readiness.checks),
    "",
    "## Approval Gates",
    "",
    renderApprovalTable(report.approvals.gates),
    "",
    "## Evidence",
    "",
    ...report.evidence.map((item) => `- \`${item}\``),
    "",
    "## Secret Boundary",
    "",
    ...report.secretBoundary.map((item) => `- ${item}`),
    "",
    "## Rerun",
    "",
    "```bash",
    "npm run test:commercial-readiness",
    "npm run write:commercial-readiness-report",
    "npm run check:commercial-approvals",
    "npm run write:commercial-approval-intake",
    "npm run write:commercial-approval-checklist",
    "npm run check:commercial-go-live",
    "npm run write:commercial-go-live-report",
    "```",
    ""
  );

  return lines.join("\n");
}

async function writeCommercialGoLiveReport(path, report) {
  const outputPath = resolve(path);
  await mkdir(dirname(outputPath), { recursive: true });
  await writeFile(outputPath, buildCommercialGoLiveMarkdown(report), "utf8");
  return {
    ok: true,
    result: "report-written",
    path: outputPath,
    decision: report.decision,
    summary: report.summary
  };
}

async function writeCommercialLaunchWorkorders(path, report) {
  const outputPath = resolve(path);
  await mkdir(dirname(outputPath), { recursive: true });
  await writeFile(outputPath, buildCommercialLaunchWorkorders(report), "utf8");
  return {
    ok: true,
    result: "workorders-written",
    path: outputPath,
    decision: report.decision,
    summary: report.summary
  };
}

function renderText(report) {
  const lines = [
    "Basevora commercial go-live check",
    "",
    `Decision: ${report.decision}`,
    `Automated readiness: ${report.summary.readiness.ok ? "PASS" : "BLOCKED"} (${report.summary.readiness.passed}/${report.summary.readiness.total})`,
    `Approval gates: ${report.summary.approvals.ok ? "PASS" : "BLOCKED"} (${report.summary.approvals.gatesPassed}/${report.summary.approvals.gatesTotal})`,
    ""
  ];

  if (report.blockers.length === 0) {
    lines.push("Blockers: none.");
  } else {
    lines.push("Blockers:");
    for (const blocker of report.blockers) {
      lines.push(`- ${blocker.title} ${blocker.detail}`);
    }
  }

  return lines.join("\n");
}

export async function runCommercialGoLiveCheck(argv = process.argv.slice(2), env = process.env) {
  const options = parseArgs(argv);
  const readinessPath = resolve(options.readinessPath);
  const readiness = JSON.parse(await readFile(readinessPath, "utf8"));
  const approvalArgs = options.envFilePath ? [`--env-file=${options.envFilePath}`] : [];
  const approvalResult = await runCommercialApprovalGates(approvalArgs, env);
  const approvals = approvalResult.report ?? approvalResult.output;
  const report = buildCommercialGoLiveDecision(readiness, approvals, {
    readinessPath: options.readinessPath
  });

  if (options.writeReportPath !== undefined) {
    const output = await writeCommercialGoLiveReport(options.writeReportPath, report);
    return { options, output, report, exitCode: 0 };
  }

  if (options.writeWorkordersPath !== undefined) {
    const output = await writeCommercialLaunchWorkorders(options.writeWorkordersPath, report);
    return { options, output, report, exitCode: 0 };
  }

  return { options, output: report, report, exitCode: report.ok ? 0 : 1 };
}

function isMainModule() {
  return process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url);
}

if (isMainModule()) {
  try {
    const result = await runCommercialGoLiveCheck();
    if (result.options.json) {
      console.log(JSON.stringify(result.output, null, 2));
    } else if (result.output.result === "report-written") {
      console.log(`Wrote Basevora commercial go-live report to ${result.output.path}`);
      console.log(`Decision: ${result.output.decision}`);
    } else if (result.output.result === "workorders-written") {
      console.log(`Wrote Basevora commercial launch workorders to ${result.output.path}`);
      console.log(`Decision: ${result.output.decision}`);
    } else {
      console.log(renderText(result.output));
    }
    process.exitCode = result.exitCode;
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    if (process.argv.includes("--json")) {
      console.log(JSON.stringify({ ok: false, result: "error", error: message }, null, 2));
    } else {
      console.error(`Commercial go-live check failed: ${message}`);
    }
    process.exitCode = 1;
  }
}
