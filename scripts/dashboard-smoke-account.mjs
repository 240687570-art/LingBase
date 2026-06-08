export async function provisionSmokePlatformAccount({
  apiUrl,
  email,
  password,
  controlPlaneToken = process.env.LINGBASE_CONTROL_PLANE_TOKEN
}) {
  const runtimeResponse = await fetch(`${apiUrl}/v0/runtime/status`);
  if (!runtimeResponse.ok) {
    throw new Error(`Runtime status returned ${runtimeResponse.status}.`);
  }

  const runtimePayload = await runtimeResponse.json();
  if (runtimePayload?.data?.platform?.publicSignupEnabled) {
    return { mode: "public-signup" };
  }

  const headers = new Headers({ "content-type": "application/json" });
  if (controlPlaneToken) {
    headers.set("x-lingbase-control-plane-token", controlPlaneToken);
  }

  const response = await fetch(`${apiUrl}/v0/platform/accounts`, {
    method: "POST",
    headers,
    body: JSON.stringify({
      email,
      password,
      plan: "free"
    })
  });

  if (!response.ok) {
    const detail = await response.text();
    throw new Error(
      [
        `Unable to create invited smoke account: ${response.status}.`,
        "Set LINGBASE_CONTROL_PLANE_TOKEN for protected environments or enable PUBLIC_SIGNUP_ENABLED for public signup smoke.",
        detail
      ].join(" ")
    );
  }

  return { mode: "control-plane-account" };
}

export async function waitForProjectOption(page, projectName, timeoutMs) {
  await page.waitForFunction(
    (name) => Array.from(document.querySelectorAll("option")).some((option) => option.textContent === name),
    projectName,
    { timeout: timeoutMs }
  );
}
