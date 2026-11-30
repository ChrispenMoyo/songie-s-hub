/**
 * Storage abstraction for uploaded media. Two drivers:
 *  - local: files on a persistent disk directory
 *  - s3:    any S3-compatible object store (AWS S3, Cloudflare R2, MinIO)
 *
 * Keys are driver-relative, e.g. `uploads/2026/11/<ulid>.webp`. A key is
 * always validated against a strict pattern before use — it is never
 * taken from client input verbatim.
 */

import { createHash, createHmac } from "node:crypto";
import { mkdir, readFile, stat, unlink, writeFile } from "node:fs/promises";
import path from "node:path";
import { getEnv } from "../env";
import { AppError } from "../errors";
import { ulid } from "../id";

/** Keys this app ever produces: `uploads/<yyyy>/<mm>/<ulid>.webp`. */
const KEY_PATTERN = /^uploads\/\d{4}\/\d{2}\/[0-9A-HJKMNP-TV-Z]{26}\.webp$/;

export function isValidMediaKey(key: string): boolean {
  return KEY_PATTERN.test(key);
}

export function buildMediaKey(now: Date = new Date()): string {
  const year = String(now.getUTCFullYear());
  const month = String(now.getUTCMonth() + 1).padStart(2, "0");
  return `uploads/${year}/${month}/${ulid(now)}.webp`;
}

export interface StoredObject {
  key: string;
  /** Permanent public URL for <img>/next/image. */
  url: string;
}

/** Public URL for a stored key, regardless of driver. */
export function mediaUrl(key: string): string {
  if (!isValidMediaKey(key)) {
    // Fail loudly in development, quietly in production logs.
    throw new AppError(`Invalid media key: ${key.slice(0, 40)}`);
  }
  return `/media/${key}`;
}

export async function putObject(key: string, data: Buffer): Promise<StoredObject> {
  if (!isValidMediaKey(key)) throw new AppError("Invalid media key.");
  const env = getEnv();
  if (env.mediaStorage === "s3" && env.s3) {
    await s3Put(env.s3, key, data);
  } else {
    const target = path.resolve(env.mediaLocalDir, key);
    // Defence in depth: the resolved path must stay inside the media dir.
    if (!target.startsWith(path.resolve(env.mediaLocalDir) + path.sep)) {
      throw new AppError("Invalid media path.");
    }
    await mkdir(path.dirname(target), { recursive: true });
    await writeFile(target, data);
  }
  return { key, url: mediaUrl(key) };
}

export async function getObject(key: string): Promise<Buffer | null> {
  if (!isValidMediaKey(key)) return null;
  const env = getEnv();
  if (env.mediaStorage === "s3" && env.s3) {
    return s3Get(env.s3, key);
  }
  const target = path.resolve(env.mediaLocalDir, key);
  if (!target.startsWith(path.resolve(env.mediaLocalDir) + path.sep)) return null;
  try {
    return await readFile(target);
  } catch {
    return null;
  }
}

export async function objectExists(key: string): Promise<boolean> {
  if (!isValidMediaKey(key)) return false;
  const env = getEnv();
  if (env.mediaStorage === "s3" && env.s3) {
    // The signature must cover the exact method: a HEAD request signed as
    // GET fails the signature check on R2/S3.
    const url = await s3SignedUrl(env.s3, key, "HEAD", 60);
    try {
      const response = await fetch(url, { method: "HEAD" });
      return response.ok;
    } catch {
      return false;
    }
  }
  const target = path.resolve(env.mediaLocalDir, key);
  if (!target.startsWith(path.resolve(env.mediaLocalDir) + path.sep)) return false;
  try {
    await stat(target);
    return true;
  } catch {
    return false;
  }
}

export async function deleteObject(key: string): Promise<void> {
  if (!isValidMediaKey(key)) return;
  const env = getEnv();
  if (env.mediaStorage === "s3" && env.s3) {
    await s3Delete(env.s3, key);
    return;
  }
  const target = path.resolve(env.mediaLocalDir, key);
  if (!target.startsWith(path.resolve(env.mediaLocalDir) + path.sep)) return;
  try {
    await unlink(target);
  } catch {
    // Already gone — treat as success.
  }
}

