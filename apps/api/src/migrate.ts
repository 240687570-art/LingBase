/**
 * Database migration runner.
 *
 * Reads versioned SQL files from infra/postgres/migrations/ and applies them
 * in order. A tracking table (_migrations) ensures each migration runs once.
 *
 * Usage:
 *   import { runMigrations } from "./migrate.js";
 *   await runMigrations(pool);
 */
import type { Pool } from "pg";
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const migrationsDir = path.resolve(__dirname, "..", "..", "..", "..", "infra", "postgres", "migrations");

export interface MigrationResult {
  file: string;
  applied: boolean;
  error?: string;
}

export async function runMigrations(
  pool: Pool,
  options: { migrationsDir?: string; log?: (msg: string) => void } = {}
): Promise<MigrationResult[]> {
  const dir = options.migrationsDir ?? migrationsDir;
  const log = options.log ?? (() => {});

  // Ensure tracking table
  await pool.query(`
    create table if not exists lingbase_control._migrations (
      id serial primary key,
      name text not null unique,
      applied_at timestamptz not null default now()
    );
  `);

  // Read migration files
  let files: string[];
  try {
    files = (await readdir(dir))
      .filter((file) => /^\d{3}_.+\.sql$/.test(file))
      .sort();
  } catch {
    log(`Migration directory not found: ${dir}. Skipping migrations.`);
    return [];
  }

  // Get already-applied migrations
  const { rows: applied } = await pool.query<{ name: string }>(
    "select name from lingbase_control._migrations"
  );
  const appliedSet = new Set(applied.map((row) => row.name));

  const results: MigrationResult[] = [];

  for (const file of files) {
    if (appliedSet.has(file)) {
      results.push({ file, applied: false });
      continue;
    }

    const sql = await readFile(path.join(dir, file), "utf8");
    try {
      await pool.query("begin");
      await pool.query(sql);
      await pool.query("insert into lingbase_control._migrations (name) values ($1)", [file]);
      await pool.query("commit");
      log(`Migration applied: ${file}`);
      results.push({ file, applied: true });
    } catch (error) {
      await pool.query("rollback").catch(() => {});
      const message = error instanceof Error ? error.message : "Unknown error";
      log(`Migration FAILED: ${file} - ${message}`);
      results.push({ file, applied: false, error: message });
      // Stop on first failure
      break;
    }
  }

  return results;
}
