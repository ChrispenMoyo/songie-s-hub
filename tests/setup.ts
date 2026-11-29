/**
 * Test bootstrap: runs migrations + seed against an in-memory database and
 * exposes helpers for the integration tests. Imported via --import before
 * the test runner starts.
 */
import { and, eq } from "drizzle-orm";
import { readFileSync } from "node:fs";
import path from "node:path";
import { sql } from "drizzle-orm";

// Next's types mark NODE_ENV as read-only; tests must set it explicitly.
const env = process.env as Record<string, string | undefined>;
env.NODE_ENV = "test";
env.DATABASE_PATH = ":memory:";
env.MEDIA_STORAGE = "local";
env.MEDIA_LOCAL_DIR = "./data/test-media";

import { getDb, closeDb } from "../src/lib/db";
import { ensureSearchSchema } from "../src/lib/server/search-schema";

export function setupTestDb(): void {
  const db = getDb();
  const drizzleDir = path.resolve(process.cwd(), "drizzle");
  const journal = JSON.parse(
    readFileSync(path.join(drizzleDir, "meta", "_journal.json"), "utf8"),
  ) as { entries: { idx: number; tag: string }[] };

  for (const entry of [...journal.entries].sort((a, b) => a.idx - b.idx)) {
    const file = readFileSync(path.join(drizzleDir, `${entry.tag}.sql`), "utf8");
    for (const statement of file.split("--> statement-breakpoint")) {
      const trimmed = statement.trim();
      if (trimmed) db.run(sql.raw(trimmed));
    }
  }
  ensureSearchSchema(db);
}

export { getDb, closeDb, eq, and };
