/**
 * Node-runtime server bootstrap (Next.js instrumentation hook).
 *
 * On Vercel the serverless filesystem is read-only apart from /tmp, and the
 * deployment carries the SQLite database and optimised media as bundled
 * build assets. Before anything opens the database or serves a file, the
 * assets are copied into a writable directory and DATABASE_PATH /
 * MEDIA_LOCAL_DIR are pointed there. The copy is skipped on warm instances
 * that already have it.
 *
 * No-op everywhere else: local development, tests and self-hosted servers
 * read their own persistent disk directly.
 *
 * Lives in its own file, dynamically imported from `instrumentation.ts`
 * only when running on the Node.js runtime, so Edge/client bundles never
 * load `node:fs`.
 */
export async function registerNodeBootstrap(): Promise<void> {
  if (process.env.VERCEL !== "1") return;

  const { cpSync, existsSync, mkdirSync } = await import("node:fs");
  const path = (await import("node:path")).default;

  const store = globalThis as typeof globalThis & { __songiesHubBootstrapped?: boolean };
  if (store.__songiesHubBootstrapped) return;

  const sourceDir = path.resolve(process.cwd(), "data");
  const targetDir = "/tmp/songies-hub";
  const sourceDb = path.join(sourceDir, "songies-hub.db");
  const targetDb = path.join(targetDir, "songies-hub.db");
  const targetMedia = path.join(targetDir, "media");

  mkdirSync(targetDir, { recursive: true });

  if (!existsSync(targetDb) && existsSync(sourceDb)) {
    cpSync(sourceDb, targetDb);
  }
  if (!existsSync(targetMedia) && existsSync(path.join(sourceDir, "media"))) {
    // Only pipeline-produced WebP derivatives are deployed; the raw owner
    // uploads (PNGs) stay on the local machine.
    cpSync(path.join(sourceDir, "media"), targetMedia, {
      recursive: true,
      filter: (entry) => !entry.endsWith(".png"),
    });
  }

  process.env.DATABASE_PATH = targetDb;
  process.env.MEDIA_LOCAL_DIR = targetMedia;
  store.__songiesHubBootstrapped = true;
}
