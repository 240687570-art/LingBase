const jsonOutput = process.argv.includes("--json");
const writeArg = process.argv.find((arg) => arg.startsWith("--write="));
const writePath = writeArg ? writeArg.slice("--write=".length) : undefined;

const workOrders = [
  {
    id: "engineering_product_templates",
    owner: "Engineering Lead",
    lane: "Product Engineering",
    priority: "high",
    objective: "Turn China-market app templates into real backend project starters.",
    nextActions: [
      "Add template seed data for member, private commerce, ticketing, and knowledge-base demos.",
      "Expose created template tables in Dashboard with Chinese labels and sample workflows.",
      "Keep template creation idempotent so repeated clicks do not break customer demos."
    ],
    acceptanceCriteria: [
      "Dashboard can create a project template without manual SQL.",
      "Template table list and next action are visible to non-engineering users.",
      "Typecheck and Dashboard build pass."
    ],
    blockers: ["Requires Postgres for full live verification."]
  },
  {
    id: "reliability_private_deployment",
    owner: "Reliability Operator",
    lane: "Private Deployment",
    priority: "high",
    objective: "Make private deployment handover repeatable for pilots.",
    nextActions: [
      "Keep deployment package outputs non-secret and checksum-verified.",
      "Add restore drill status fields when Docker or a customer host becomes available.",
      "Document Redis-backed Auth rate-limit readiness in the handover flow."
    ],
    acceptanceCriteria: [
      "Deployment check tests cover required and recommended private deployment configuration.",
      "Generated package includes handover, acceptance, backup, and checksum artifacts.",
      "Verification log records every command and blocker."
    ],
    blockers: ["Docker-capable environment is still needed for full Postgres, Redis, and MinIO E2E."]
  },
  {
    id: "product_china_positioning",
    owner: "Product Operator",
    lane: "China Market",
    priority: "medium",
    objective: "Package LingBase as a Chinese AI backend platform, not a generic Supabase clone.",
    nextActions: [
      "Refine Dashboard copy around mini-programs, private deployment, enterprise WeChat, and customer handover.",
      "Turn each app template into a short customer-facing use-case card.",
      "Keep public claims conservative until pricing, ICP, and compliance language are approved."
    ],
    acceptanceCriteria: [
      "First screen communicates China-market value within one viewport.",
      "Template cards are understandable to founders, product managers, and junior developers.",
      "No unapproved SLA, compliance, or pricing promise is shown."
    ],
    blockers: ["Founder approval is required for pricing, public launch claims, and compliance wording."]
  },
  {
    id: "growth_pilot_assets",
    owner: "Growth Operator",
    lane: "Pilot Growth",
    priority: "medium",
    objective: "Prepare assets for first private deployment pilot conversations.",
    nextActions: [
      "Draft one-page pilot pitch for AI app builders and software integrators.",
      "Create discovery questions for Docker host, database operations, backups, notification gateways, and handover.",
      "Map demo flow from template selection to generated backend tables."
    ],
    acceptanceCriteria: [
      "Pilot asset is written in Chinese and avoids overclaiming production readiness.",
      "Discovery questions identify cloud, data, notification, and support ownership.",
      "Demo flow can be followed from Dashboard without reading source code."
    ],
    blockers: ["Founder must choose target customer segment and approval boundaries before external release."]
  }
];

function buildManifest() {
  return {
    generatedAt: new Date().toISOString(),
    kind: "lingbase-ai-team-workorders",
    operatingMode: "AI staff execute autonomously inside approved local code, docs, and test boundaries.",
    leadershipRule:
      "Founder approves cloud accounts, production secrets, customer data access, pricing, public claims, and compliance wording.",
    workOrders,
    dailyLoop: [
      "Check git status before work.",
      "Pick the highest-priority unblocked work order.",
      "Make scoped code or documentation changes.",
      "Run feasible verification commands.",
      "Record verification and blockers.",
      "Commit with a clear message."
    ]
  };
}

function renderMarkdown(manifest) {
  const lines = [
    "# LingBase AI Team Work Orders",
    "",
    `Generated at: ${manifest.generatedAt}`,
    "",
    "## Operating Mode",
    "",
    manifest.operatingMode,
    "",
    "## Leadership Rule",
    "",
    manifest.leadershipRule,
    "",
    "## Daily Loop",
    "",
    ...manifest.dailyLoop.map((item) => `- ${item}`),
    "",
    "## Work Orders"
  ];

  for (const order of manifest.workOrders) {
    lines.push(
      "",
      `### ${order.id}`,
      "",
      `- Owner: ${order.owner}`,
      `- Lane: ${order.lane}`,
      `- Priority: ${order.priority}`,
      `- Objective: ${order.objective}`,
      "",
      "Next actions:",
      ...order.nextActions.map((item) => `- ${item}`),
      "",
      "Acceptance criteria:",
      ...order.acceptanceCriteria.map((item) => `- ${item}`),
      "",
      "Blockers:",
      ...order.blockers.map((item) => `- ${item}`)
    );
  }

  lines.push("");
  return lines.join("\n");
}

const manifest = buildManifest();
const output = jsonOutput ? `${JSON.stringify(manifest, null, 2)}\n` : renderMarkdown(manifest);

if (writePath) {
  const { writeFile } = await import("node:fs/promises");
  await writeFile(writePath, output, "utf8");
} else {
  process.stdout.write(output);
}
