import { Pool } from "pg";
import type { ApiConfig } from "./config.js";
import { runMigrations } from "./migrate.js";

export function createDbPool(config: ApiConfig): Pool {
  return new Pool({
    connectionString: config.databaseUrl,
    max: 10
  });
}

/**
 * Ensure the control plane schema is up to date.
 * Runs versioned migrations from infra/postgres/migrations/.
 * Falls back to inline DDL for backwards compatibility in development.
 */
export async function ensureControlPlaneSchema(pool: Pool): Promise<void> {
  const results = await runMigrations(pool);

  const failed = results.filter((r) => r.error);
  if (failed.length > 0) {
    const messages = failed.map((r) => `${r.file}: ${r.error}`).join("; ");
    throw new Error(`Database migration failed: ${messages}`);
  }

  const applied = results.filter((r) => r.applied).length;
  if (applied > 0) {
    return;
  }

  // No migrations needed (already applied or no migration directory)
}
