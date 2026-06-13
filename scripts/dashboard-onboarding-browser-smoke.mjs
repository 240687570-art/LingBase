import { mkdir } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { chromium } from "playwright";
import { provisionSmokePlatformAccount, waitForProjectOption } from "./dashboard-smoke-account.mjs";
import { recordSmokeResult } from "./smoke-result-utils.mjs";

const smokeId = "dashboard_onboarding_browser_smoke";
const apiUrl = trimTrailingSlash(process.env.LINGBASE_PUBLIC_API_URL ?? "http://localhost:4300");
const dashboardUrl = trimTrailingSlash(process.env.LINGBASE_DASHBOARD_URL ?? "http://localhost:4301");
const screenshotPath = resolve(
  process.env.LINGBASE_ONBOARDING_SMOKE_SCREENSHOT ?? "outputs/basevora-onboarding-browser-smoke.png"
);
const headless = process.env.LINGBASE_SMOKE_HEADLESS !== "0";
const timeoutMs = Number(process.env.LINGBASE_BROWSER_SMOKE_TIMEOUT_MS ?? 30000);

function trimTrailingSlash(value) {
  return value.replace(/\/+$/, "");
}

function detailForError(error) {
  return error instanceof Error ? error.message : String(error);
}

async function assertReachable(url, label) {
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`${label} returned ${response.status}.`);
  }
}

async function preflight() {
  try {
    await assertReachable(`${apiUrl}/health`, "LingBase API");
    await assertReachable(dashboardUrl, "Basevora dashboard");
    return true;
  } catch (error) {
    const detail = detailForError(error);
    const message = `Dashboard onboarding browser smoke skipped: ${detail}`;
    await recordSmokeResult(smokeId, "skipped", "Dashboard or API is not reachable", message);
    console.log(message);
    return false;
  }
}

async function launchBrowser() {
  const configuredExecutablePath = process.env.LINGBASE_BROWSER_EXECUTABLE_PATH;
  const configuredChannel = process.env.LINGBASE_BROWSER_CHANNEL;
  const attempts = [];

  if (configuredExecutablePath) {
    attempts.push({
      label: `executable ${configuredExecutablePath}`,
      options: { executablePath: configuredExecutablePath }
    });
  }

  if (configuredChannel && configuredChannel !== "chromium") {
    attempts.push({
      label: `channel ${configuredChannel}`,
      options: { channel: configuredChannel }
    });
  }

  attempts.push(
    { label: "Microsoft Edge", options: { channel: "msedge" } },
    { label: "Google Chrome", options: { channel: "chrome" } },
    { label: "bundled Chromium", options: {} }
  );

  const errors = [];
  for (const attempt of attempts) {
    try {
      const browser = await chromium.launch({
        headless,
        ...attempt.options
      });
      return { browser, browserLabel: attempt.label };
    } catch (error) {
      errors.push(`${attempt.label}: ${detailForError(error)}`);
    }
  }

  throw new Error(`Unable to launch a Chromium browser. Tried ${errors.join(" | ")}`);
}

async function waitForVisible(locator, label) {
  await locator.waitFor({ state: "visible", timeout: timeoutMs });
  return locator;
}

async function waitForAnyVisible(page, candidates, label) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    for (const text of candidates) {
      const locator = page.getByText(text);
      if (await locator.count() > 0 && await locator.first().isVisible()) {
        return locator.first();
      }
    }
    await page.waitForTimeout(250);
  }

  throw new Error(`${label} was not visible. Expected one of: ${candidates.join(" | ")}`);
}

async function clickUnique(locator, label) {
  await locator.waitFor({ state: "visible", timeout: timeoutMs });
  const count = await locator.count();
  if (count !== 1) {
    throw new Error(`${label} expected 1 match, found ${count}.`);
  }
  await locator.click({ timeout: timeoutMs });
}

async function fillUnique(locator, value, label) {
  await locator.waitFor({ state: "visible", timeout: timeoutMs });
  const count = await locator.count();
  if (count !== 1) {
    throw new Error(`${label} expected 1 match, found ${count}.`);
  }
  await locator.fill(value, { timeout: timeoutMs });
}

