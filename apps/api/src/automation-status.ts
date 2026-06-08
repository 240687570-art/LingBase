import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import type { AutomationStatusResponse } from "@lingbase/shared";

type SmokeCheckResultFile = Record<string, AutomationStatusResponse["smokeChecks"][number]["lastResult"] & {
  history?: AutomationStatusResponse["smokeChecks"][number]["history"];
}>;

function readSmokeCheckResults(): SmokeCheckResultFile {
  const resultPaths = [
    join(process.cwd(), "docs", "operations", "smoke-check-results.json"),
    fileURLToPath(new URL("../../../docs/operations/smoke-check-results.json", import.meta.url))
  ];

  for (const resultPath of resultPaths) {
    if (!existsSync(resultPath)) {
      continue;
    }

    try {
      return JSON.parse(readFileSync(resultPath, "utf8")) as SmokeCheckResultFile;
    } catch {
      return {};
    }
  }

  return {};
}

function getSmokeLastResult(
  results: SmokeCheckResultFile,
  id: string,
  fallback: AutomationStatusResponse["smokeChecks"][number]["lastResult"]
) {
  const result = results[id];
  if (!result) {
    return fallback;
  }

  return {
    status: result.status,
    checkedAt: result.checkedAt,
    summary: result.summary,
    detail: result.detail
  };
}

function getSmokeHistory(results: SmokeCheckResultFile, id: string) {
  const result = results[id];
  if (!result) {
    return [];
  }

  if (Array.isArray(result.history)) {
    return result.history.slice(0, 5);
  }

  if (result.status === "not-run" || !result.checkedAt) {
    return [];
  }

  return [{
    status: result.status,
    checkedAt: result.checkedAt,
    summary: result.summary,
    detail: result.detail
  }];
}

