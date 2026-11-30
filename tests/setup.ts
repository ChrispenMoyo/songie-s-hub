/**
 * Test bootstrap for the PostgreSQL integration tests. Imported via
 * --import before the test runner starts. The database is a disposable
 * PostgreSQL database (Neon test branch — set TEST_DATABASE_URL, or fall
 * back to DATABASE_URL): migrations and the search schema are applied
 * idempotently, then all business tables are truncated so every test file
 * starts from a clean, freshly-seeded state.
 */
import { readFileSync } from "node:fs";
import path from "node:path";

// Next's types mark NODE_ENV as read-only; tests must set it explicitly.
const env = process.env as Record<string, string | undefined>;
env.NODE_ENV = "test";
env.MEDIA_STORAGE = "local";
env.MEDIA_LOCAL_DIR = "./data/test-media";

import { sql } from "drizzle-orm";
import { getDb, closeDb } from "../src/lib/db";
import { ensureSearchSchema } from "../src/lib/server/search-schema";
import { splitSqlStatements } from "../src/lib/server/sql-split";

export const TEST_DATABASE_URL =
  process.env.TEST_DATABASE_URL ?? process.env.DATABASE_URL ?? "";

const BUSINESS_TABLES = [
  "product_images",
  "product_option_values",
  "product_options",
  "products",
  "subcategories",
  "categories",
  "service_images",
  "design_services",
  "enquiries",
  "media",
  "admin_sessions",
  "admin_users",
  "slug_redirects",
  "store_settings",
];

export function setupTestDb(): void {
  if (!TEST_DATABASE_URL) {
    throw new Error(
      "PostgreSQL integration tests need a disposable database. Set TEST_DATABASE_URL (recommended: a Neon branch) or DATABASE_URL.",
    );
  }
  env.DATABASE_URL = TEST_DATABASE_URL;
}

/** Applies migrations + search schema, then truncates all business tables. */
export async function resetTestDb(): Promise<void> {
  const db = getDb();
  const drizzleDir = path.resolve(process.cwd(), "drizzle");
  const journal = JSON.parse(
    readFileSync(path.join(drizzleDir, "meta", "_journal.json"), "utf8"),
  ) as { entries: { idx: number; tag: string }[] };

  await db.execute(sql`create table if not exists _migrations (
    tag text primary key,
    applied_at timestamptz not null
  )`);
  const appliedRows = await db.execute<{ tag: string }>(sql`select tag from _migrations`);
  const applied = new Set(appliedRows.map((row) => row.tag));
  for (const entry of [...journal.entries].sort((a, b) => a.idx - b.idx)) {
    if (applied.has(entry.tag)) continue;
    const file = readFileSync(path.join(drizzleDir, `${entry.tag}.sql`), "utf8");
    for (const statement of splitSqlStatements(file)) {
      await db.execute(sql.raw(statement));
    }
    await db.execute(sql`insert into _migrations (tag, applied_at) values (${entry.tag}, now())`);
  }
  await ensureSearchSchema(db);

  for (const table of BUSINESS_TABLES) {
    await db.execute(sql.raw(`truncate table "${table}" restart identity cascade`));
  }
}

export { getDb, closeDb, sql };
