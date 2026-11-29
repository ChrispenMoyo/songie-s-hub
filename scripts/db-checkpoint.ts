/**
 * Checkpoints the SQLite write-ahead log into the main database file,
 * then truncates the WAL.
 *
 * Why this exists: with `journal_mode = WAL` (the app's default), recent
 * writes can live only in `songies-hub.db-wal`. A deployment that ships
 * just the `.db` file — or a backup taken while the app is running —
 * silently misses those writes. Run this before packaging/deploying the
 * database (and ideally stop the app first so the checkpoint is complete).
 *
 * Usage: pnpm db:checkpoint
 */
import Database from "better-sqlite3";
import { getEnv } from "../src/lib/env";

const env = getEnv();
const db = new Database(env.databasePath);

const result = db.pragma("wal_checkpoint(TRUNCATE)");
const [{ busy, log, checkpointed }] = result as { busy: number; log: number; checkpointed: number }[];
if (busy !== 0 || checkpointed !== log) {
  console.warn(
    `Warning: checkpoint did not fully drain the WAL (busy=${busy}, log=${log}, checkpointed=${checkpointed}). ` +
      "Another process is likely holding the database — stop the app and re-run.",
  );
  process.exitCode = 1;
} else {
  console.log(`WAL checkpointed into ${env.databasePath} (${log} frame(s) applied).`);
}

db.close();