export function buildAutomationStatus(): AutomationStatusResponse {
  const queue: AutomationStatusResponse["queue"] = [
    {
      label: "Build runnable V0 backend loop",
      status: "done",
      detail: "Projects, API keys, Auth, Database, Storage, SDK, and Dashboard are in place."
    },
    {
      label: "Harden Auth delivery for China-market integration",
      status: "done",
      detail: "Signed webhook delivery supports customer notification gateways."
    },
    {
      label: "Add operator control surface",
      status: "done",
      detail: "AI Control now has a dashboard surface and API-backed status."
    },
    {
      label: "Add automation run history",
      status: "done",
      detail: "Track recent commits, verification results, and next recommended action in the control console."
    },
    {
      label: "Add structured approval requests",
      status: "done",
      detail: "Make founder decision gates actionable with priority, reason, and blocked action."
    },
    {
      label: "Track autonomous capabilities",
      status: "done",
      detail: "Show which AI tasks can run immediately and which require founder approval."
    },
    {
      label: "Add automation health summary",
      status: "done",
      detail: "Summarize available capabilities, approvals, blockers, and recent runs for the control console."
    },
    {
      label: "Add automation operating playbooks",
      status: "done",
      detail: "Define repeatable AI staff routines for local development, verification, provider onboarding, and launch work."
    },
    {
      label: "Add launch readiness tracking",
      status: "done",
      detail: "Track China-market launch blockers and ready items in the AI Control console."
    },
    {
      label: "Add deployment profile tracking",
      status: "done",
      detail: "Compare local, private, and China-cloud deployment paths for V0 go-to-market planning."
    },
    {
      label: "Add customer segment tracking",
      status: "done",
      detail: "Connect product work to China-market customer pains, promises, and next discovery actions."
    },
    {
      label: "Add offer package tracking",
      status: "done",
      detail: "Turn customer segments into sellable draft packages for discovery, private deployment, partners, and SaaS."
    },
    {
      label: "Add go-to-market action tracking",
      status: "done",
      detail: "Break offer packages into executable demo, discovery, partner, and pilot operating actions."
    },
    {
      label: "Add sales asset tracking",
      status: "done",
      detail: "Identify demo scripts, discovery questionnaires, partner kits, quote outlines, and launch briefs AI staff can draft."
    },
    {
      label: "Draft private deployment checklist",
      status: "done",
      detail: "Prepare customer-owned deployment preflight, verification, and handover steps for private pilots."
    },
    {
      label: "Draft backup and restore plan",
      status: "done",
      detail: "Define backup ownership, restore drill, and acceptance criteria for private deployment pilots."
    },
    {
      label: "Add private deployment environment check",
      status: "done",
      detail: "Provide a local command that detects missing or unsafe private deployment configuration."
    },
    {
      label: "Add machine-readable deployment check output",
      status: "done",
      detail: "Allow CI and deployment tools to consume private deployment readiness without exposing secrets."
    },
    {
      label: "Add env-file deployment check support",
      status: "done",
      detail: "Allow private deployment preflight checks against local environment files without printing secrets."
    },
    {
      label: "Add deployment env template generation",
      status: "done",
      detail: "Generate customer-safe placeholder env files for private deployment handover."
    },
    {
      label: "Add non-secret deployment handover manifest",
      status: "done",
      detail: "Generate machine-readable private deployment handover status without exposing secrets."
    },
    {
      label: "Add readable deployment handover report",
      status: "done",
      detail: "Generate Markdown handover reports for customers and implementation teams."
    },
    {
      label: "Add private deployment acceptance checklist",
      status: "done",
      detail: "Generate customer-facing acceptance checks for private pilot sign-off."
    },
    {
      label: "Add private deployment package manifest",
      status: "done",
      detail: "Generate a non-secret artifact list for private deployment delivery packages."
    },
    {
      label: "Add one-command private deployment package generation",
      status: "done",
      detail: "Generate env template, handover, acceptance, and package manifest artifacts in one directory."
    },
    {
      label: "Add bounded Auth webhook retry",
      status: "done",
      detail: "Retry transient customer notification gateway failures before logging delivery warnings."
    },
    {
      label: "Add configurable Auth rate limits",
      status: "done",
      detail: "Expose Auth email and refresh rate-limit thresholds through private deployment configuration."
    },
    {
      label: "Add backup manifest generation",
      status: "done",
      detail: "Generate non-secret backup target, owner, and acceptance inventories for private deployments."
    },
    {
      label: "Add deployment package checksum manifest",
      status: "done",
      detail: "Generate SHA-256 integrity metadata for non-secret private deployment package artifacts."
    },
    {
      label: "Add Redis-backed Auth rate limiting",
      status: "done",
      detail: "Use REDIS_URL for distributed Auth limits while retaining memory fallback for local development."
    },
    {
      label: "Add China app template starters",
      status: "done",
      detail: "Dashboard templates now create seeded member, private commerce, ticketing, and knowledge-base starter tables."
    },
    {
      label: "Make template demos customer-readable",
      status: "done",
      detail: "Template cards now show Chinese business scenes, seeded demo data, and sample demo flows for non-engineering users."
    },
    {
      label: "Keep template creation idempotent",
      status: "done",
      detail: "Repeated template creation should preserve customer demo flow instead of failing on existing tables or duplicate rows."
    },
    {
      label: "Draft customer-facing template use-case cards",
      status: "done",
      detail: "Turn each starter template into a short Chinese sales/demo card for founders, product managers, and integrators."
    },
    {
      label: "Map template demo to customer walkthrough script",
      status: "done",
      detail: "Write the customer-facing path from choosing a template to seeing generated tables, seed data, and SDK next steps."
    },
    {
      label: "Expose template walkthrough in Dashboard",
      status: "done",
      detail: "Make the template walkthrough easier to discover from the local product surface or AI Control console."
    },
    {
      label: "Add template-specific SDK handoff examples",
      status: "done",
      detail: "Show copyable SDK snippets for each China app template so frontend and AI coding tools know the first table to query."
    },
    {
      label: "Make template SDK snippets one-click copyable",
      status: "done",
      detail: "Add a copy action so demo operators can hand SDK snippets to frontend or AI coding tools without manual selection."
    },
    {
      label: "Guide users to generated template tables",
      status: "done",
      detail: "After template creation, make it easier to find the first generated table and continue the Dashboard demo."
    },
    {
      label: "Add generic table row preview",
      status: "done",
      detail: "Let the Database panel preview rows from generated template tables instead of only showing app_todos rows."
    },
    {
      label: "Add template row preview smoke path",
      status: "done",
      detail: "Add a repeatable operator smoke path for creating a template and confirming generated table rows in the Dashboard."
    },
    {
      label: "Expose template preview smoke command in AI Control",
      status: "done",
      detail: "Surface the template row preview command and manual pass criteria inside the product-facing AI Control console."
    },
    {
      label: "Record smoke check results for handover",
      status: "done",
      detail: "Persist local smoke check outcomes so future AI staff can see the latest skipped, passed, or blocked result without rerunning first."
    },
    {
      label: "Add runtime status smoke check",
      status: "done",
      detail: "Add a lightweight smoke check for API health, runtime warnings, and automation status so local demos have a fast control-plane verification path."
    },
    {
      label: "Add smoke check result history",
      status: "done",
      detail: "Keep more than the latest smoke result so operators can compare recent local verification outcomes over time."
    },
    {
      label: "Add Dashboard smoke check filters",
      status: "done",
      detail: "Let operators filter AI Control smoke checks by passed, skipped, failed, or blocked outcomes during demos."
    },
    {
      label: "Add smoke check runbook links to AI Control filters",
      status: "done",
      detail: "Make filtered smoke checks easier to hand off by surfacing runbook guidance and next action copy near each result."
    },
    {
      label: "Add smoke check remediation guidance",
      status: "done",
      detail: "Show operator next steps for skipped or failed smoke results so demos can recover faster."
    },
    {
      label: "Add demo readiness snapshot",
      status: "done",
      detail: "Summarize local demo readiness from runtime smoke, template smoke, warnings, and blockers in one AI Control card."
    },
    {
      label: "Add demo readiness handoff export",
      status: "done",
      detail: "Let operators copy a compact demo readiness summary for sales, implementation, or future AI staff."
    },
    {
      label: "Add demo readiness history",
      status: "done",
      detail: "Track recent demo readiness snapshots so operators can compare local readiness over time."
    },
    {
      label: "Add demo readiness focus filters",
      status: "done",
      detail: "Let operators quickly focus on blockers, warnings, or ready checks inside the demo readiness card."
    },
    {
      label: "Add demo readiness recovery actions",
      status: "done",
      detail: "Attach copyable recovery commands or runbook hints to blocked and warning readiness checks."
    },
    {
      label: "Localize demo readiness recovery copy",
      status: "done",
      detail: "Make recovery action labels and handoff hints clearer for China-market operators."
    },
    {
      label: "Add demo readiness recovery priority",
      status: "done",
      detail: "Rank recovery actions so operators handle blockers before warnings during demo prep."
    },
    {
      label: "Add demo prep checklist",
      status: "done",
      detail: "Turn readiness checks and recovery priorities into a concise pre-demo checklist for operators."
    },
    {
      label: "Add demo prep completion states",
      status: "done",
      detail: "Show which pre-demo checklist items are required, pending, or ready to recheck."
    },
    {
      label: "Add demo prep state filters",
      status: "done",
      detail: "Let operators filter the pre-demo checklist by pending, recheck, or ready state."
    },
    {
      label: "Add filtered demo prep export",
      status: "done",
      detail: "Let operators copy only pending, recheck, or ready checklist items for focused handoff."
    },
    {
      label: "Add demo prep owner hints",
      status: "done",
      detail: "Show which AI staff role should handle each pre-demo checklist item."
    },
    {
      label: "Add demo prep owner filters",
      status: "done",
      detail: "Let operators filter pre-demo checklist items by responsible AI staff role."
    },
    {
      label: "Add plain-language backup handover",
      status: "done",
      detail: "Give operators and future AI staff a Chinese backup and handover guide that avoids provider-specific technical fields."
    },
    {
      label: "Add demo prep owner grouped export",
      status: "done",
      detail: "Let operators copy the pre-demo checklist grouped by responsible AI staff role for parallel handoff."
    },
    {
      label: "Add demo prep executive summary",
      status: "done",
      detail: "Give non-technical operators a short summary of demo prep status, owners, and remaining blockers."
    },
    {
      label: "Add demo prep risk explanation",
      status: "done",
      detail: "Explain demo prep blockers in plain language with downgrade guidance for non-technical operators."
    },
    {
      label: "Add demo downgrade talking points",
      status: "done",
      detail: "Give operators copyable customer-facing talking points for downgraded demos."
    },
    {
      label: "Add demo follow-up action list",
      status: "done",
      detail: "Turn demo risks and prep status into copyable post-demo follow-up actions."
    },
    {
      label: "Add demo debrief template",
      status: "done",
      detail: "Give operators a copyable post-demo debrief template for customer notes and next commitments."
    },
    {
      label: "Add demo debrief export package",
      status: "done",
      detail: "Bundle talking points, follow-up actions, and debrief template into one copyable post-demo handoff."
    },
    {
      label: "Add demo debrief package summary",
      status: "done",
      detail: "Show a compact summary of what the post-demo export package contains before copying."
    },
    {
      label: "Add demo debrief owner routing",
      status: "done",
      detail: "Show who should receive each part of the post-demo handoff so operators can route customer follow-up faster."
    },
    {
      label: "Add demo debrief route export",
      status: "done",
      detail: "Let operators copy the post-demo owner routing as a standalone handoff note."
    },
    {
      label: "Add demo customer recap draft",
      status: "done",
      detail: "Give operators a customer-facing recap draft after demos so follow-up can happen faster."
    },
    {
      label: "Add demo recap send checklist",
      status: "done",
      detail: "Show the review steps operators should complete before sending the customer-facing recap."
    },
    {
      label: "Add demo recap checklist export",
      status: "done",
      detail: "Let operators copy the customer recap send checklist for internal review before sending."
    },
    {
      label: "Add demo approval handoff summary",
      status: "done",
      detail: "Summarize which demo follow-up items need founder, cloud, or customer approval before execution."
    },
    {
      label: "Add demo approval handoff export",
      status: "done",
      detail: "Let operators copy the approval handoff summary for founder and customer-side review."
    },
    {
      label: "Add demo next-meeting agenda",
      status: "done",
      detail: "Prepare a customer-facing next meeting agenda based on recap, approvals, and validation blockers."
    },
    {
      label: "Add demo next-meeting invite draft",
      status: "done",
      detail: "Turn the next-meeting agenda into a copyable customer invite message."
    },
    {
      label: "Add demo next-meeting prep checklist",
      status: "done",
      detail: "Show what the team must prepare before the next customer validation meeting."
    },
    {
      label: "Add demo validation owner matrix",
      status: "done",
      detail: "Map next-meeting validation tasks to Engineering, Customer IT, Customer Success, and Founder owners."
    },
    {
      label: "Add demo validation decision log",
      status: "done",
      detail: "Capture what was decided, who approved it, and what remains blocked after the customer validation meeting."
    },
    {
      label: "Add demo validation follow-up tracker",
      status: "done",
      detail: "Track post-meeting follow-up owners, due timing, and customer-facing next actions."
    },
    {
      label: "Add demo follow-up risk escalation",
      status: "done",
      detail: "Surface overdue or blocked validation follow-ups that need founder, customer IT, or delivery owner escalation."
    },
    {
      label: "Add demo escalation owner briefing",
      status: "done",
      detail: "Create a concise briefing that tells each escalation owner what to approve, unblock, or communicate."
    },
    {
      label: "Add demo customer pilot readiness summary",
      status: "done",
      detail: "Summarize whether the customer is ready for pilot, private deployment prep, or another validation round."
    },
    {
      label: "Add demo pilot launch checklist",
      status: "done",
      detail: "Turn pilot readiness into launch tasks covering scope, success metrics, owner cadence, and rollback criteria."
    },
    {
      label: "Add demo pilot success scorecard",
      status: "done",
      detail: "Define the scorecard that judges pilot success using business, reliability, support, and customer confidence signals."
    },
    {
      label: "Add demo pilot expansion recommendation",
      status: "done",
      detail: "Recommend whether a successful pilot should expand usage, convert to paid pilot, or enter private deployment planning."
    },
    {
      label: "Add demo paid pilot offer brief",
      status: "done",
      detail: "Draft the paid pilot offer brief with scope, price boundary, success terms, delivery owner, and approval gates."
    },
    {
      label: "Add demo paid pilot approval checklist",
      status: "done",
      detail: "Track the internal approvals needed before sending paid pilot scope, pricing, terms, and delivery promises to the customer."
    },
    {
      label: "Add demo paid pilot customer message",
      status: "done",
      detail: "Draft the customer-facing paid pilot message after approvals are complete, including scope, terms, next steps, and decision request."
    },
    {
      label: "Add demo paid pilot kickoff agenda",
      status: "done",
      detail: "Prepare the kickoff agenda once the customer accepts the paid pilot, covering attendees, scope lock, timeline, metrics, and next checkpoints."
    },
    {
      label: "Add demo paid pilot kickoff recap",
      status: "done",
      detail: "Prepare the post-kickoff recap covering locked scope, owners, timeline, metrics, risks, and next checkpoints."
    },
    {
      label: "Add demo paid pilot weekly review",
      status: "done",
      detail: "Prepare a weekly paid pilot review template for progress, blockers, metrics, owner actions, and customer confidence."
    },
    {
      label: "Add demo paid pilot risk escalation weekly report",
      status: "done",
      detail: "Prepare a weekly risk escalation report for blocked pilot items, owner decisions, impact, and recovery actions."
    },
    {
      label: "Add demo paid pilot acceptance prep checklist",
      status: "done",
      detail: "Prepare the customer acceptance checklist for evidence, metric proof, owner sign-off, risks, and conversion next steps."
    },
    {
      label: "Add demo paid pilot conversion recommendation",
      status: "done",
      detail: "Recommend whether an accepted paid pilot should expand, renew, move to private deployment, or stay in risk recovery."
    },
    {
      label: "Add demo paid pilot customer success handoff",
      status: "done",
      detail: "Prepare the post-conversion handoff package for customer success, delivery owners, support cadence, metrics, and open risks."
    },
    {
      label: "Add demo customer success monthly review",
      status: "done",
      detail: "Prepare a monthly customer success review for usage, value delivered, support quality, risks, and expansion opportunities."
    },
    {
      label: "Add demo customer success expansion brief",
      status: "done",
      detail: "Prepare an expansion brief for new scenarios, more users, private deployment needs, commercial timing, and founder follow-up."
    },
    {
      label: "Add demo customer success renewal risk brief",
      status: "done",
      detail: "Prepare a renewal risk brief for declining usage, unresolved support issues, weak value proof, budget risk, and recovery actions."
    },
    {
      label: "Add demo customer success recovery plan",
      status: "done",
      detail: "Prepare a customer recovery plan for usage recovery, support closure, value proof, executive outreach, and renewal protection."
    },
    {
      label: "Add demo customer churn warning rules",
      status: "done",
      detail: "Prepare churn warning rules for usage decline, unresolved issues, low stakeholder engagement, weak value proof, and budget risk."
    },
    {
      label: "Add commercial launch internal checklist",
      status: "done",
      detail: "Prepare an internal commercial launch checklist for product readiness, production verification, support operations, sales assets, and founder approvals."
    },
    {
      label: "Add first customer pilot SOP",
      status: "done",
      detail: "Prepare the first-customer pilot SOP for lead intake, qualification, demo, paid pilot setup, weekly review, acceptance, and conversion."
    },
    {
      label: "Add sales demo script package",
      status: "done",
      detail: "Prepare a sales demo script package for opening talk, China-market positioning, live demo path, objection handling, and next-step close."
    },
    {
      label: "Add first deal pilot proposal package",
      status: "done",
      detail: "Prepare a first-deal pilot proposal package for scope, success metrics, timeline, responsibilities, price anchor, and founder approval."
    },
    {
      label: "Add first deal contract and payment checklist",
      status: "done",
      detail: "Prepare a first-deal contract and payment checklist for legal terms, invoice flow, payment trigger, delivery promises, and founder approval."
    },
    {
      label: "Prepare May 21 founder launch checklist",
      status: "done",
      detail: "Prepare a founder-facing checklist for domain, ICP, cloud accounts, provider credentials, pricing, legal wording, payment, and launch approval."
    },
    {
      label: "Run May 21 release candidate verification",
      status: "done",
      detail: "Run a release-candidate verification pass for local build, API health, Dashboard health, status endpoint, handover docs, and known launch blockers."
    },
    {
      label: "Collect founder production launch inputs",
      status: "running",
      detail: "Collect founder decisions and credentials for production host, domain, payment path, contract/order form, provider credentials, pricing, public wording, and support owner."
    },
    {
      label: "Run Docker Compose end-to-end",
      status: "blocked",
      detail: "Waiting for Docker on this machine or a Docker-capable host."
    },
    {
      label: "Connect first real delivery provider",
      status: "blocked",
      detail: "Needs cloud account, sender approval, SMS signature, or email credentials."
    }
  ];
  const approvalRequests: AutomationStatusResponse["approvalRequests"] = [
    {
      id: "approval_docker_host",
      title: "Choose Docker-capable verification environment",
      priority: "medium",
      reason: "Postgres, Redis, and MinIO end-to-end smoke tests cannot run on this machine until Docker is available.",
      blockedAction: "Run Docker Compose end-to-end verification for API, Database, and Storage flows."
    },
    {
      id: "approval_delivery_provider",
      title: "Choose first real notification provider",
      priority: "high",
      reason: "Auth password reset and email verification can send signed webhooks, but first-party email or SMS delivery needs provider credentials and sender approval.",
      blockedAction: "Connect Aliyun, Tencent Cloud, private SMTP, or customer notification gateway for production delivery."
    },
    {
      id: "approval_public_positioning",
      title: "Confirm public launch positioning",
      priority: "low",
      reason: "Docs and growth plans can be drafted locally, but public claims and pricing should match the founder's strategy.",
      blockedAction: "Publish landing copy, pricing promises, and launch materials."
    }
  ];
  const capabilities: AutomationStatusResponse["capabilities"] = [
    {
      id: "cap_local_code",
      label: "Local code implementation",
      status: "available",
      detail: "AI staff can edit code, add tests, run local checks, and commit scoped changes."
    },
    {
      id: "cap_docs_ops",
      label: "Documentation and operations planning",
      status: "available",
      detail: "AI staff can update handover, verification logs, release notes, pricing drafts, and operating plans."
    },
    {
      id: "cap_dashboard_iteration",
      label: "Dashboard and SDK iteration",
      status: "available",
      detail: "AI staff can improve local UI, shared types, and SDK ergonomics without external services."
    },
    {
      id: "cap_cloud_setup",
      label: "Cloud service setup",
      status: "needs-approval",
      detail: "Cloud accounts, paid services, domains, ICP, SMS, email sender, and production secrets need founder approval."
    },
    {
      id: "cap_e2e_docker",
      label: "Docker end-to-end verification",
      status: "blocked",
      detail: "This machine needs Docker before Postgres, Redis, and MinIO integration tests can run locally."
    }
  ];
  const recentRuns: AutomationStatusResponse["recentRuns"] = [
    {
      id: "run_2026_05_20_landing_page_polish",
      completedAt: "2026-05-20T08:55:00.000Z",
      summary: "Redesigned the landing page with a polished developer-platform visual system, sidebar launch queue, command-style launch readiness proof, and Build/Automate/Deliver/Launch capability cards.",
      commit: "3a4a5a2 feat: redesign landing page polish",
      verification: "dashboard typecheck and build passed; browser verified hero, primary actions, command proof, four platform capability cards, sidebar launch queue, and quickstart section render"
    },
    {
      id: "run_2026_05_19_developer_platform_hero",
      completedAt: "2026-05-19T12:35:00.000Z",
      summary: "Added a developer-platform homepage hero inspired by GitHub's trust-building structure, with China-market positioning, primary actions, and live launch readiness proof.",
      commit: "c8c8e21 feat: add developer platform hero",
      verification: "dashboard typecheck and build passed; browser verified platform hero, primary actions, launch readiness proof labels, latest automation status, and active navigation render"
    },
    {
      id: "run_2026_05_19_may_21_release_candidate_verification",
      completedAt: "2026-05-19T12:10:00.000Z",
      summary: "Ran May 21 release candidate verification and documented passed checks, skipped checks, deployment blockers, required production inputs, founder gates, and launch recommendation.",
      commit: "ed3371c docs: add may 21 release candidate verification",
      verification: "workspace typecheck, build, tests, runtime status smoke, deployment-check tests, API endpoint, and Dashboard endpoint passed; Postgres-backed smoke checks skipped; production deployment check blocked on required credentials and approvals"
    },
    {
      id: "run_2026_05_19_may_21_founder_launch_checklist",
      completedAt: "2026-05-19T11:40:00.000Z",
      summary: "Added a May 21 founder launch checklist for launch decisions, accounts, credentials, legal, compliance, payment, verification, and go/no-go rules.",
      commit: "820cc3c docs: add may 21 founder launch checklist",
      verification: "documentation checklist created for founder decisions, domain, ICP, cloud accounts, provider credentials, pricing, legal wording, payment path, production verification, and launch approval"
    },
    {
      id: "run_2026_05_19_first_deal_contract_payment_checklist",
      completedAt: "2026-05-19T11:25:00.000Z",
      summary: "Added a first deal contract and payment checklist for legal terms, invoice flow, payment trigger, delivery promises, and founder approval.",
      commit: "e08c4e9 feat: add first deal contract payment checklist",
      verification: "dashboard typecheck and build passed; diff whitespace check passed; browser verified contract payment checklist copy action, five checklist sections, first deal proposal, sales demo script, and first customer pilot SOP render"
    },
    {
      id: "run_2026_05_19_first_deal_pilot_proposal_package",
      completedAt: "2026-05-19T10:55:00.000Z",
      summary: "Added a first deal pilot proposal package for scope, success metrics, timeline, responsibilities, price anchor, and founder approval.",
      commit: "0709bac feat: add first deal pilot proposal package",
      verification: "dashboard typecheck and build passed; diff whitespace check passed; browser verified first deal pilot proposal copy action, five proposal sections, sales demo script, first customer pilot SOP, and commercial launch checklist render"
    },
    {
      id: "run_2026_05_19_sales_demo_script_package",
      completedAt: "2026-05-19T10:25:00.000Z",
      summary: "Added a sales demo script package for opening talk, China-market positioning, live demo path, objection handling, and next-step close.",
      commit: "e58aa04 feat: add sales demo script package",
      verification: "dashboard typecheck and build passed; diff whitespace check passed; browser verified sales demo script package copy action, five script stages, first customer pilot SOP, commercial launch checklist, and churn warning rules render"
    },
    {
      id: "run_2026_05_19_first_customer_pilot_sop",
      completedAt: "2026-05-19T09:55:00.000Z",
      summary: "Added a first customer pilot SOP for lead intake, qualification, demo, paid pilot setup, weekly review, acceptance, and conversion.",
      commit: "a54c4e8 feat: add first customer pilot sop",
      verification: "dashboard typecheck and build passed; diff whitespace check passed; browser verified first customer pilot SOP copy action, five SOP steps, commercial launch checklist, churn warning rules, and recovery plan render"
    },
    {
      id: "run_2026_05_19_commercial_launch_checklist",
      completedAt: "2026-05-19T09:25:00.000Z",
      summary: "Added a commercial launch internal checklist for product readiness, production verification, support operations, sales assets, and founder approvals.",
      commit: "f84ae9e feat: add commercial launch checklist",
      verification: "dashboard typecheck and build passed; diff whitespace check passed; browser verified commercial launch checklist copy action, five checklist items, churn warning rules, recovery plan, and renewal risk brief render"
    },
    {
      id: "run_2026_05_18_demo_customer_churn_warning_rules",
      completedAt: "2026-05-18T16:25:00.000Z",
      summary: "Added customer churn warning rules for usage, support, stakeholder engagement, value proof, and commercial risk signals.",
      commit: "3dc6315 feat: add customer churn warning rules",
      verification: "dashboard typecheck and build passed; diff whitespace check passed; browser verified customer churn warning rules copy action, four warning items, recovery plan, renewal risk brief, and expansion brief render"
    },
    {
      id: "run_2026_05_18_demo_customer_success_recovery_plan",
      completedAt: "2026-05-18T15:55:00.000Z",
      summary: "Added a customer success recovery plan for usage recovery, support closure, value proof, executive outreach, and renewal protection.",
      commit: "18dc7cd feat: add customer success recovery plan",
      verification: "dashboard typecheck and build passed; diff whitespace check passed; browser verified customer success recovery plan copy action, four recovery items, renewal risk brief, expansion brief, and monthly review render"
    },
    {
      id: "run_2026_05_18_demo_customer_success_renewal_risk_brief",
      completedAt: "2026-05-18T15:25:00.000Z",
      summary: "Added a customer success renewal risk brief for declining usage, support gaps, weak value proof, budget risk, and recovery actions.",
      commit: "325db85 feat: add customer success renewal risk brief",
      verification: "dashboard typecheck and build passed; diff whitespace check passed; browser verified customer success renewal risk brief copy action, four risk items, expansion brief, monthly review, and handoff render"
    },
    {
      id: "run_2026_05_18_demo_customer_success_expansion_brief",
      completedAt: "2026-05-18T14:55:00.000Z",
      summary: "Added a customer success expansion brief for new scenarios, more users, private deployment needs, commercial timing, and founder follow-up.",
      commit: "4c85e5c feat: add customer success expansion brief",
      verification: "dashboard typecheck and build passed; diff whitespace check passed; browser verified customer success expansion brief copy action, four expansion items, monthly review, handoff, and conversion recommendation render"
    },
    {
      id: "run_2026_05_18_demo_customer_success_monthly_review",
      completedAt: "2026-05-18T14:25:00.000Z",
      summary: "Added a customer success monthly review for usage, value delivered, support quality, risks, and expansion opportunities.",
      commit: "2d008d4 feat: add customer success monthly review",
      verification: "dashboard typecheck and build passed; diff whitespace check passed; browser verified customer success monthly review copy action, four review items, handoff, conversion recommendation, and acceptance checklist render"
    },
    {
      id: "run_2026_05_18_demo_paid_pilot_customer_success_handoff",
      completedAt: "2026-05-18T13:55:00.000Z",
      summary: "Added a paid pilot customer success handoff package for owners, support cadence, metrics, and open risks.",
      commit: "cb77b44 feat: add demo paid pilot success handoff",
      verification: "dashboard typecheck and build passed; diff whitespace check passed; browser verified paid pilot customer success handoff copy action, four handoff items, conversion recommendation, acceptance checklist, and risk report render"
    },
    {
      id: "run_2026_05_18_demo_paid_pilot_conversion_recommendation",
      completedAt: "2026-05-18T13:25:00.000Z",
      summary: "Added a paid pilot conversion recommendation for expansion, renewal, private deployment, or risk recovery paths.",
      commit: "f73404f feat: add demo paid pilot conversion recommendation",
      verification: "dashboard typecheck and build passed; diff whitespace check passed; browser verified paid pilot conversion recommendation copy action, four conversion paths, acceptance checklist, risk report, and weekly review render"
    },
    {
      id: "run_2026_05_18_demo_paid_pilot_acceptance_checklist",
      completedAt: "2026-05-18T12:55:00.000Z",
      summary: "Added a paid pilot acceptance prep checklist for evidence, metrics, sign-off, risks, and conversion next steps.",
      commit: "e0541b8 feat: add demo paid pilot acceptance checklist",
      verification: "dashboard typecheck and build passed; diff whitespace check passed; browser verified paid pilot acceptance checklist copy action, four checklist items, risk report, weekly review, and kickoff recap render"
    },
    {
      id: "run_2026_05_18_demo_paid_pilot_risk_escalation_report",
      completedAt: "2026-05-18T12:25:00.000Z",
      summary: "Added a paid pilot risk escalation weekly report for blocked items, impact, owner decisions, and recovery actions.",
      commit: "e7b7ec7 feat: add demo paid pilot risk escalation report",
      verification: "dashboard typecheck and build passed; diff whitespace check passed; browser verified paid pilot risk escalation report copy action, four report items, weekly review, kickoff recap, and kickoff agenda render"
    },
    {
      id: "run_2026_05_18_demo_paid_pilot_weekly_review",
      completedAt: "2026-05-18T11:55:00.000Z",
      summary: "Added a paid pilot weekly review template for progress, blockers, metrics, owner actions, and customer confidence.",
      commit: "d997d9c feat: add demo paid pilot weekly review",
      verification: "dashboard typecheck and build passed; diff whitespace check passed; browser verified paid pilot weekly review copy action, four review items, kickoff recap, kickoff agenda, and customer message render"
    },
    {
      id: "run_2026_05_18_demo_paid_pilot_kickoff_recap",
      completedAt: "2026-05-18T11:25:00.000Z",
      summary: "Added a paid pilot kickoff recap for locked scope, owners, timeline, metrics, risks, and next checkpoints.",
      commit: "fd63ec7 feat: add demo paid pilot kickoff recap",
      verification: "dashboard typecheck and build passed; diff whitespace check passed; browser verified paid pilot kickoff recap copy action, four recap items, kickoff agenda, customer message, and approval checklist render"
    },
    {
      id: "run_2026_05_18_demo_paid_pilot_kickoff_agenda",
      completedAt: "2026-05-18T10:55:00.000Z",
      summary: "Added a paid pilot kickoff agenda for attendees, scope lock, timeline, metrics, and checkpoints.",
      commit: "9bdb41c feat: add demo paid pilot kickoff agenda",
      verification: "dashboard typecheck and build passed; diff whitespace check passed; browser verified paid pilot kickoff agenda copy action, four agenda items, customer message, approval checklist, and offer brief render"
    },
    {
      id: "run_2026_05_18_demo_paid_pilot_customer_message",
      completedAt: "2026-05-18T10:25:00.000Z",
      summary: "Added a customer-facing paid pilot message for approved scope, terms, next steps, and decision request.",
      commit: "7921b26 feat: add demo paid pilot customer message",
      verification: "dashboard typecheck and build passed; diff whitespace check passed; browser verified paid pilot customer message copy action, preview, approval checklist, offer brief, and expansion recommendation render"
    },
    {
      id: "run_2026_05_18_demo_paid_pilot_approval_checklist",
      completedAt: "2026-05-18T09:55:00.000Z",
      summary: "Added a paid pilot approval checklist for scope, pricing, terms, and delivery promises.",
      commit: "7099022 feat: add demo paid pilot approval checklist",
      verification: "dashboard typecheck and build passed; diff whitespace check passed; browser verified paid pilot approval checklist copy action, four approval items, offer brief, expansion recommendation, and scorecard render"
    },
    {
      id: "run_2026_05_18_demo_paid_pilot_offer_brief",
      completedAt: "2026-05-18T09:25:00.000Z",
      summary: "Added a paid pilot offer brief covering scope, price boundary, success terms, delivery owner, and approval gates.",
      commit: "67ea6ae feat: add demo paid pilot offer brief",
      verification: "dashboard typecheck and build passed; diff whitespace check passed; browser verified paid pilot offer brief copy action, four offer sections, expansion recommendation, pilot success scorecard, and launch checklist render"
    },
    {
      id: "run_2026_05_18_demo_pilot_expansion_recommendation",
      completedAt: "2026-05-18T08:55:00.000Z",
      summary: "Added pilot expansion recommendations for usage expansion, paid pilot, private deployment planning, or continued observation.",
      commit: "0fe43c0 feat: add demo pilot expansion recommendation",
      verification: "dashboard typecheck and build passed; diff whitespace check passed; browser verified pilot expansion recommendation copy action, four expansion paths, pilot success scorecard, launch checklist, and readiness summary render"
    },
    {
      id: "run_2026_05_18_demo_pilot_success_scorecard",
      completedAt: "2026-05-18T08:25:00.000Z",
      summary: "Added a pilot success scorecard for business, reliability, support, and customer confidence signals.",
      commit: "4b7ed7e feat: add demo pilot success scorecard",
      verification: "dashboard typecheck and build passed; diff whitespace check passed; browser verified pilot success scorecard copy action, four scorecard signals, pilot launch checklist, readiness summary, and escalation owner briefing render"
    },
    {
      id: "run_2026_05_18_demo_pilot_launch_checklist",
      completedAt: "2026-05-18T07:55:00.000Z",
      summary: "Added a pilot launch checklist for scope, success metrics, owner cadence, and rollback criteria.",
      commit: "0e3d237 feat: add demo pilot launch checklist",
      verification: "dashboard typecheck and build passed; diff whitespace check passed; browser verified pilot launch checklist copy action, four launch items, pilot readiness summary, escalation owner briefing, and risk escalation render"
    },
    {
      id: "run_2026_05_18_demo_customer_pilot_readiness_summary",
      completedAt: "2026-05-18T07:25:00.000Z",
      summary: "Added a customer pilot readiness summary for pilot, private deployment prep, validation, or pause decisions.",
      commit: "cd5d8ed feat: add demo customer pilot readiness summary",
      verification: "dashboard typecheck and build passed; diff whitespace check passed; browser verified pilot readiness summary copy action, four readiness paths, escalation owner briefing, and risk escalation render"
    },
    {
      id: "run_2026_05_18_demo_escalation_owner_briefing",
      completedAt: "2026-05-18T06:55:00.000Z",
      summary: "Added escalation owner briefings for founder, customer IT, delivery, and sales owners.",
      commit: "19a5bcd feat: add demo escalation owner briefing",
      verification: "dashboard typecheck and build passed; diff whitespace check passed; browser verified escalation owner briefing copy action, four owner briefings, risk escalation, follow-up tracker, and decision log render"
    },
    {
      id: "run_2026_05_18_demo_follow_up_risk_escalation",
      completedAt: "2026-05-18T06:25:00.000Z",
      summary: "Added follow-up risk escalation for overdue, blocked, or approval-gated validation actions.",
      commit: "8938b9c feat: add demo follow-up risk escalation",
      verification: "dashboard typecheck and build passed; diff whitespace check passed; browser verified risk escalation copy action, four escalation items, follow-up tracker, decision log, and owner matrix render"
    },
    {
      id: "run_2026_05_18_demo_validation_follow_up_tracker",
      completedAt: "2026-05-18T05:55:00.000Z",
      summary: "Added a post-validation follow-up tracker for owners, due timing, and customer next actions.",
      commit: "78c9f8d feat: add demo validation follow-up tracker",
      verification: "dashboard typecheck and build passed; diff whitespace check passed; browser verified follow-up tracker copy action, four follow-up items, decision log, owner matrix, and prep checklist render"
    },
    {
      id: "run_2026_05_18_demo_validation_decision_log",
      completedAt: "2026-05-18T05:25:00.000Z",
      summary: "Added a customer validation decision log for approvals, blockers, and post-meeting actions.",
      commit: "c052754 feat: add demo validation decision log",
      verification: "dashboard typecheck and build passed; diff whitespace check passed; browser verified validation decision log copy action, four decision items, owner matrix, prep checklist, and invite render"
    },
    {
      id: "run_2026_05_18_demo_validation_owner_matrix",
      completedAt: "2026-05-18T04:55:00.000Z",
      summary: "Added a validation owner matrix for the next customer validation meeting.",
      commit: "c5bcb19 feat: add demo validation owner matrix",
      verification: "dashboard typecheck and build passed; diff whitespace check passed; browser verified validation owner matrix copy action, four owner items, prep checklist, invite, and agenda render"
    },
    {
      id: "run_2026_05_18_demo_next_meeting_prep_checklist",
      completedAt: "2026-05-18T04:25:00.000Z",
      summary: "Added a next meeting prep checklist and copy action for customer validation meetings.",
      commit: "d20f68d feat: add demo next meeting prep checklist",
      verification: "dashboard typecheck and build passed; diff whitespace check passed; browser verified next meeting prep checklist copy action, four prep items, invite, agenda, and approval cards render"
    },
    {
      id: "run_2026_05_18_demo_next_meeting_invite_draft",
      completedAt: "2026-05-18T03:55:00.000Z",
      summary: "Added a copyable customer invite draft for the next end-to-end validation meeting.",
      commit: "af26675 feat: add demo next meeting invite draft",
      verification: "api and dashboard typecheck passed; focused tests passed; dashboard build passed; diff whitespace check passed; API status returned 200; browser verified next meeting invite copy action, agenda items, approval cards, and recap buttons render"
    },
    {
      id: "run_2026_05_18_demo_next_meeting_agenda",
      completedAt: "2026-05-18T03:25:00.000Z",
      summary: "Added a next customer meeting agenda based on recap, approvals, and validation blockers.",
      commit: "3652a8a feat: add demo next meeting agenda",
      verification: "api and dashboard typecheck passed; focused tests passed; dashboard build passed; diff whitespace check passed; API status returned 200; browser verified next meeting agenda copy action, four agenda items, approval cards, and recap buttons render"
    },
    {
      id: "run_2026_05_18_demo_approval_handoff_export",
      completedAt: "2026-05-18T02:55:00.000Z",
      summary: "Added a standalone copy action for the post-demo approval handoff summary.",
      commit: "8197aaf feat: add demo approval handoff export",
      verification: "api and dashboard typecheck passed; focused tests passed; dashboard build passed; diff whitespace check passed; API status returned 200; browser verified approval handoff copy action, three approval cards, recap buttons, checklist items, and debrief buttons render"
    },
    {
      id: "run_2026_05_18_demo_approval_handoff_summary",
      completedAt: "2026-05-18T02:25:00.000Z",
      summary: "Added an approval handoff summary for founder, cloud/environment, and customer-side confirmations after demos.",
      commit: "0e0f0d7 feat: add demo approval handoff summary",
      verification: "api and dashboard typecheck passed; focused tests passed; dashboard build passed; diff whitespace check passed; API status returned 200; browser verified three approval handoff cards, recap buttons, and checklist items render"
    },
    {
      id: "run_2026_05_18_demo_recap_checklist_export",
      completedAt: "2026-05-18T01:55:00.000Z",
      summary: "Added a standalone copy action for the customer recap send-before-review checklist.",
      commit: "e8b3c55 feat: add demo recap checklist export",
      verification: "api and dashboard typecheck passed; focused tests passed; dashboard build passed; diff whitespace check passed; API status returned 200; browser verified customer recap and checklist copy buttons, four checklist items, and debrief buttons render"
    },
    {
      id: "run_2026_05_18_demo_recap_send_checklist",
      completedAt: "2026-05-18T01:25:00.000Z",
      summary: "Added a send-before-review checklist for customer-facing demo recap notes.",
      commit: "a9fd41c feat: add demo recap send checklist",
      verification: "api and dashboard typecheck passed; focused tests passed; dashboard build passed; diff whitespace check passed; API status returned 200; browser verified four recap send checklist items, enabled customer recap copy action, and debrief buttons render"
    },
    {
      id: "run_2026_05_18_demo_customer_recap_draft",
      completedAt: "2026-05-18T00:55:00.000Z",
      summary: "Added a customer-facing post-demo recap draft and copy action to the Dashboard AI Control console.",
      commit: "c3c10ba feat: add demo customer recap draft",
      verification: "api and dashboard typecheck passed; focused tests passed; dashboard build passed; diff whitespace check passed; API status returned 200; browser verified customer recap card, enabled copy action, debrief buttons, and owner routes render"
    },
    {
      id: "run_2026_05_18_demo_debrief_route_export",
      completedAt: "2026-05-18T00:25:00.000Z",
      summary: "Added a standalone Dashboard copy action for the post-demo owner routing note.",
      commit: "0acef21 feat: add demo debrief route export",
      verification: "api and dashboard typecheck passed; focused tests passed; dashboard build passed; diff whitespace check passed; API status returned 200; browser verified route export button, three owner routing cards, and enabled debrief copy actions render"
    },
    {
      id: "run_2026_05_17_demo_debrief_owner_routing",
      completedAt: "2026-05-17T23:55:00.000Z",
      summary: "Added Dashboard owner routing for the post-demo handoff package so operators can see which role receives each section.",
      commit: "62023bb feat: add demo debrief owner routing",
      verification: "api and dashboard typecheck passed; focused tests passed; dashboard build passed; diff whitespace check passed; API status returned 200; browser verified three owner routing cards and enabled copy actions render"
    },
    {
      id: "run_2026_05_17_demo_debrief_package_summary",
      completedAt: "2026-05-17T23:25:00.000Z",
      summary: "Added a compact Dashboard summary that explains what the post-demo export package contains, who should receive it, and when to use it.",
      commit: "66fd422 feat: add demo debrief package summary",
      verification: "api and dashboard typecheck passed; focused tests passed; dashboard build passed; diff whitespace check passed; API status returned 200; browser verified three debrief package summary items and enabled copy actions render"
    },
    {
      id: "run_2026_05_17_demo_debrief_export_package",
      completedAt: "2026-05-17T22:55:00.000Z",
      summary: "Added a Dashboard copy action that bundles demo talking points, follow-up actions, and debrief prompts.",
      commit: "f1ffce0 feat: add demo debrief export package",
      verification: "api and dashboard typecheck passed; focused tests passed; dashboard build passed; diff whitespace check passed; API status returned 200; browser verified debrief template and debrief package copy actions render"
    },
    {
      id: "run_2026_05_17_demo_debrief_template",
      completedAt: "2026-05-17T22:25:00.000Z",
      summary: "Added a copyable post-demo debrief template for customer notes, decisions, and commitments.",
      commit: "f6b06b1 feat: add demo debrief template",
      verification: "workspace typecheck passed; focused tests passed; dashboard build passed; diff whitespace check passed; API status returned 200; browser verified debrief template sections and copy action render"
    },
    {
      id: "run_2026_05_17_demo_follow_up_actions",
      completedAt: "2026-05-17T21:55:00.000Z",
      summary: "Added copyable post-demo follow-up actions based on demo risks and prep status.",
      commit: "6de3fc0 feat: add demo follow-up actions",
      verification: "workspace typecheck passed; focused tests passed; dashboard build passed; diff whitespace check passed; API status returned 200; browser verified follow-up action card and copy action render"
    },
    {
      id: "run_2026_05_17_demo_downgrade_talking_points",
      completedAt: "2026-05-17T21:25:00.000Z",
      summary: "Added customer-facing demo downgrade talking points and a Dashboard copy action.",
      commit: "83cf83e feat: add demo downgrade talking points",
      verification: "workspace typecheck passed; focused tests passed; dashboard build passed; diff whitespace check passed; API status returned 200; browser verified talking points and copy action render"
    },
    {
      id: "run_2026_05_17_demo_prep_risk_explanation",
      completedAt: "2026-05-17T20:55:00.000Z",
      summary: "Added plain-language demo prep risk explanation and downgrade guidance to AI Control.",
      commit: "e2f797a feat: add demo prep risk explanation",
      verification: "workspace typecheck passed; focused tests passed; dashboard build passed; diff whitespace check passed; API status returned 200; browser verified high-risk explanation, downgrade path, and approval boundary render"
    },
    {
      id: "run_2026_05_17_demo_prep_executive_summary",
      completedAt: "2026-05-17T20:25:00.000Z",
      summary: "Added a non-technical demo prep executive summary to automation status and Dashboard AI Control.",
      commit: "051311e feat: add demo prep executive summary",
      verification: "workspace typecheck passed; focused tests passed; dashboard build passed; diff whitespace check passed; API status returned 200; browser verified the executive summary card and copy action render"
    },
    {
      id: "run_2026_05_17_grouped_demo_prep_export",
      completedAt: "2026-05-17T19:55:00.000Z",
      summary: "Added a Dashboard action to copy demo prep checklist items grouped by responsible AI staff role.",
      commit: "aa4b669 feat: add grouped demo prep export",
      verification: "api and dashboard typecheck passed; focused tests passed; dashboard build passed; diff whitespace check passed; API status returned 200; browser verified grouped export action renders and remains enabled under Product Operator filtering"
    },
    {
      id: "run_2026_05_17_plain_language_backup_handover",
      completedAt: "2026-05-17T19:25:00.000Z",
      summary: "Added plain-language Chinese handover and source backup guides, then generated a local non-secret source backup archive.",
      commit: "739a53f docs: add plain language backup handover",
      verification: "diff whitespace check passed; backup archive created under D:\\代码\\LingBase-backups; archive inspection found no .env, deployment.env, .git, node_modules, or .codex-logs entries"
    },
    {
      id: "run_2026_05_17_demo_prep_owner_filters",
      completedAt: "2026-05-17T18:55:00.000Z",
      summary: "Added responsible AI staff role filters to the Dashboard demo prep checklist.",
      commit: "a4f65c1 feat: add demo prep owner filters",
      verification: "api and dashboard typecheck passed; focused tests passed; dashboard build passed; diff whitespace check passed; API status returned 200; browser verified Product Operator filtering keeps only the matching demo prep item"
    },
    {
      id: "run_2026_05_17_demo_prep_owner_hints",
      completedAt: "2026-05-17T18:25:00.000Z",
      summary: "Added responsible AI staff role hints to demo prep checklist items and handoff exports.",
      commit: "ee26317 feat: add demo prep owner hints",
      verification: "workspace typecheck passed; focused tests passed; dashboard build passed; diff whitespace check passed; API status returned 200; browser verified Engineering Lead, Product Operator, and Reliability Operator owner hints render"
    },
    {
      id: "run_2026_05_17_filtered_demo_prep_export",
      completedAt: "2026-05-17T17:55:00.000Z",
      summary: "Added a filtered demo prep checklist export action to Dashboard AI Control.",
      commit: "9f90f9a feat: add filtered demo prep export",
      verification: "api and dashboard typecheck passed; focused tests passed; dashboard build passed; diff whitespace check passed; API status returned 200; browser verified the current filtered checklist export action renders"
    },
    {
      id: "run_2026_05_17_demo_prep_state_filters",
      completedAt: "2026-05-17T17:25:00.000Z",
      summary: "Added local state filters for the Dashboard AI Control demo prep checklist.",
      commit: "0bb11e6 feat: add demo prep state filters",
      verification: "dashboard typecheck and build passed; diff whitespace check passed; API status returned 200; browser verified all, pending, recheck, and ready checklist counts plus recheck filtering"
    },
    {
      id: "run_2026_05_17_demo_prep_completion_states",
      completedAt: "2026-05-17T16:55:00.000Z",
      summary: "Added pending, recheck, and ready states to demo prep checklist items.",
      commit: "03520d0 feat: add demo prep completion states",
      verification: "api and dashboard typecheck passed; focused tests passed; dashboard build passed; diff whitespace check passed; API status returned 200; browser verified pending and recheck states render"
    },
    {
      id: "run_2026_05_17_demo_prep_checklist",
      completedAt: "2026-05-17T16:25:00.000Z",
      summary: "Added a prioritized demo prep checklist to automation status and Dashboard AI Control.",
      commit: "875b594 feat: add demo prep checklist",
      verification: "api and dashboard typecheck passed; focused tests passed; dashboard build passed; diff whitespace check passed; API status returned 200; browser verified the prioritized checklist and copy action render"
    },
    {
      id: "run_2026_05_17_demo_readiness_recovery_priority",
      completedAt: "2026-05-17T15:55:00.000Z",
      summary: "Added high, medium, and low priority metadata to demo readiness recovery actions and sorted the Dashboard checks by priority.",
      commit: "d41e441 feat: add demo readiness recovery priority",
      verification: "api and dashboard typecheck passed; focused tests passed; dashboard build passed; diff whitespace check passed; API status returned 200; browser verified high, medium, and low recovery priority order"
    },
    {
      id: "run_2026_05_17_localized_demo_readiness_recovery",
      completedAt: "2026-05-17T15:25:00.000Z",
      summary: "Localized demo readiness titles, summaries, recovery labels, and handoff copy for China-market operators.",
      commit: "27130be feat: localize demo readiness recovery copy",
      verification: "api and dashboard typecheck passed; focused tests passed; dashboard build passed; diff whitespace check passed; API status returned 200; browser verified localized recovery labels render"
    },
    {
      id: "run_2026_05_17_demo_readiness_recovery_actions",
      completedAt: "2026-05-17T14:55:00.000Z",
      summary: "Added copyable recovery actions and runbook hints to demo readiness checks.",
      commit: "3d7fb39 feat: add demo readiness recovery actions",
      verification: "api and dashboard typecheck passed; focused tests passed; dashboard build passed; diff whitespace check passed; API status returned 200; browser verified blocked readiness recovery action renders"
    },
    {
      id: "run_2026_05_17_demo_readiness_focus_filters",
      completedAt: "2026-05-17T14:25:00.000Z",
      summary: "Added local focus filters to the Dashboard AI Control demo readiness card.",
      commit: "9fad63a feat: add demo readiness focus filters",
      verification: "dashboard typecheck and build passed; diff whitespace check passed; browser verified all, blocked, warning, and ready counts plus blocked filtering"
    },
    {
      id: "run_2026_05_17_demo_readiness_history",
      completedAt: "2026-05-17T13:55:00.000Z",
      summary: "Added recent demo readiness history to automation status and Dashboard AI Control.",
      commit: "8b67f44 feat: add demo readiness history",
      verification: "api and dashboard typecheck passed; focused tests passed; dashboard build passed; diff whitespace check passed; API status returned 200; browser verified five readiness history rows render"
    },
    {
      id: "run_2026_05_17_demo_readiness_handoff_export",
      completedAt: "2026-05-17T13:25:00.000Z",
      summary: "Added a one-click demo readiness handoff export action to Dashboard AI Control.",
      commit: "3645f92 feat: add demo readiness handoff export",
      verification: "dashboard typecheck and build passed; diff whitespace check passed; browser verified the demo readiness handoff button renders"
    },
    {
      id: "run_2026_05_17_demo_readiness_snapshot",
      completedAt: "2026-05-17T12:55:00.000Z",
      summary: "Added a demo readiness snapshot to automation status and Dashboard AI Control with local readiness checks, warnings, and blockers.",
      commit: "1420cc8 feat: add demo readiness snapshot",
      verification: "api and dashboard typecheck passed; focused tests passed; dashboard build passed; diff whitespace check passed; API status returned 200; browser verified the demo readiness card renders"
    },
    {
      id: "run_2026_05_17_smoke_remediation_guidance",
      completedAt: "2026-05-17T12:20:00.000Z",
      summary: "Added structured smoke remediation guidance to the API, Dashboard AI Control, shared types, tests, and smoke runbooks.",
      commit: "6b65a0b feat: add smoke remediation guidance",
      verification: "api and dashboard typecheck passed; focused tests passed; dashboard build passed; diff whitespace check passed; browser verified skipped smoke remediation guidance renders"
    },
    {
      id: "run_2026_05_17_smoke_runbook_actions",
      completedAt: "2026-05-17T11:35:00.000Z",
      summary: "Added smoke check runbook and handoff summary actions to Dashboard AI Control cards.",
      commit: "6408f2a feat: add smoke check runbook actions",
      verification: "dashboard typecheck and build passed; diff whitespace check passed; browser verified runbook and handoff action buttons render for both smoke checks"
    },
    {
      id: "run_2026_05_17_dashboard_smoke_filters",
      completedAt: "2026-05-17T11:10:00.000Z",
      summary: "Added AI Control smoke check filters for all, passed, skipped, failed, and blocked outcomes.",
      commit: "accb721 feat: add smoke check filters",
      verification: "dashboard typecheck and build passed; diff whitespace check passed; browser verified all, passed, skipped, and empty failed filter states"
    },
    {
      id: "run_2026_05_17_smoke_check_history",
      completedAt: "2026-05-17T10:45:00.000Z",
      summary: "Added recent smoke check history to result files, automation status, SDK tests, and Dashboard AI Control.",
      commit: "c274578 feat: add smoke check result history",
      verification: "smoke scripts, repeated runtime/template smoke runs, typecheck, focused tests, build, API history readback, and browser AI Control history verification passed"
    },
    {
      id: "run_2026_05_17_runtime_status_smoke",
      completedAt: "2026-05-17T10:15:00.000Z",
      summary: "Added a lightweight runtime status smoke check for API health, runtime warnings, automation status, and pre-demo AI Control verification.",
      commit: "68faf26 feat: add runtime status smoke check",
      verification: "script syntax checks, runtime smoke, template smoke, typecheck, focused tests, build, API readback, Dashboard 200, and browser AI Control verification passed"
    },
    {
      id: "run_2026_05_17_smoke_check_results",
      completedAt: "2026-05-17T09:40:00.000Z",
      summary: "Recorded template smoke check outcomes in a non-secret handover file and surfaced the latest result in AI Control.",
      commit: "ec91351 feat: record smoke check results",
      verification: "script syntax check, template smoke skip recording, typecheck, focused tests, build, API status readback, Dashboard 200, and browser AI Control result verification passed"
    },
    {
      id: "run_2026_05_17_ai_control_smoke_checks",
      completedAt: "2026-05-17T09:10:00.000Z",
      summary: "Exposed template preview smoke checks, command copy, pass criteria, manual steps, and runbook path in the Dashboard AI Control console.",
      commit: "68a5d8a feat: expose smoke checks in ai control",
      verification: "typecheck, focused tests, build, diff whitespace check, template smoke skip behavior, local API/Dashboard 200, and browser AI Control verification passed"
    },
    {
      id: "run_2026_05_16_template_row_preview_smoke_path",
      completedAt: "2026-05-16T11:00:00.000Z",
      summary: "Added a repeatable template row preview smoke command and operator runbook for generated template tables.",
      commit: "5ce8dc6 chore: add template row preview smoke path",
      verification: "script syntax check passed; template preview smoke skipped cleanly because Postgres is unavailable; typecheck and diff whitespace check passed"
    },
    {
      id: "run_2026_05_16_generic_table_row_preview",
      completedAt: "2026-05-16T10:30:00.000Z",
      summary: "Added a generic Database table row preview so generated template tables can show sample data directly in the Dashboard.",
      commit: "68f570c feat: add generic table row preview",
      verification: "dashboard typecheck and build passed; diff whitespace check passed; localhost Dashboard returned 200; browser preview confirmed Database row preview state"
    },
    {
      id: "run_2026_05_16_generated_template_table_guide",
      completedAt: "2026-05-16T10:00:00.000Z",
      summary: "Guided users from template creation to the generated Database table list with a highlighted first table.",
      commit: "5a44179 feat: guide users to generated template tables",
      verification: "dashboard typecheck and build passed; diff whitespace check passed; localhost Dashboard returned 200"
    },
    {
      id: "run_2026_05_16_copy_template_sdk_snippets",
      completedAt: "2026-05-16T09:30:00.000Z",
      summary: "Added one-click copy action for template SDK handoff snippets in the Dashboard.",
      commit: "030c42b feat: add copy action for template sdk snippets",
      verification: "dashboard typecheck and build passed; diff whitespace check passed; localhost Dashboard returned 200; browser preview confirmed copy button and copied notice"
    },
    {
      id: "run_2026_05_16_template_sdk_handoff",
      completedAt: "2026-05-16T09:00:00.000Z",
      summary: "Added template-specific SDK handoff examples to the Dashboard and template walkthrough docs.",
      commit: "fb777bc feat: add template sdk handoff examples",
      verification: "dashboard typecheck and build passed; diff whitespace check passed; localhost Dashboard returned 200; browser preview confirmed SDK snippet copy"
    },
    {
      id: "run_2026_05_16_dashboard_template_walkthrough",
      completedAt: "2026-05-16T08:30:00.000Z",
      summary: "Exposed the customer template walkthrough directly in the Dashboard AI Builder panel.",
      commit: "eef7d66 feat: expose template walkthrough in dashboard",
      verification: "dashboard typecheck and build passed; diff whitespace check passed; localhost Dashboard returned 200; browser preview confirmed walkthrough copy"
    },
    {
      id: "run_2026_05_16_template_walkthrough_script",
      completedAt: "2026-05-16T08:00:00.000Z",
      summary: "Added a customer-facing China app template walkthrough from template selection to generated tables and SDK next steps.",
      commit: "413149c docs: add template walkthrough script",
      verification: "typecheck passed; diff whitespace check passed"
    },
    {
      id: "run_2026_05_16_template_use_case_cards",
      completedAt: "2026-05-16T07:30:00.000Z",
      summary: "Added buyer pain, demo story, and handover notes to China app template cards in the Dashboard.",
      commit: "99ecd45 feat: add template use case cards",
      verification: "dashboard typecheck and build passed; diff whitespace check passed; localhost Dashboard returned 200; browser preview confirmed template use-case copy"
    },
    {
      id: "run_2026_05_16_template_idempotency",
      completedAt: "2026-05-16T07:00:00.000Z",
      summary: "Made China app template creation idempotent so repeated customer demos skip existing tables and only seed empty tables.",
      commit: "cd31daf feat: make app templates idempotent",
      verification: "dashboard typecheck and build passed; diff whitespace check passed; localhost Dashboard returned 200"
    },
    {
      id: "run_2026_05_16_template_demo_flows",
      completedAt: "2026-05-16T06:30:00.000Z",
      summary: "Added customer-readable demo flows to China app templates in the Dashboard.",
      commit: "53d4e9b feat: add template demo flows",
      verification: "dashboard typecheck and build passed; diff whitespace check passed; localhost Dashboard returned 200; browser preview confirmed demo flow copy"
    },
    {
      id: "run_2026_05_16_china_template_seed_data",
      completedAt: "2026-05-16T06:00:00.000Z",
      summary: "Added seeded demo data for member, private commerce, ticketing, and knowledge-base app templates.",
      commit: "5e8cc04 feat: seed china app templates",
      verification: "dashboard typecheck and build passed; diff whitespace check passed; localhost Dashboard returned 200"
    },
    {
      id: "run_2026_05_16_runnable_app_templates",
      completedAt: "2026-05-16T05:30:00.000Z",
      summary: "Added executable Dashboard creation flow for China-market app template starter tables.",
      commit: "1a64e2e feat: add executable app templates",
      verification: "dashboard typecheck and build passed; local Dashboard preview passed"
    },
    {
      id: "run_2026_05_16_redis_auth_rate_limiting",
      completedAt: "2026-05-16T05:00:00.000Z",
      summary: "Added Redis-backed distributed Auth rate limiting with memory fallback for local development.",
      commit: "bc09b39 feat: add redis auth rate limiting",
      verification: "typecheck, deployment check tests, full tests, deployment check, build, smoke test, and diff whitespace check passed or skipped as expected"
    },
    {
      id: "run_2026_05_15_deployment_package_checksums",
      completedAt: "2026-05-15T12:00:00.000Z",
      summary: "Added SHA-256 checksum manifest generation for private deployment packages.",
      commit: "78c4ed8 feat: add deployment package checksums",
      verification: "deployment check tests passed including checksum manifest coverage; deployment check blocked as expected; typecheck, test, build passed; smoke skipped because API is not running"
    },
    {
      id: "run_2026_05_15_backup_manifest_generation",
      completedAt: "2026-05-15T11:30:00.000Z",
      summary: "Added non-secret backup manifest generation for private deployment packages.",
      commit: "aa25dc9 feat: add backup manifest generation",
      verification: "deployment check tests passed including backup manifest and full package directory coverage; deployment check blocked as expected; typecheck, test, build passed; smoke skipped because API is not running"
    },
    {
      id: "run_2026_05_15_auth_rate_limits",
      completedAt: "2026-05-15T11:00:00.000Z",
      summary: "Added configurable Auth email and refresh rate-limit settings for private deployments.",
      commit: "273090b feat: add configurable auth rate limits",
      verification: "API tests passed including configurable rate-limit coverage; deployment check tests passed; deployment check blocked as expected; typecheck, test, build passed; smoke skipped because API is not running"
    },
    {
      id: "run_2026_05_15_auth_webhook_retry",
      completedAt: "2026-05-15T10:30:00.000Z",
      summary: "Added bounded Auth webhook retry for transient customer notification gateway failures.",
      commit: "da634fd feat: add auth webhook retry",
      verification: "API tests passed including webhook retry coverage; deployment check tests passed; deployment check blocked as expected; typecheck, test, build passed; smoke skipped because API is not running"
    },
    {
      id: "run_2026_05_15_deployment_package_generator",
      completedAt: "2026-05-15T10:00:00.000Z",
      summary: "Added one-command private deployment package generation for non-secret handover artifacts.",
      commit: "3defd48 feat: add deployment package generator",
      verification: "deployment check tests passed including full package directory coverage; deployment check blocked as expected; typecheck, test, build passed; smoke skipped because API is not running"
    },
    {
      id: "run_2026_05_15_deployment_package_manifest",
      completedAt: "2026-05-15T09:30:00.000Z",
      summary: "Added non-secret private deployment package manifest generation.",
      commit: "8e64f3b feat: add deployment package manifest",
      verification: "deployment check tests passed including package manifest coverage; deployment check blocked as expected; typecheck, test, build passed; smoke skipped because API is not running"
    },
    {
      id: "run_2026_05_15_deployment_acceptance_checklist",
      completedAt: "2026-05-15T09:00:00.000Z",
      summary: "Added customer-facing private deployment acceptance checklist generation.",
      commit: "6592a2d feat: add deployment acceptance checklist",
      verification: "deployment check tests passed including acceptance checklist coverage; deployment check blocked as expected; typecheck, test, build passed; smoke skipped because API is not running"
    },
    {
      id: "run_2026_05_14_deployment_handover_report",
      completedAt: "2026-05-14T14:10:00.000Z",
      summary: "Added readable private deployment handover report generation for customers and implementers.",
      commit: "7ccf369 feat: add deployment handover report",
      verification: "deployment check tests passed including readable handover report coverage; deployment check blocked as expected; typecheck, test, build passed; smoke skipped because API is not running"
    },
    {
      id: "run_2026_05_14_deployment_handover_manifest",
      completedAt: "2026-05-14T13:40:00.000Z",
      summary: "Added non-secret deployment handover manifest generation for private pilots.",
      commit: "5fc39a7 feat: add deployment handover manifest",
      verification: "deployment check tests passed including handover manifest coverage; deployment check blocked as expected; typecheck, test, build passed; smoke skipped because API is not running"
    },
    {
      id: "run_2026_05_14_deployment_env_template",
      completedAt: "2026-05-14T13:10:00.000Z",
      summary: "Added safe private deployment env template generation for customer handover.",
      commit: "c84294f feat: add deployment env template generation",
      verification: "deployment check tests passed including template coverage; deployment check blocked as expected; typecheck, test, build passed; smoke skipped because API is not running"
    },
    {
      id: "run_2026_05_14_env_file_deployment_check",
      completedAt: "2026-05-14T12:31:31.688Z",
      summary: "Added env-file support so private deployment checks can read local config files without printing secrets.",
      commit: "14bbfdb feat: add deployment env file check",
      verification: "deployment check tests passed including env-file coverage; deployment check blocked as expected; typecheck, test, build passed; smoke skipped because API is not running"
    },
    {
      id: "run_2026_05_14_deployment_check_json",
      completedAt: "2026-05-14T12:31:31.688Z",
      summary: "Added JSON output and script tests for private deployment readiness checks.",
      commit: "24bdcd7 feat: add deployment check json output",
      verification: "deployment check tests passed; deployment check blocked as expected; typecheck, test, build passed; smoke skipped because API is not running"
    },
    {
      id: "run_2026_05_14_deployment_environment_check",
      completedAt: "2026-05-14T12:31:31.688Z",
      summary: "Added private deployment environment checker for required and recommended configuration.",
      commit: "25a0785 feat: add deployment environment check",
      verification: "deployment check blocked as expected; typecheck, test, build passed; smoke skipped because API is not running"
    },
    {
      id: "run_2026_05_14_backup_restore_plan",
      completedAt: "2026-05-14T12:45:00.000Z",
      summary: "Added backup and restore plan for private deployment pilots and recovery baseline planning.",
      commit: "f61007c docs: add backup restore plan",
      verification: "typecheck, test, build passed; smoke skipped because API is not running"
    },
    {
      id: "run_2026_05_14_private_deployment_checklist",
      completedAt: "2026-05-14T12:20:00.000Z",
      summary: "Added private deployment checklist and synced automation status to the latest sales asset drafts.",
      commit: "e342138 docs: add private deployment checklist",
      verification: "typecheck, test, build passed; smoke skipped because API is not running"
    },
    {
      id: "run_2026_05_14_sales_asset_drafts",
      completedAt: "2026-05-14T11:53:31.031Z",
      summary: "Added Builder demo, private deployment discovery, and integrator partner kit sales asset drafts.",
      commit: "5aae98f docs: add sales asset drafts",
      verification: "typecheck passed"
    },
    {
      id: "run_2026_05_14_sales_assets",
      completedAt: "2026-05-14T11:23:30.533Z",
      summary: "Added sales asset tracking for demo scripts, discovery questionnaires, partner kits, quote outlines, and launch briefs.",
      commit: "fe00630 feat: add sales asset tracking",
      verification: "typecheck, test, build passed; smoke skipped because API is not running"
    },
    {
      id: "run_2026_05_14_go_to_market_actions",
      completedAt: "2026-05-14T11:23:30.533Z",
      summary: "Added go-to-market action tracking for demos, discovery, partner enablement, pilot quotes, and public SaaS launch.",
      commit: "a74dc68 feat: add go-to-market action tracking",
      verification: "typecheck, test, build passed; smoke skipped because API is not running"
    },
    {
      id: "run_2026_05_14_offer_packages",
      completedAt: "2026-05-14T10:53:30.035Z",
      summary: "Added offer package tracking for commercial drafts, deliverables, pricing notes, and approval status.",
      commit: "3672a9c feat: add offer package tracking",
      verification: "typecheck, test, build passed; smoke skipped because API is not running"
    },
    {
      id: "run_2026_05_14_customer_segments",
      completedAt: "2026-05-14T10:23:29.495Z",
      summary: "Added customer segment tracking for China-market pains, promises, statuses, and next actions.",
      commit: "5a5f079 feat: add customer segment tracking",
      verification: "typecheck, test, build passed; smoke skipped because API is not running"
    },
    {
      id: "run_2026_05_14_deployment_profiles",
      completedAt: "2026-05-14T09:53:28.977Z",
      summary: "Added deployment profile tracking for local demo, private deployment, China cloud, and public SaaS paths.",
      commit: "dca10df feat: add deployment profile tracking",
      verification: "typecheck, test, build passed; smoke skipped because API is not running"
    },
    {
      id: "run_2026_05_14_launch_readiness",
      completedAt: "2026-05-14T09:23:28.490Z",
      summary: "Added China-market launch readiness tracking to the AI Control console.",
      commit: "8729a7f feat: add launch readiness tracking",
      verification: "typecheck, test, build passed; smoke skipped because API is not running"
    },
    {
      id: "run_2026_05_14_automation_playbooks",
      completedAt: "2026-05-14T08:53:27.978Z",
      summary: "Added operating playbooks to make repeatable AI staff work visible in the control console.",
      commit: "65bf641 feat: add automation playbooks",
      verification: "typecheck, test, build passed; smoke skipped because API is not running"
    },
    {
      id: "run_2026_05_14_service_next_actions",
      completedAt: "2026-05-14T08:55:00.000Z",
      summary: "Added concrete next actions to automation service checks so warning and blocked states point to an unlock step.",
      commit: "19920f9 feat: add service check next actions",
      verification: "typecheck, test, build passed; smoke skipped because API is not running"
    },
    {
      id: "run_2026_05_14_service_checks",
      completedAt: "2026-05-14T08:45:00.000Z",
      summary: "Added automation service checks for API, Postgres, Storage, Auth delivery, and Docker.",
      commit: "9c6fc91 feat: add automation service checks",
      verification: "typecheck, test, build passed; smoke skipped because API is not running"
    },
    {
      id: "run_2026_05_14_health_summary",
      completedAt: "2026-05-14T08:35:00.000Z",
      summary: "Added automation health metrics for available capabilities, approvals, blockers, and recent runs.",
      commit: "56ebc92 feat: add automation health summary",
      verification: "typecheck, test, build passed; smoke skipped because API is not running"
    },
    {
      id: "run_2026_05_14_capability_tracking",
      completedAt: "2026-05-14T08:23:24.407Z",
      summary: "Added autonomous capability tracking to AI Control with available, approval-required, and blocked states.",
      commit: "ab982e9 feat: add automation capability tracking",
      verification: "typecheck, test, build passed; smoke skipped because API is not running"
    },
    {
      id: "run_2026_05_14_approval_requests",
      completedAt: "2026-05-14T08:00:00.000Z",
      summary: "Added structured approval requests to AI Control with priority, reason, and blocked action.",
      commit: "269685f feat: add automation approval requests",
      verification: "typecheck, test, build passed; smoke skipped because API is not running"
    },
    {
      id: "run_2026_05_14_run_history",
      completedAt: "2026-05-14T07:53:23.897Z",
      summary: "Added automation run history to AI Control with commit, timestamp, summary, and verification result.",
      commit: "f03f6e6 feat: add automation run history",
      verification: "typecheck, test, build passed; smoke skipped because API is not running"
    },
    {
      id: "run_2026_05_14_automation_status",
      completedAt: "2026-05-14T06:52:22.837Z",
      summary: "Added Automation Status API and wired Dashboard AI Control to API-backed state.",
      commit: "50a9094 feat: add automation status api",
      verification: "typecheck, test, build passed; smoke skipped because API is not running"
    },
    {
      id: "run_2026_05_14_control_console",
      completedAt: "2026-05-14T06:30:00.000Z",
      summary: "Added Dashboard AI Control console with staff, queue, approval gates, and runtime posture.",
      commit: "55d6c2a feat: add ai execution control console",
      verification: "typecheck, test, build passed; smoke skipped because API is not running"
    },
    {
      id: "run_2026_05_14_webhook_delivery",
      completedAt: "2026-05-14T05:40:00.000Z",
      summary: "Added signed Auth webhook delivery for China-market notification gateway integration.",
      commit: "3a2579e feat: add auth webhook delivery",
      verification: "typecheck, test, build passed; smoke skipped because API is not running"
    }
  ];
  const serviceChecks: AutomationStatusResponse["serviceChecks"] = [
    {
      id: "service_api",
      label: "API service",
      status: "ok",
      detail: "Automation status is served by the LingBase API.",
      nextAction: "Keep extending non-secret control-plane status APIs."
    },
    {
      id: "service_postgres",
      label: "Postgres control plane",
      status: "warning",
      detail: "Local route smoke tests still need a running Postgres instance.",
      nextAction: "Start Postgres through Docker Compose or provide a DATABASE_URL."
    },
    {
      id: "service_storage",
      label: "MinIO/S3 storage",
      status: "warning",
      detail: "Storage provider is implemented, but MinIO integration needs Docker-based verification.",
      nextAction: "Run MinIO through Docker Compose and repeat Storage smoke coverage."
    },
    {
      id: "service_delivery",
      label: "Auth delivery",
      status: "warning",
      detail: "Signed webhook delivery is available; first-party email/SMS provider setup is pending approval.",
      nextAction: "Choose Aliyun, Tencent Cloud, private SMTP, or customer webhook gateway."
    },
    {
      id: "service_docker",
      label: "Docker environment",
      status: "blocked",
      detail: "Docker is not installed on this machine, so full local infrastructure smoke tests are blocked.",
      nextAction: "Install Docker Desktop or run verification on a Docker-capable host."
    }
  ];
  const playbooks: AutomationStatusResponse["playbooks"] = [
    {
      id: "playbook_local_development",
      title: "Local Development Loop",
      trigger: "Use when a task can be completed with local files and local verification.",
      owner: "Engineering Lead",
      status: "ready",
      steps: [
        "Check git status and recent commits.",
        "Choose a scoped product or engineering improvement.",
        "Edit code, tests, and docs together.",
        "Run typecheck, tests, build, smoke, and diff checks when available.",
        "Commit with a clear message and report the verification result."
      ]
    },
    {
      id: "playbook_docker_e2e",
      title: "Docker End-to-End Verification",
      trigger: "Use after Docker is installed or a Docker-capable host is provided.",
      owner: "Reliability Operator",
      status: "blocked",
      steps: [
        "Start Postgres, Redis, MinIO, and the API through Docker Compose.",
        "Run the smoke suite against the local API.",
        "Verify Auth, Database, Storage, and runtime status routes.",
        "Record service gaps in the verification log.",
        "Commit fixes or document remaining environment blockers."
      ]
    },
    {
      id: "playbook_delivery_provider",
      title: "Delivery Provider Onboarding",
      trigger: "Use after the founder chooses the first email, SMS, or internal webhook provider.",
      owner: "Reliability Operator",
      status: "needs-approval",
      steps: [
        "Confirm provider, sender, domain, SMS signature, and credential boundaries.",
        "Configure non-secret environment examples and secret variable names.",
        "Run password reset and email verification delivery tests.",
        "Document retry, idempotency, and provider failure handling.",
        "Update launch readiness notes."
      ]
    },
    {
      id: "playbook_launch_operations",
      title: "Launch Operations Drafting",
      trigger: "Use when the product needs onboarding, pricing, launch, or customer-facing drafts.",
      owner: "Growth Operator",
      status: "ready",
      steps: [
        "Draft positioning and onboarding copy locally.",
        "Keep claims aligned with implemented platform behavior.",
        "Mark pricing, compliance, and public promises as founder approval items.",
        "Update handover docs so future AI staff can continue.",
        "Prepare publish-ready materials only after founder approval."
      ]
    }
  ];
  const launchReadiness: AutomationStatusResponse["launchReadiness"] = [
    {
      id: "launch_local_product_loop",
      area: "Local product loop",
      status: "ready",
      owner: "Engineering Lead",
      detail: "Projects, API keys, Auth, Database, Storage metadata, SDK, and Dashboard are implemented for local V0 demos.",
      nextAction: "Keep tightening Dashboard workflows and SDK examples."
    },
    {
      id: "launch_private_deployment",
      area: "Private deployment package",
      status: "needs-approval",
      owner: "Reliability Operator",
      detail: "Docker Compose exists, but full E2E verification needs Docker on this machine or a Docker-capable host.",
      nextAction: "Choose whether to install Docker Desktop locally or verify on a separate host."
    },
    {
      id: "launch_delivery_provider",
      area: "Email and SMS delivery",
      status: "needs-approval",
      owner: "Reliability Operator",
      detail: "Signed webhook delivery is available, but first-party provider choice and credentials require founder approval.",
      nextAction: "Select Aliyun, Tencent Cloud, private SMTP, or customer notification gateway."
    },
    {
      id: "launch_china_compliance",
      area: "China market compliance",
      status: "needs-approval",
      owner: "Founder",
      detail: "Domain, ICP, SMS signature, public claims, pricing, and customer contract wording need business decisions.",
      nextAction: "Prepare founder decision checklist before public launch."
    },
    {
      id: "launch_docs_handover",
      area: "Docs and handover",
      status: "ready",
      owner: "Product Operator",
      detail: "Automation notes, verification log, AI team plan, and operations docs are available for future staff handoff.",
      nextAction: "Keep each completed automation run reflected in docs and recent run history."
    }
  ];
  const deploymentProfiles: AutomationStatusResponse["deploymentProfiles"] = [
    {
      id: "deploy_local_demo",
      name: "Local founder demo",
      fit: "Fast demos, product walkthroughs, and early customer discovery.",
      status: "ready",
      requirements: [
        "Node.js workspace dependencies",
        "Local API and Dashboard processes",
        "Development Postgres or mocked route coverage"
      ],
      nextAction: "Keep Dashboard workflows demo-friendly and update smoke tests with each new feature."
    },
    {
      id: "deploy_private_stack",
      name: "Customer private deployment",
      fit: "Chinese SMEs or regulated teams that want data and services inside their own environment.",
      status: "needs-approval",
      requirements: [
        "Docker-capable host",
        "Postgres, Redis, and MinIO runtime",
        "Customer-controlled notification gateway",
        "Backup and restore procedure"
      ],
      nextAction: "Run Docker Compose E2E after Docker is available, then document a private deployment checklist."
    },
    {
      id: "deploy_china_cloud",
      name: "China cloud managed deployment",
      fit: "Hosted LingBase control plane for customers who prefer managed operations in mainland regions.",
      status: "needs-approval",
      requirements: [
        "Cloud account and region choice",
        "Domain and ICP plan",
        "Email or SMS provider approval",
        "Production secret management"
      ],
      nextAction: "Founder chooses target cloud, domain posture, and first delivery provider before implementation."
    },
    {
      id: "deploy_public_saas",
      name: "Public SaaS launch",
      fit: "Self-serve acquisition after compliance, billing, and public positioning are approved.",
      status: "blocked",
      requirements: [
        "Confirmed pricing",
        "Billing and invoicing flow",
        "Legal/compliance wording",
        "Production observability and incident process"
      ],
      nextAction: "Keep public SaaS blocked until founder approves pricing, compliance wording, and production operations."
    }
  ];
  const customerSegments: AutomationStatusResponse["customerSegments"] = [
    {
      id: "segment_ai_app_builder",
      name: "AI app builders",
      pain: "They need Auth, Database, Storage, and API keys quickly, but many global backend tools are hard to access or localize.",
      promise: "A China-friendly backend loop that lets builders ship AI apps without wiring every service from scratch.",
      status: "ready",
      nextAction: "Keep SDK examples and Dashboard Quickstart focused on a 10-minute app backend setup."
    },
    {
      id: "segment_private_sme",
      name: "Private-deployment SMEs",
      pain: "They want modern backend capability but need data, notification gateways, and deployment control inside their own environment.",
      promise: "A self-hostable backend stack with signed delivery webhooks and clear operations handover.",
      status: "needs-discovery",
      nextAction: "Interview likely customers about Docker host, database operations, backup, and internal notification gateway expectations."
    },
    {
      id: "segment_system_integrator",
      name: "System integrators",
      pain: "They repeat project scaffolding, auth flows, storage setup, and custom customer handover across many clients.",
      promise: "A reusable backend foundation that can be configured per customer and handed over with predictable docs.",
      status: "needs-discovery",
      nextAction: "Draft integration partner onboarding and identify which APIs need multi-project admin ergonomics."
    },
    {
      id: "segment_public_saas_user",
      name: "Public SaaS users",
      pain: "They want a managed backend without operating infrastructure, but public compliance, billing, and trust signals matter.",
      promise: "A hosted China-region backend platform after pricing, compliance, billing, and production operations are approved.",
      status: "blocked",
      nextAction: "Keep this segment blocked until founder approves public positioning, ICP/domain plan, and billing path."
    }
  ];
  const offerPackages: AutomationStatusResponse["offerPackages"] = [
    {
      id: "offer_builder_starter",
      name: "Builder Starter",
      targetSegment: "AI app builders",
      status: "draft-ready",
      deliverables: [
        "Local LingBase setup",
        "Project, API key, Auth, Database, and Storage walkthrough",
        "JavaScript SDK quickstart",
        "AI schema prompt helper"
      ],
      pricingNote: "Pricing can be drafted as a low-friction starter or free community path; founder approval required before public claims.",
      nextAction: "Prepare demo script and SDK-first onboarding copy."
    },
    {
      id: "offer_private_deployment",
      name: "Private Deployment Pilot",
      targetSegment: "Private-deployment SMEs",
      status: "needs-approval",
      deliverables: [
        "Docker Compose deployment package",
        "Postgres, Redis, and MinIO runtime checklist",
        "Signed notification webhook integration",
        "Operations handover and verification log"
      ],
      pricingNote: "Best early paid offer, but quote ranges and SLA promises need founder approval.",
      nextAction: "Wait for Docker verification and founder-approved pilot pricing."
    },
    {
      id: "offer_integrator_partner",
      name: "Integrator Partner Kit",
      targetSegment: "System integrators",
      status: "draft-ready",
      deliverables: [
        "Reusable customer project template",
        "Multi-project API and Dashboard workflow",
        "Handover documentation",
        "Provider onboarding checklist"
      ],
      pricingNote: "Can be positioned as implementation support, templates, or partner enablement; final pricing remains unapproved.",
      nextAction: "Draft partner onboarding docs and identify missing admin ergonomics."
    },
    {
      id: "offer_managed_saas",
      name: "Managed SaaS Plan",
      targetSegment: "Public SaaS users",
      status: "blocked",
      deliverables: [
        "Hosted China-region control plane",
        "Billing and invoicing",
        "Public compliance and trust copy",
        "Production incident process"
      ],
      pricingNote: "Blocked until ICP/domain, billing, compliance language, and public pricing are approved.",
      nextAction: "Keep as a later package after private pilots validate demand."
    }
  ];
  const goToMarketActions: AutomationStatusResponse["goToMarketActions"] = [
    {
      id: "gtm_builder_demo",
      channel: "Builder demo",
      objective: "Show an AI app builder how to create a project, generate an API key, use Auth, add app data, and call the SDK quickly.",
      owner: "Growth Operator",
      status: "ready",
      nextAction: "Draft a 10-minute demo script around the Builder Starter offer."
    },
    {
      id: "gtm_private_discovery",
      channel: "Private deployment discovery",
      objective: "Learn how target SMEs expect Docker, database operations, backups, notification gateways, and handover to work.",
      owner: "Product Operator",
      status: "drafting",
      nextAction: "Prepare discovery questions that do not promise pricing, SLA, or compliance outcomes."
    },
    {
      id: "gtm_integrator_partner",
      channel: "Integrator partner enablement",
      objective: "Explain how a system integrator can reuse LingBase across multiple customer projects with predictable handover docs.",
      owner: "Growth Operator",
      status: "ready",
      nextAction: "Draft partner kit outline and map missing multi-project admin needs."
    },
    {
      id: "gtm_private_pilot_quote",
      channel: "Private pilot quote",
      objective: "Turn Private Deployment Pilot into a quoteable package after Docker verification and founder pricing approval.",
      owner: "Founder",
      status: "needs-approval",
      nextAction: "Wait for Docker-capable verification and founder-approved pilot price range."
    },
    {
      id: "gtm_public_saas_launch",
      channel: "Public SaaS launch",
      objective: "Prepare public acquisition only after compliance, billing, cloud, domain, and pricing decisions are approved.",
      owner: "Founder",
      status: "blocked",
      nextAction: "Keep public SaaS launch blocked until compliance and billing foundations are approved."
    }
  ];
  const salesAssets: AutomationStatusResponse["salesAssets"] = [
    {
      id: "asset_builder_demo_script",
      title: "Builder Starter 10-minute demo script",
      linkedAction: "Builder demo",
      format: "demo-script",
      owner: "Growth Operator",
      status: "ready-to-draft",
      nextAction: "Draft a step-by-step script covering project creation, API key, Auth, Database, Storage, and SDK calls."
    },
    {
      id: "asset_private_discovery_questions",
      title: "Private deployment discovery questionnaire",
      linkedAction: "Private deployment discovery",
      format: "questionnaire",
      owner: "Product Operator",
      status: "ready-to-draft",
      nextAction: "Draft questions about Docker host, data control, backups, notification gateway, and handover expectations."
    },
    {
      id: "asset_integrator_partner_kit",
      title: "Integrator Partner Kit outline",
      linkedAction: "Integrator partner enablement",
      format: "partner-kit",
      owner: "Growth Operator",
      status: "ready-to-draft",
      nextAction: "Draft an outline for reusable customer project templates, admin workflows, and handover docs."
    },
    {
      id: "asset_private_pilot_quote",
      title: "Private Deployment Pilot quote outline",
      linkedAction: "Private pilot quote",
      format: "quote-outline",
      owner: "Founder",
      status: "needs-approval",
      nextAction: "Wait for founder-approved price range and Docker E2E verification before drafting commercial commitments."
    },
    {
      id: "asset_public_saas_launch_brief",
      title: "Managed SaaS public launch brief",
      linkedAction: "Public SaaS launch",
      format: "launch-brief",
      owner: "Founder",
      status: "blocked",
      nextAction: "Keep blocked until ICP/domain, billing, compliance wording, and production operations are approved."
    }
  ];
  const smokeCheckResults = readSmokeCheckResults();
  const smokeChecks: AutomationStatusResponse["smokeChecks"] = [
    {
      id: "smoke_runtime_status",
      title: "Runtime status smoke",
      command: "npm run test:runtime-status",
      status: "ready",
      purpose: "Quickly verify API health, runtime warnings, and automation status before a local demo.",
      remediation: {
        summary: "Use this when the runtime smoke is skipped, not-run, or failed before a demo.",
        nextSteps: [
          "Start the API with npm run dev:api and wait for /health to return ok.",
          "Confirm http://localhost:4300/v0/runtime/status is reachable.",
          "Run npm run test:runtime-status again and refresh AI Control.",
          "If it still fails, copy the handoff summary and inspect the API terminal output."
        ],
        escalation: "Escalate to the Engineering Lead if /health is down after the API is restarted or runtime status returns unsafe warnings."
      },
      passCriteria: [
        "API health endpoint returns ok.",
        "Runtime status endpoint returns auth and rate-limit posture.",
        "Automation status endpoint returns AI Control queue, next action, and smoke check payload.",
        "Latest result is recorded for handover."
      ],
      manualSteps: [
        "Start the LingBase API.",
        "Run npm run test:runtime-status.",
        "Open AI 总控台.",
        "Confirm Runtime status smoke shows passed, skipped, or failed with a current timestamp."
      ],
      docPath: "docs/operations/runtime-status-smoke.md",
      lastResult: getSmokeLastResult(smokeCheckResults, "smoke_runtime_status", {
        status: "not-run",
        summary: "No runtime smoke result recorded yet",
        detail: "Run npm run test:runtime-status before a local demo to record API health and automation status."
      }),
      history: getSmokeHistory(smokeCheckResults, "smoke_runtime_status")
    },
    {
      id: "smoke_template_row_preview",
      title: "Template row preview smoke",
      command: "npm run test:template-preview",
      status: "ready",
      purpose: "Verify that generated China app template tables can be listed and previewed with sample rows.",
      remediation: {
        summary: "Use this when template preview is skipped or failed because the local data plane is not ready.",
        nextSteps: [
          "Confirm the API is running at http://localhost:4300.",
          "Start Postgres through Docker Compose or provide a valid DATABASE_URL.",
          "Run npm run test:template-preview again after Postgres is reachable.",
          "If Docker is unavailable on this machine, keep the result marked skipped and use the manual Dashboard path only for UI walkthroughs."
        ],
        escalation: "Escalate to the Reliability Operator when Postgres, Docker, or customer deployment credentials are required."
      },
      passCriteria: [
        "API health is reachable or the check reports a clear skip reason.",
        "With Postgres available, a temporary project and project API key are created.",
        "Template starter tables are created and listed.",
        "The app_members preview returns the seeded demo member row.",
        "Manual Dashboard demo confirms the first table highlight and table switching preview."
      ],
      manualSteps: [
        "Create or select a demo project.",
        "Create and verify a project API key.",
        "Open AI 建表 and choose a China app template.",
        "Click 创建模板表.",
        "Confirm 数据表 highlights the template first table and shows preview rows.",
        "Click 预览 on another generated table and confirm the preview heading changes."
      ],
      docPath: "docs/operations/template-row-preview-smoke.md",
      lastResult: getSmokeLastResult(smokeCheckResults, "smoke_template_row_preview", {
        status: "not-run",
        summary: "No smoke result recorded yet",
        detail: "Run npm run test:template-preview to record the latest local outcome."
      }),
      history: getSmokeHistory(smokeCheckResults, "smoke_template_row_preview")
    }
  ];
  const blockedServiceChecks = serviceChecks.filter((check) => check.status === "blocked");
  const warningServiceChecks = serviceChecks.filter((check) => check.status === "warning");
  const failedSmokeChecks = smokeChecks.filter((check) => check.lastResult.status === "failed" || check.status === "blocked");
  const skippedSmokeChecks = smokeChecks.filter((check) => check.lastResult.status === "skipped" || check.lastResult.status === "not-run");
  const latestSmokeCheckedAt = smokeChecks
    .map((check) => check.lastResult.checkedAt)
    .filter((checkedAt): checkedAt is string => Boolean(checkedAt))
    .sort()
    .at(-1);
  const demoReadinessStatus: AutomationStatusResponse["demoReadiness"]["status"] =
    failedSmokeChecks.length > 0 || blockedServiceChecks.length > 0 ? "blocked" :
      warningServiceChecks.length > 0 || skippedSmokeChecks.length > 0 ? "warning" :
        "ready";
  const demoReadinessHistory: AutomationStatusResponse["demoReadiness"]["history"] = [
    {
      status: demoReadinessStatus,
      checkedAt: latestSmokeCheckedAt ?? new Date().toISOString(),
      summary: demoReadinessStatus === "ready" ? "Current local demo is ready." :
        demoReadinessStatus === "warning" ? "Current local demo is usable with warnings." :
          "Current local demo is blocked by service or smoke check issues.",
      blockers: blockedServiceChecks.length + failedSmokeChecks.length,
      warnings: warningServiceChecks.length + skippedSmokeChecks.length
    },
    ...smokeChecks
      .flatMap((check) => check.history.map((entry) => ({
        status: (entry.status === "failed" ? "blocked" : entry.status === "skipped" ? "warning" : "ready") as AutomationStatusResponse["demoReadiness"]["status"],
        checkedAt: entry.checkedAt,
        summary: `${check.title}: ${entry.summary}`,
        blockers: entry.status === "failed" ? 1 : 0,
        warnings: entry.status === "skipped" ? 1 : 0
      })))
      .sort((left, right) => right.checkedAt.localeCompare(left.checkedAt))
      .slice(0, 4)
  ].slice(0, 5);
  const demoReadinessChecks: AutomationStatusResponse["demoReadiness"]["checks"] = [
    {
      label: "运行控制面",
      status: smokeChecks.find((check) => check.id === "smoke_runtime_status")?.lastResult.status === "passed" ? "ready" : "warning",
      detail: smokeChecks.find((check) => check.id === "smoke_runtime_status")?.lastResult.summary ?? "运行状态烟测还没有执行。",
      nextAction: "客户演示前运行 npm run test:runtime-status。",
      recoveryAction: {
        label: "复制运行烟测命令",
        command: "npm run test:runtime-status",
        docPath: "docs/operations/runtime-status-smoke.md",
        priority: smokeChecks.find((check) => check.id === "smoke_runtime_status")?.lastResult.status === "passed" ? "low" : "medium",
        reason: smokeChecks.find((check) => check.id === "smoke_runtime_status")?.lastResult.status === "passed" ?
          "运行控制面已通过，演示前只需要复验。" :
          "运行控制面影响整个 Dashboard 演示，需要尽快确认。"
      }
    },
    {
      label: "模板数据预览",
      status: smokeChecks.find((check) => check.id === "smoke_template_row_preview")?.lastResult.status === "passed" ? "ready" : "warning",
      detail: smokeChecks.find((check) => check.id === "smoke_template_row_preview")?.lastResult.summary ?? "模板预览烟测还没有执行。",
      nextAction: "启动 Postgres 后复测；如果 Docker 不可用，就只做 UI 流程演示。",
      recoveryAction: {
        label: "复制模板烟测命令",
        command: "npm run test:template-preview",
        docPath: "docs/operations/template-row-preview-smoke.md",
        priority: smokeChecks.find((check) => check.id === "smoke_template_row_preview")?.lastResult.status === "passed" ? "low" : "medium",
        reason: smokeChecks.find((check) => check.id === "smoke_template_row_preview")?.lastResult.status === "passed" ?
          "模板数据预览已通过，演示前只需要复验。" :
          "模板数据预览影响客户看到真实数据的环节，需要在演示前说明或恢复。"
      }
    },
    {
      label: "基础设施阻塞",
      status: blockedServiceChecks.length > 0 ? "blocked" : warningServiceChecks.length > 0 ? "warning" : "ready",
      detail: blockedServiceChecks.length > 0 ? `${blockedServiceChecks.length} 项服务检查被阻塞。` :
        warningServiceChecks.length > 0 ? `${warningServiceChecks.length} 项服务检查有提醒。` :
          "没有被阻塞的服务检查。",
      nextAction: blockedServiceChecks[0]?.nextAction ?? warningServiceChecks[0]?.nextAction ?? "保持本地 API 和 Dashboard 运行。",
      recoveryAction: {
        label: "复制基础设施恢复提示",
        command: blockedServiceChecks[0]?.nextAction ?? warningServiceChecks[0]?.nextAction ?? "保持本地 API 和 Dashboard 运行。",
        docPath: "docs/operations/verification-log.md",
        priority: blockedServiceChecks.length > 0 ? "high" : warningServiceChecks.length > 0 ? "medium" : "low",
        reason: blockedServiceChecks.length > 0 ?
          "基础设施阻塞会影响端到端演示，必须优先处理。" :
          warningServiceChecks.length > 0 ?
            "基础设施有提醒，演示前需要准备说明或恢复计划。" :
            "基础设施没有阻塞，保持运行即可。"
      }
    }
  ];
  const priorityOrder = { high: 0, medium: 1, low: 2 };
  const demoPrepOwnerHints: Record<string, { ownerRole: string; ownerFocus: string }> = {
    "运行控制面": {
      ownerRole: "Reliability Operator",
      ownerFocus: "复验 API、Dashboard 和运行状态接口，保证演示入口稳定。"
    },
    "模板数据预览": {
      ownerRole: "Product Operator",
      ownerFocus: "准备模板数据讲解路径，并在 Docker 不可用时提供 UI 演示替代方案。"
    },
    "基础设施阻塞": {
      ownerRole: "Engineering Lead",
      ownerFocus: "判断阻塞是否需要环境、账号或创始人决策，并给出演示降级方案。"
    }
  };
  const demoPrepChecklist: AutomationStatusResponse["demoReadiness"]["prepChecklist"] = demoReadinessChecks
    .slice()
    .sort((left, right) => priorityOrder[left.recoveryAction.priority] - priorityOrder[right.recoveryAction.priority])
    .map((check) => {
      const ownerHint = demoPrepOwnerHints[check.label] ?? {
        ownerRole: "Engineering Lead",
        ownerFocus: "确认清单项状态并分配后续恢复动作。"
      };

      return {
        label: check.label,
        priority: check.recoveryAction.priority,
        required: check.status !== "ready",
        state: (check.status === "ready" ? "recheck" : "pending") as "pending" | "recheck" | "ready",
        stateDetail: check.status === "ready" ?
          "该项当前可用，演示前复验即可。" :
          check.status === "blocked" ?
            "该项仍在阻塞状态，演示前必须处理。" :
            "该项存在提醒，演示前需要恢复或准备说明。",
        ownerRole: ownerHint.ownerRole,
        ownerFocus: ownerHint.ownerFocus,
        action: check.status === "ready" ? `复验：${check.nextAction}` : check.nextAction,
        command: check.recoveryAction.command,
        docPath: check.recoveryAction.docPath
      };
    });
  const demoPrepOwnerLoads: AutomationStatusResponse["demoReadiness"]["executiveSummary"]["ownerLoads"] = Object.values(demoPrepChecklist.reduce<Record<string, {
    ownerRole: string;
    pending: number;
    recheck: number;
    ready: number;
    total: number;
  }>>((loads, item) => {
    const current = loads[item.ownerRole] ?? {
      ownerRole: item.ownerRole,
      pending: 0,
      recheck: 0,
      ready: 0,
      total: 0
    };

    current[item.state] += 1;
    current.total += 1;
    loads[item.ownerRole] = current;
    return loads;
  }, {})).sort((left, right) => right.pending - left.pending || right.recheck - left.recheck || left.ownerRole.localeCompare(right.ownerRole));
  const pendingDemoPrepCount = demoPrepChecklist.filter((item) => item.state === "pending").length;
  const recheckDemoPrepCount = demoPrepChecklist.filter((item) => item.state === "recheck").length;
  const readyDemoPrepCount = demoPrepChecklist.filter((item) => item.state === "ready").length;
  const nextDemoPrepItem = demoPrepChecklist.find((item) => item.state === "pending") ?? demoPrepChecklist.find((item) => item.state === "recheck") ?? demoPrepChecklist[0];
  const demoExecutiveSummary: AutomationStatusResponse["demoReadiness"]["executiveSummary"] = {
    headline: demoReadinessStatus === "ready" ? "可以安排演示，演示前做一次复验。" :
      demoReadinessStatus === "warning" ? "可以演示，但需要提前说明提醒项。" :
        "暂不建议正式演示，先处理阻塞项。",
    decision: demoReadinessStatus === "ready" ? "Go" : demoReadinessStatus === "warning" ? "Go with notes" : "Hold",
    nextOwner: nextDemoPrepItem ? `${nextDemoPrepItem.ownerRole}: ${nextDemoPrepItem.label}` : "无待处理负责人",
    topRisk: demoReadinessStatus === "blocked" ? (demoReadinessChecks.find((check) => check.status === "blocked")?.nextAction ?? "先处理阻塞项。") :
      demoReadinessStatus === "warning" ? (demoReadinessChecks.find((check) => check.status === "warning")?.nextAction ?? "准备提醒项说明。") :
        "演示前保持 API 和 Dashboard 运行。",
    pendingCount: pendingDemoPrepCount,
    recheckCount: recheckDemoPrepCount,
    readyCount: readyDemoPrepCount,
    ownerLoads: demoPrepOwnerLoads
  };
  const demoRiskExplanation: AutomationStatusResponse["demoReadiness"]["riskExplanation"] = {
    level: demoReadinessStatus === "blocked" ? "high" : demoReadinessStatus === "warning" ? "medium" : "low",
    plainReason: demoReadinessStatus === "blocked" ?
      "当前主要问题不是产品界面，而是本机缺少完整端到端演示环境，部分数据库、缓存或文件存储链路不能完整跑通。" :
      demoReadinessStatus === "warning" ?
        "当前界面可以讲解，但部分数据或运行检查需要在演示前复验，避免客户误以为已经是生产可用状态。" :
        "当前没有明显阻塞，演示前保持服务运行并复验关键路径即可。",
    customerImpact: demoReadinessStatus === "blocked" ?
      "可以展示产品方向、Dashboard 和 AI 总控台，但不适合承诺完整私有部署或真实生产链路已经跑通。" :
      demoReadinessStatus === "warning" ?
        "可以给客户做产品演示，但需要说明部分能力仍处于本地验证阶段。" :
        "可以按正常演示流程介绍核心能力。",
    downgradePath: demoReadinessStatus === "blocked" ?
      "降级为产品 UI、AI 总控台、交接文档和业务流程演示；端到端部署能力改为说明方案和下一步验证计划。" :
      demoReadinessStatus === "warning" ?
        "保留核心演示，跳过未复验链路，并把未复验项放进会后行动清单。" :
        "不需要降级，演示前复验 API 和 Dashboard 即可。",
    approvalNeeded: demoReadinessStatus === "blocked" ?
      "如果要对外承诺部署、云服务、短信、邮件、域名、备案或真实客户数据，需要创始人批准。" :
      demoReadinessStatus === "warning" ?
        "如果客户要求生产承诺或价格承诺，需要创始人确认。" :
        "无需额外审批，除非演示涉及真实账号、客户数据或公开承诺。",
    ownerRole: nextDemoPrepItem?.ownerRole ?? "Reliability Operator",
    talkingPoints: demoReadinessStatus === "blocked" ? [
      "今天我们先演示 LingBase 的产品方向、控制台体验、AI 总控台和交接流程，完整端到端部署链路会在具备 Docker 或客户指定环境后单独验证。",
      "这次降级不影响您判断产品是否适合业务场景，但我们不会在当前环境下承诺生产部署已经跑通。",
      "会后我们会补一份验证清单，明确需要的环境、账号和下一次可演示的端到端范围。"
    ] : demoReadinessStatus === "warning" ? [
      "今天可以正常看核心产品流程，但有少量运行检查需要演示前或会后复验。",
      "涉及生产部署、真实通知发送或客户数据的能力，我们会按交付清单单独确认，不在本次演示里直接承诺。",
      "会后我们会把未复验项整理成行动清单，并给出下一次确认时间。"
    ] : [
      "当前本地演示链路已经具备演示条件，我们会按产品流程展示核心能力。",
      "如果讨论到生产部署、客户数据或云服务账号，我们会单独进入审批和实施流程。",
      "会后可以根据您的业务场景整理试点范围和下一步交付清单。"
    ]
  };
  const demoFollowUpActions: AutomationStatusResponse["demoReadiness"]["followUpActions"] = [
    ...demoPrepChecklist
      .filter((item) => item.state !== "ready")
      .map((item) => ({
        ownerRole: item.ownerRole,
        title: `${item.label}后续处理`,
        timing: item.state === "pending" ? "演示后当天" : "下次演示前",
        action: item.action,
        customerNote: item.state === "pending" ?
          `会后补充 ${item.label} 的处理结果和下一次验证时间。` :
          `下次演示前复验 ${item.label}，确认状态稳定。`
      })),
    {
      ownerRole: "Growth Operator",
      title: "发送演示纪要",
      timing: "演示后2小时内",
      action: "整理客户关注点、降级说明和下一步验证计划。",
      customerNote: "我们会把今天演示范围、暂未承诺事项和下一步计划整理成会后纪要。"
    },
    {
      ownerRole: "Founder",
      title: "确认承诺边界",
      timing: "涉及报价或生产承诺前",
      action: demoRiskExplanation.approvalNeeded,
      customerNote: "涉及价格、生产部署、账号、域名、备案或真实客户数据时，会先完成内部确认。"
    }
  ];
  const demoDebriefTemplate: AutomationStatusResponse["demoReadiness"]["debriefTemplate"] = {
    title: "LingBase 演示复盘记录",
    sections: [
      {
        heading: "客户与场景",
        prompts: [
          "客户名称 / 联系人 / 行业：",
          "客户当前最关心的业务场景：",
          "客户是否关注私有部署、数据控制、AI 开发或运营交接："
        ]
      },
      {
        heading: "演示结论",
        prompts: [
          `本次演示状态：${demoReadinessStatus}`,
          `执行摘要：${demoExecutiveSummary.headline}`,
          `风险说明：${demoRiskExplanation.plainReason}`
        ]
      },
      {
        heading: "客户反馈",
        prompts: [
          "客户认可的点：",
          "客户疑虑或反对意见：",
          "客户要求补充演示或验证的能力："
        ]
      },
      {
        heading: "承诺边界",
        prompts: [
          demoRiskExplanation.approvalNeeded,
          "本次是否涉及价格、SLA、生产部署、账号、域名、备案或真实客户数据承诺：",
          "需要创始人确认的事项："
        ]
      },
      {
        heading: "会后行动",
        prompts: demoFollowUpActions.map((action) => `${action.ownerRole} / ${action.timing}: ${action.action}`)
      }
    ]
  };
  const demoReadiness: AutomationStatusResponse["demoReadiness"] = {
    status: demoReadinessStatus,
    title: demoReadinessStatus === "ready" ? "本地演示已就绪" :
      demoReadinessStatus === "warning" ? "本地演示可用但有提醒" :
        "本地演示存在阻塞",
    summary: demoReadinessStatus === "ready" ? "核心本地检查已通过，可以用于客户演示。" :
      demoReadinessStatus === "warning" ? "Dashboard 可以演示，但数据层或生产相关检查需要在讲解时说明。" :
        "正式演示端到端能力前，需要先处理阻塞服务或失败的烟测。",
    updatedAt: latestSmokeCheckedAt ?? new Date().toISOString(),
    checks: demoReadinessChecks,
    blockers: [
      ...blockedServiceChecks.map((check) => `${check.label}: ${check.nextAction}`),
      ...failedSmokeChecks.map((check) => `${check.title}: ${check.remediation.escalation}`)
    ],
    warnings: [
      ...warningServiceChecks.map((check) => `${check.label}: ${check.nextAction}`),
      ...skippedSmokeChecks.map((check) => `${check.title}: ${check.remediation.summary}`)
    ],
    executiveSummary: demoExecutiveSummary,
    riskExplanation: demoRiskExplanation,
    followUpActions: demoFollowUpActions,
    debriefTemplate: demoDebriefTemplate,
    prepChecklist: demoPrepChecklist,
    history: demoReadinessHistory
  };

  return {
    ok: true,
    mode: "heartbeat",
    cadence: "Every 30 minutes when the Forge heartbeat automation is active.",
    manualCommand: "continue-lingbase-work",
    lastCompletedCommit: "3a4a5a2 feat: redesign landing page polish",
    nextRecommendedAction: "Collect founder production launch inputs so production host, domain, payment path, contract/order form, provider credentials, pricing, public wording, and support owner are ready.",
    staff: [
      {
        role: "Engineering Lead",
        owner: "Forge",
        status: "active",
        focus: "Backend, SDK, Dashboard, verification, and commits"
      },
      {
        role: "Product Operator",
        owner: "AI Staff",
        status: "queued",
        focus: "China-market packaging, launch checklist, and customer workflow"
      },
      {
        role: "Reliability Operator",
        owner: "AI Staff",
        status: "queued",
        focus: "Runtime posture, delivery safety, smoke tests, and handover notes"
      },
      {
        role: "Growth Operator",
        owner: "AI Staff",
        status: "queued",
        focus: "Docs, content calendar, community tasks, and onboarding copy"
      }
    ],
    queue,
    approvalGates: [
      "Cloud provider account and paid service choices",
      "Domain, ICP, email sender, and SMS signature approvals",
      "Production secrets, API keys, and customer data access",
      "Public pricing, launch promises, and legal/compliance wording"
    ],
    approvalRequests,
    capabilities,
    recentRuns,
    health: {
      availableCapabilities: capabilities.filter((capability) => capability.status === "available").length,
      approvalRequests: approvalRequests.length,
      blockedItems:
        queue.filter((item) => item.status === "blocked").length +
        capabilities.filter((capability) => capability.status === "blocked").length,
      recentRuns: recentRuns.length
    },
    serviceChecks,
    playbooks,
    launchReadiness,
    deploymentProfiles,
    customerSegments,
    offerPackages,
    goToMarketActions,
    salesAssets,
    smokeChecks,
    demoReadiness
  };
}
