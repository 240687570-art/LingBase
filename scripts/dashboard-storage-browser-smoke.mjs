import { mkdir } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { chromium } from "playwright";
import { provisionSmokePlatformAccount, waitForProjectOption } from "./dashboard-smoke-account.mjs";
import { recordSmokeResult } from "./smoke-result-utils.mjs";

const smokeId = "dashboard_storage_browser_smoke";
const apiUrl = trimTrailingSlash(process.env.LINGBASE_PUBLIC_API_URL ?? "http://localhost:4300");
const dashboardUrl = trimTrailingSlash(process.env.LINGBASE_DASHBOARD_URL ?? "http://localhost:4301");
const screenshotPath = resolve(
  process.env.LINGBASE_STORAGE_SMOKE_SCREENSHOT ?? "outputs/basevora-storage-browser-smoke.png"
);
const headless = process.env.LINGBASE_SMOKE_HEADLESS !== "0";
const timeoutMs = Number(process.env.LINGBASE_BROWSER_SMOKE_TIMEOUT_MS ?? 30000);
const uploadBytes = new Uint8Array([137, 80, 78, 71]);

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
    const message = `Dashboard storage browser smoke skipped: ${detail}`;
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

function extractFirstUrl(text, label) {
  const match = text.match(/https?:\/\/[^"\s]+/);
  if (!match) {
    throw new Error(`${label} did not include a URL: ${text}`);
  }
  return match[0];
}

async function createVerifiedProject(page) {
  const runId = Date.now();
  const email = `basevora-storage-${runId}@lingbase.local`;
  const password = `Basevora${String(runId).slice(-6)}`;
  const projectName = `Basevora Storage Smoke ${runId}`;

  const provisioning = await provisionSmokePlatformAccount({ apiUrl, email, password });
  if (provisioning.mode === "public-signup") {
    await fillUnique(page.getByLabel("注册邮箱"), email, "signup email input");
    await fillUnique(page.getByLabel("注册密码"), password, "signup password input");
    await clickUnique(page.getByRole("button", { name: "注册", exact: true }), "signup button");
    await waitForVisible(page.getByText("免费账号已创建，请用邮箱和密码登录。"), "signup success notice");
  } else {
    await waitForVisible(page.getByText("注册通道正在维护"), "invite-only account notice");
  }

  await fillUnique(page.getByPlaceholder("you@example.com"), email, "login email input");
  await fillUnique(page.getByPlaceholder("密码"), password, "login password input");
  await clickUnique(page.getByRole("button", { name: "登录", exact: true }), "login button");
  await waitForVisible(page.getByText(email), "signed-in account email");
  await waitForVisible(page.getByText("Free projects"), "free project quota label");

  await clickUnique(page.getByRole("button", { name: "开始接入", exact: true }), "quickstart nav button");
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

  return { email, projectName };
}

async function runStorageSmoke() {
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

    await page.goto(dashboardUrl, { waitUntil: "networkidle", timeout: timeoutMs });
    const project = await createVerifiedProject(page);

    const runId = Date.now();
    const bucketName = `ui-smoke-${runId}`;
    const objectPath = `avatars/u-${runId}.png`;

    await clickUnique(page.getByRole("button", { name: "文件存储", exact: true }), "storage nav button");
    const storageForm = page.locator("form.stack").filter({ hasText: "Create bucket" });
    const formCount = await storageForm.count();
    if (formCount !== 1) {
      throw new Error(`storage form expected 1 match, found ${formCount}.`);
    }
    const inputs = storageForm.locator("input");
    if ((await inputs.count()) !== 2) {
      throw new Error("storage form should expose bucket and object path inputs.");
    }
    await inputs.nth(0).fill(bucketName, { timeout: timeoutMs });
    await inputs.nth(1).fill(objectPath, { timeout: timeoutMs });

    await clickUnique(storageForm.getByRole("button", { name: "Create bucket", exact: true }), "create bucket button");
    await waitForVisible(page.getByText(bucketName), "created bucket row");

    await clickUnique(storageForm.getByRole("button", { name: "Upload URL", exact: true }), "upload URL button");
    await waitForVisible(page.getByText("Upload URL created."), "upload URL success notice");
    const uploadCommand = await page.locator("pre.prompt-output").filter({ hasText: "curl -X PUT" }).textContent();
    if (!uploadCommand?.includes('content-type: image/png')) {
      throw new Error(`Upload curl does not include the required content-type header: ${uploadCommand}`);
    }
    const uploadUrl = extractFirstUrl(uploadCommand, "upload command");

    const uploadResponse = await fetch(uploadUrl, {
      method: "PUT",
      headers: {
        "content-type": "image/png"
      },
      body: uploadBytes
    });
    if (!uploadResponse.ok) {
      throw new Error(`Signed upload URL returned ${uploadResponse.status}.`);
    }

    await clickUnique(storageForm.getByRole("button", { name: "Confirm", exact: true }), "confirm upload button");
    await waitForVisible(page.getByText("Upload confirmed."), "upload confirmed notice");
    await waitForVisible(page.getByText(objectPath, { exact: true }), "confirmed object row");
    await waitForVisible(page.getByText(`${uploadBytes.length} bytes`, { exact: true }), "confirmed object size");

    await clickUnique(storageForm.getByRole("button", { name: "Download URL", exact: true }), "download URL button");
    await waitForVisible(page.getByText("Download URL created."), "download URL success notice");
    const downloadUrlText = await page
      .locator("pre.prompt-output")
      .filter({ hasText: "http" })
      .filter({ hasNotText: "curl -X PUT" })
      .textContent();
    const downloadUrl = extractFirstUrl(downloadUrlText ?? "", "download URL output");
    const downloadResponse = await fetch(downloadUrl);
    if (!downloadResponse.ok) {
      throw new Error(`Signed download URL returned ${downloadResponse.status}.`);
    }
    const downloaded = new Uint8Array(await downloadResponse.arrayBuffer());
    if (downloaded.length !== uploadBytes.length) {
      throw new Error(`Downloaded object length ${downloaded.length} did not match uploaded length ${uploadBytes.length}.`);
    }

    await clickUnique(page.getByRole("button", { name: "Copy download URL", exact: true }), "copy download URL button");
    await waitForVisible(page.getByText("已复制到剪贴板。"), "download copy success notice");
    const copied = await page.evaluate(() => window.__basevoraCopiedTexts.at(-1) ?? "");
    if (!copied.includes(downloadUrl)) {
      throw new Error("Copy download URL did not put the signed URL on the clipboard.");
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
      email: project.email,
      projectName: project.projectName,
      bucketName,
      objectPath,
      copiedDownloadUrl: copied.slice(0, 120),
      screenshotPath
    };
    const detail = `Created ${bucketName}, uploaded and confirmed ${objectPath}, generated a download URL, and copied it from the Storage UI.`;
    await recordSmokeResult(smokeId, "passed", "Dashboard storage browser smoke passed", detail);
    console.log("Dashboard storage browser smoke passed.");
    console.log(JSON.stringify(summary, null, 2));
  } finally {
    await context.close();
    await browser.close();
  }
}

try {
  await runStorageSmoke();
} catch (error) {
  if (!error?.smokeRecorded) {
    await recordSmokeResult(
      smokeId,
      "failed",
      "Dashboard storage browser smoke failed",
      detailForError(error)
    );
  }
  throw error;
}
