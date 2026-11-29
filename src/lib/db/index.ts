import betterSqlite3 from "better-sqlite3";
import { drizzle, type BetterSQLite3Database } from "drizzle-orm/better-sqlite3";
import { mkdirSync } from "node:fs";
import path from "node:path";
import { getEnv } from "../env";
import * as schema from "./schema";

export type Db = BetterSQLite3Database<typeof schema>;

/**
 * Stored on `globalThis` so Next's dev-server hot reloading reuses one
 * connection instead of opening a new file handle on every recompile.
 */
interface DbStore {
  __songiesHubDb?: Db;
  __songiesHubSqlite?: betterSqlite3.Database;
}
const globalStore = globalThis as unknown as DbStore;

export function getDb(): Db {
  if (globalStore.__songiesHubDb) return globalStore.__songiesHubDb;

  const { databasePath } = getEnv();
  const isMemory = databasePath === ":memory:";
  if (!isMemory) {
    mkdirSync(path.dirname(path.resolve(databasePath)), { recursive: true });
  }

  const sqlite = new betterSqlite3(databasePath);
  sqlite.pragma("foreign_keys = ON");
  // WAL allows shoppers to keep reading while an admin writes.
  sqlite.pragma("journal_mode = WAL");
  sqlite.pragma("busy_timeout = 5000");
  sqlite.pragma("synchronous = NORMAL");

  const db = drizzle(sqlite, { schema });
  globalStore.__songiesHubDb = db;
  globalStore.__songiesHubSqlite = sqlite;
  return db;
}

/** Closes the connection. Only used by CLI scripts and tests. */
export function closeDb(): void {
  const sqlite = globalStore.__songiesHubSqlite;
  if (!sqlite) return;
  delete globalStore.__songiesHubDb;
  delete globalStore.__songiesHubSqlite;
  sqlite.close();
}