async function runOnboardingSmoke() {
  if (!(await preflight())) {
    return;
  }

  let browser;
  let browserLabel = "";
  try {
    ({ browser, browserLabel } = await launchBrowser());
  } catch (error) {
    const detail = detailForError(error);
    await recordSmokeResult(smokeId, "blocked", "Browser could not be launched", detail);
    error.smokeRecorded = true;
    throw error;
  }

  const context = await browser.newContext({
    baseURL: dashboardUrl,
    viewport: { width: 1440, height: 1040 }
  });
  await context.grantPermissions(["clipboard-read", "clipboard-write"], { origin: dashboardUrl });

  const page = await context.newPage();
  const consoleErrors = [];
  const failedResponses = [];

  page.on("console", (message) => {
    if (message.type() === "error" && !message.text().startsWith("Failed to load resource")) {
      consoleErrors.push(message.text());
    }
  });
  page.on("response", (response) => {
    if (response.status() >= 400 && !response.url().includes("favicon.ico")) {
      failedResponses.push(`${response.status()} ${response.url()}`);
    }
  });

  try {
    await page.addInitScript(() => {
      window.__basevoraCopiedTexts = [];
      Object.defineProperty(navigator, "clipboard", {
        configurable: true,
        value: {
          writeText: async (value) => {
            window.__basevoraCopiedTexts.push(String(value));
          },
          readText: async () => window.__basevoraCopiedTexts.at(-1) ?? ""
        }
      });
    });

    const runId = Date.now();
    const email = `basevora-e2e-${runId}@lingbase.local`;
    const password = `Basevora${String(runId).slice(-6)}`;
    const projectName = `Basevora Onboarding Smoke ${runId}`;

    await page.goto(dashboardUrl, { waitUntil: "networkidle", timeout: timeoutMs });

    const provisioning = await provisionSmokePlatformAccount({ apiUrl, email, password });
    if (provisioning.mode === "public-signup") {
      await fillUnique(page.getByLabel("注册邮箱"), email, "signup email input");
      await fillUnique(page.getByLabel("注册密码"), password, "signup password input");
      await clickUnique(page.getByRole("button", { name: "注册", exact: true }), "signup button");
      await waitForVisible(page.getByText("免费账号已创建，请用邮箱和密码登录。"), "signup success notice");
    } else {
      await waitForAnyVisible(page, ["仅限已分配账号登录", "当前仅支持已分配账号登录"], "invite-only account notice");
    }

    await fillUnique(page.getByPlaceholder("you@example.com"), email, "login email input");
    await fillUnique(page.getByPlaceholder("密码"), password, "login password input");
    await clickUnique(page.getByRole("button", { name: "登录", exact: true }), "login button");
    await waitForVisible(page.getByText(email), "signed-in account email");
    await waitForVisible(page.getByText("项目").first(), "project quota label");

    await clickUnique(page.getByRole("button", { name: "上线向导", exact: true }), "quickstart nav button");
    const projectNameInput = page.getByPlaceholder("例如：门店会员小程序");
    await fillUnique(projectNameInput, projectName, "project name input");
    const createProjectButton = page
      .locator("form.form-row")
      .filter({ has: projectNameInput })
      .getByRole("button", { name: "创建", exact: true });
    await clickUnique(createProjectButton, "project create button");
    await waitForProjectOption(page, projectName, timeoutMs);

    await clickUnique(page.getByRole("button", { name: "验证密钥", exact: true }), "verify API key button");
    await waitForVisible(page.getByText("API 密钥已通过当前项目验证。").first(), "API key verified notice");

    await clickUnique(page.getByRole("button", { name: "工作台", exact: true }), "overview nav button");
    await clickUnique(page.getByRole("button", { name: "建数据", exact: true }), "data goal button");
    await clickUnique(page.locator("button.data-create-template"), "template table create button");
    await waitForVisible(page.getByText("模板表和示例数据已准备好"), "template table success notice");
    await waitForVisible(page.getByText("app_members").first(), "app_members table label");
    await waitForVisible(page.getByText("13800000001"), "member seed row");

    await clickUnique(page.getByRole("button", { name: "接入代码", exact: true }), "API docs nav button");
    const queryCard = page.locator(".docs-grid article").filter({ hasText: "查询数据" });
    await clickUnique(queryCard.getByRole("button", { name: "复制", exact: true }), "database query copy button");
    await waitForVisible(page.getByText("已复制到剪贴板。"), "copy success notice");

    const selectedProjectId = await page.locator("select").inputValue();
    const copiedSnippet = await page.evaluate(() => window.__basevoraCopiedTexts.at(-1) ?? "");
    if (!copiedSnippet.includes(selectedProjectId) || !copiedSnippet.includes("app_members")) {
      throw new Error(`Copied SDK snippet does not target the selected app_members table: ${copiedSnippet}`);
    }

    await page.waitForTimeout(500);
    if (consoleErrors.length > 0 || failedResponses.length > 0) {
      throw new Error(
        [
          consoleErrors.length > 0 ? `Console errors: ${consoleErrors.join(" | ")}` : "",
          failedResponses.length > 0 ? `Failed responses: ${failedResponses.join(" | ")}` : ""
        ]
          .filter(Boolean)
          .join(" ")
      );
    }

    await mkdir(dirname(screenshotPath), { recursive: true });
    await page.screenshot({ path: screenshotPath, fullPage: true });

    const summary = {
      browser: browserLabel,
      email,
      projectName,
      selectedProjectId,
      copiedSnippet,
      screenshotPath
    };
    const detail = `Created ${projectName}, verified API key, generated app_members template data, and copied the SDK query snippet.`;
    await recordSmokeResult(smokeId, "passed", "Dashboard onboarding browser smoke passed", detail);
    console.log("Dashboard onboarding browser smoke passed.");
    console.log(JSON.stringify(summary, null, 2));
  } finally {
    await context.close();
    await browser.close();
  }
}

try {
  await runOnboardingSmoke();
} catch (error) {
  if (!error?.smokeRecorded) {
    await recordSmokeResult(
      smokeId,
      "failed",
      "Dashboard onboarding browser smoke failed",
      detailForError(error)
    );
  }
  throw error;
}
