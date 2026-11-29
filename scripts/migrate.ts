/**
 * Applies SQL migrations in ./drizzle (ordered by the drizzle journal) and
 * then ensures the search schema (tsvector triggers) exists. Tracks applied
 * tags in a `_migrations` table so it is safe to run repeatedly.
 *
 * Uses the direct (unpooled) database URL when available — migrations are
 * a rare, heavyweight operation, not something serverless traffic needs.
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import { sql } from "drizzle-orm";
import { closeDb, getMigrationDb } from "../src/lib/db";
import { ensureSearchSchema } from "../src/lib/server/search-schema";
import { splitSqlStatements } from "../src/lib/server/sql-split";

async function main(): Promise<void> {
  const db = getMigrationDb();
  await db.execute(sql`create table if not exists _migrations (
    tag text primary key,
    applied_at timestamptz not null
  )`);

  const drizzleDir = path.resolve(process.cwd(), "drizzle");
  const journalPath = path.join(drizzleDir, "meta", "_journal.json");
  const journal = JSON.parse(readFileSync(journalPath, "utf8")) as {
    entries: { idx: number; tag: string }[];
  };
  const entries = [...journal.entries].sort((a, b) => a.idx - b.idx);

  const appliedRows = await db.execute<{ tag: string }>(sql`select tag from _migrations`);
  const applied = new Set(appliedRows.map((row) => row.tag));

  let appliedCount = 0;
  for (const entry of entries) {
    if (applied.has(entry.tag)) continue;
    const file = readFileSync(path.join(drizzleDir, `${entry.tag}.sql`), "utf8");
    const statements = splitSqlStatements(file);
    if (statements.length === 0) continue;

    await db.transaction(async (tx) => {
      for (const statement of statements) {
        await tx.execute(sql.raw(statement));
      }
      await tx.execute(sql`insert into _migrations (tag, applied_at) values (${entry.tag}, now())`);
    });
    appliedCount += 1;
    console.log(`applied ${entry.tag}`);
  }

  await ensureSearchSchema(db);
  console.log(`migrations up to date (${appliedCount} new).`);
}

try {
  await main();
} catch (error) {
  console.error("migration failed:", error);
  process.exitCode = 1;
} finally {
  await closeDb();
}
