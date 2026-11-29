/**
 * Applies SQL migrations in ./drizzle (ordered by the drizzle journal) and
 * then ensures the FTS5 search schema exists. Tracks applied tags in a
 * `_migrations` table so it is safe to run repeatedly.
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import { sql } from "drizzle-orm";
import { closeDb, getDb } from "../src/lib/db";
import { ensureSearchSchema } from "../src/lib/server/search-schema";

function main(): void {
  const db = getDb();
  db.run(sql`create table if not exists _migrations (
    tag text primary key,
    applied_at integer not null
  )`);

  const drizzleDir = path.resolve(process.cwd(), "drizzle");
  const journalPath = path.join(drizzleDir, "meta", "_journal.json");
  const journal = JSON.parse(readFileSync(journalPath, "utf8")) as {
    entries: { idx: number; tag: string }[];
  };
  const entries = [...journal.entries].sort((a, b) => a.idx - b.idx);

  const applied = new Set(
    db.all<{ tag: string }>(sql`select tag from _migrations`).map((row) => row.tag),
  );

  let appliedCount = 0;
  for (const entry of entries) {
    if (applied.has(entry.tag)) continue;
    const filePath = path.join(drizzleDir, `${entry.tag}.sql`);
    const file = readFileSync(filePath, "utf8");
    const statements = file
      .split("--> statement-breakpoint")
      .map((statement) => statement.trim())
      .filter((statement) => statement.length > 0);

    db.transaction((tx) => {
      for (const statement of statements) {
        tx.run(sql.raw(statement));
      }
      tx.run(sql`insert into _migrations (tag, applied_at) values (${entry.tag}, ${Date.now()})`);
    });
    appliedCount += 1;
    console.log(`applied ${entry.tag}`);
  }

  ensureSearchSchema(db);
  console.log(`migrations up to date (${appliedCount} new).`);
}

try {
  main();
} catch (error) {
  console.error("migration failed:", error);
  process.exitCode = 1;
} finally {
  closeDb();
}
