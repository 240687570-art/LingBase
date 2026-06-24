import { Pool } from "pg";
import { runMigrations } from "../apps/api/src/migrate.js";

const databaseUrl = process.env.DATABASE_URL ?? process.env.LINGBASE_DATABASE_URL;

if (!databaseUrl) {
  console.error("Error: DATABASE_URL environment variable is required.");
  console.error("Usage: DATABASE_URL=postgres://... npm run migrate");
  process.exit(1);
}

async function main() {
  const pool = new Pool({ connectionString: databaseUrl, max: 2 });

  try {
    console.log("Running database migrations...");
    const results = await runMigrations(pool, { log: console.log });

    const applied = results.filter((r) => r.applied);
    const failed = results.filter((r) => r.error);
    const skipped = results.filter((r) => !r.applied && !r.error);

    if (applied.length > 0) {
      console.log(`\nApplied ${applied.length} migration(s):`);
      for (const r of applied) console.log(`  + ${r.file}`);
    }

    if (failed.length > 0) {
      console.error(`\nFailed migration(s):`);
      for (const r of failed) console.error(`  x ${r.file}: ${r.error}`);
      process.exit(1);
    }

    if (applied.length === 0 && failed.length === 0) {
      console.log("No pending migrations. Database is up to date.");
    }

    if (skipped.length > 0) {
      console.log(`\n${skipped.length} previously applied migration(s) skipped.`);
    }
  } finally {
    await pool.end();
  }
}

main().catch((error) => {
  console.error("Migration failed:", error);
  process.exit(1);
});
