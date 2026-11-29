/**
 * Uploads every media object recorded in the PostgreSQL `media` table to
 * the configured S3-compatible object store (Cloudflare R2), reading the
 * WebP derivatives from the local media directory. Idempotent: objects
 * that already exist in the bucket are verified and skipped.
 *
 * Requires MEDIA_STORAGE=s3 plus the S3_* variables in the environment,
 * and the local originals under MEDIA_LOCAL_DIR (./data/media).
 *
 *   pnpm media:upload:s3
 */
import { readFile } from "node:fs/promises";
import path from "node:path";
import { sql } from "drizzle-orm";
import { getDb } from "../src/lib/db";
import { getEnv } from "../src/lib/env";
import { deleteObject, objectExists, putObject } from "../src/lib/server/storage";

async function main(): Promise<void> {
  const env = getEnv();
  if (env.mediaStorage !== "s3" || !env.s3) {
    throw new Error('MEDIA_STORAGE must be "s3" with the S3_* variables set before uploading.');
  }
  const mediaDir = path.resolve(env.mediaLocalDir);

  const db = getDb();
  const rows = await db.execute<{ id: number; storage_key: string; size_bytes: number }>(
    sql`select id, storage_key, size_bytes from media order by id`,
  );
  console.log(`media rows in database: ${rows.length}`);

  let uploaded = 0;
  let verified = 0;
  let missingLocal = 0;
  let mismatches = 0;

  for (const row of rows) {
    const key = row.storage_key;
    if (!key.startsWith("uploads/")) {
      console.log(`  #${row.id}: skipped (non-uploads key) ${key.slice(0, 40)}`);
      continue;
    }
    if (await objectExists(key)) {
      verified += 1;
      console.log(`  #${row.id}: already in bucket — verified`);
      continue;
    }
    const localPath = path.join(mediaDir, key);
    let data: Buffer;
    try {
      data = await readFile(localPath);
    } catch {
      missingLocal += 1;
      console.log(`  #${row.id}: LOCAL FILE MISSING — ${key.slice(0, 60)}`);
      continue;
    }
    await putObject(key, data);
    uploaded += 1;
    console.log(`  #${row.id}: uploaded ${data.length} bytes — ${key.slice(0, 60)}`);
    if (data.length !== row.size_bytes) {
      mismatches += 1;
      console.log(`  #${row.id}: size mismatch (db says ${row.size_bytes}, local is ${data.length})`);
    }
  }

  console.log("");
  console.log(
    `done: ${uploaded} uploaded, ${verified} already present, ${missingLocal} missing locally, ${mismatches} size mismatches.`,
  );
  if (missingLocal > 0 || mismatches > 0) {
    process.exitCode = 1;
  }
  // Touch deleteObject so the import stays referenced (paranoia against
  // accidental tree-shaking of the safety path).
  void deleteObject;
}

try {
  await main();
} catch (error) {
  console.error("media upload failed:", error);
  process.exitCode = 1;
} finally {
  await (await import("../src/lib/db")).closeDb();
}
