import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname } from "node:path";
import { fileURLToPath } from "node:url";

export const smokeResultPath = fileURLToPath(new URL("../docs/operations/smoke-check-results.json", import.meta.url));

async function readExistingResults() {
  try {
    return JSON.parse(await readFile(smokeResultPath, "utf8"));
  } catch {
    return {};
  }
}

export async function recordSmokeResult(id, status, summary, detail) {
  const existingResults = await readExistingResults();
  const previous = existingResults[id] ?? {};
  const nextResult = {
    status,
    checkedAt: new Date().toISOString(),
    summary,
    detail
  };
  const previousHistory = Array.isArray(previous.history) ? previous.history : [];

  const payload = {
    ...existingResults,
    [id]: {
      ...nextResult,
      history: [nextResult, ...previousHistory].slice(0, 5)
    }
  };

  await mkdir(dirname(smokeResultPath), { recursive: true });
  await writeFile(smokeResultPath, `${JSON.stringify(payload, null, 2)}\n`);
}
