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
  const payload = {
    ...(await readExistingResults()),
    [id]: {
      status,
      checkedAt: new Date().toISOString(),
      summary,
      detail
    }
  };

  await mkdir(dirname(smokeResultPath), { recursive: true });
  await writeFile(smokeResultPath, `${JSON.stringify(payload, null, 2)}\n`);
}