/* ────────────────────────────────────────────────────────────────
 *  S3 driver (SigV4, implemented with node:crypto — no SDK)
 * ──────────────────────────────────────────────────────────────── */

type S3Config = NonNullable<ReturnType<typeof getEnv>["s3"]>;

function sha256Hex(data: Buffer | string): string {
  return createHash("sha256").update(data).digest("hex");
}

function hmac(key: Buffer | string, data: string): Buffer {
  return createHmac("sha256", key).update(data).digest();
}

function encodeRfc3986(text: string): string {
  return encodeURIComponent(text).replace(
    /[!'()*]/g,
    (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`,
  );
}

export function s3ObjectUrl(cfg: S3Config, key: string): string {
  const encoded = key.split("/").map(encodeRfc3986).join("/");
  if (cfg.forcePathStyle) {
    return `${cfg.endpoint}/${cfg.bucket}/${encoded}`;
  }
  const host = new URL(cfg.endpoint).host;
  return `${new URL(cfg.endpoint).protocol}//${cfg.bucket}.${host}/${encoded}`;
}

export async function s3SignedUrl(cfg: S3Config, key: string, method: "GET" | "HEAD" | "PUT" | "DELETE", expiresSec: number): Promise<string> {
  const url = new URL(s3ObjectUrl(cfg, key));
  const now = new Date();
  const amzDate = `${now.toISOString().replace(/[:-]|\.\d{3}/g, "")}`; // yyyyMMddTHHmmssZ
  const dateStamp = amzDate.slice(0, 8);

  url.searchParams.set("X-Amz-Algorithm", "AWS4-HMAC-SHA256");
  url.searchParams.set("X-Amz-Credential", `${cfg.accessKeyId}/${dateStamp}/${cfg.region}/s3/aws4_request`);
  url.searchParams.set("X-Amz-Date", amzDate);
  url.searchParams.set("X-Amz-Expires", String(expiresSec));
  url.searchParams.set("X-Amz-SignedHeaders", "host");

  const canonicalRequest = [
    method,
    url.pathname,
    [...url.searchParams.entries()].map(([k, v]) => `${encodeRfc3986(k)}=${encodeRfc3986(v)}`).sort().join("&"),
    `host:${url.host}\n`,
    "host",
    "UNSIGNED-PAYLOAD",
  ].join("\n");

  const scope = `${dateStamp}/${cfg.region}/s3/aws4_request`;
  const stringToSign = ["AWS4-HMAC-SHA256", amzDate, scope, sha256Hex(canonicalRequest)].join("\n");

  const signingKey = hmac(hmac(hmac(hmac(`AWS4${cfg.secretAccessKey}`, dateStamp), cfg.region), "s3"), "aws4_request");
  const signature = createHmac("sha256", signingKey).update(stringToSign).digest("hex");

  url.searchParams.set("X-Amz-Signature", signature);
  return url.toString();
}

async function s3Put(cfg: S3Config, key: string, data: Buffer): Promise<void> {
  const url = await s3SignedUrl(cfg, key, "PUT", 300);
  const response = await fetch(url, { method: "PUT", body: new Uint8Array(data) });
  if (!response.ok) {
    throw new AppError(`Media upload failed (storage responded ${response.status}).`);
  }
}

async function s3Get(cfg: S3Config, key: string): Promise<Buffer | null> {
  const url = await s3SignedUrl(cfg, key, "GET", 300);
  const response = await fetch(url);
  if (!response.ok) return null;
  return Buffer.from(await response.arrayBuffer());
}

async function s3Delete(cfg: S3Config, key: string): Promise<void> {
  const url = await s3SignedUrl(cfg, key, "DELETE", 300);
  await fetch(url, { method: "DELETE" });
}
