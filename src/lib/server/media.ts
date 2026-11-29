import { eq, sql } from "drizzle-orm";
import sharp from "sharp";
import { getDb } from "../db";
import { categories, media, productImages, serviceImages } from "../db/schema";
import { AppError } from "../errors";
import { getStoreSettings } from "./settings";
import { buildMediaKey, deleteObject, putObject } from "./storage";

/** 10 MB source cap; uploads pass through a 12 MB server-action transport limit. */
export const MAX_UPLOAD_BYTES = 10 * 1024 * 1024;
/** Longest edge after normalisation. Keeps cards sharp without serving 4000 px originals. */
export const MAX_IMAGE_EDGE = 1600;

const ACCEPTED_MIME_TYPES = new Set(["image/jpeg", "image/png", "image/webp", "image/avif", "image/gif"]);

export interface UploadedImage {
  id: number;
  url: string;
  width: number;
  height: number;
}

/**
 * Validates, normalises (WebP, capped edge, EXIF-rotated) and stores one
 * upload, then records it in the media library. `sharp` sniffs the real
 * format from the bytes, so a renamed non-image is rejected by metadata.
 */
export async function uploadImage(
  file: File,
  input: { altText?: string; now?: Date } = {},
): Promise<UploadedImage> {
  if (!(file instanceof File) || file.size === 0) {
    throw new AppError("Choose an image to upload.");
  }
  if (file.size > MAX_UPLOAD_BYTES) {
    throw new AppError("Images must be 10 MB or smaller.");
  }
  if (file.type !== "" && !ACCEPTED_MIME_TYPES.has(file.type)) {
    throw new AppError("Use a JPG, PNG, WebP, AVIF or GIF image.");
  }
  const source = Buffer.from(await file.arrayBuffer());
  return ingestImage(source, { ...input, originalFileName: file.name });
}

/**
 * Normalises (WebP, capped edge, EXIF-rotated) and stores one
 * already-read image, then records it in the media library. Shared by the
 * admin upload flow and the owner-image integration CLI.
 */
export async function ingestImage(
  source: Buffer,
  input: { originalFileName?: string | null; altText?: string; now?: Date } = {},
): Promise<UploadedImage> {
  let output: Buffer;
  let width: number;
  let height: number;
  try {
    let pipeline = sharp(source, { failOn: "warning" }).rotate();
    const meta = await pipeline.metadata();
    if (!meta.width || !meta.height || !meta.format) {
      throw new Error("not an image");
    }
    if (meta.width > MAX_IMAGE_EDGE || meta.height > MAX_IMAGE_EDGE) {
      pipeline = pipeline.resize({
        width: meta.width >= meta.height ? MAX_IMAGE_EDGE : undefined,
        height: meta.height > meta.width ? MAX_IMAGE_EDGE : undefined,
        fit: "inside",
        withoutEnlargement: true,
      });
    }
    const result = await pipeline.webp({ quality: 82 }).toBuffer({ resolveWithObject: true });
    output = result.data;
    width = result.info.width;
    height = result.info.height;
  } catch {
    throw new AppError("That file could not be read as an image.");
  }

  const key = buildMediaKey(input.now);
  await putObject(key, output);
  try {
    const row = getDb()
      .insert(media)
      .values({
        storageKey: key,
        originalFileName: input.originalFileName?.slice(0, 200) || null,
        mimeType: "image/webp",
        sizeBytes: output.length,
        width,
        height,
        altText: (input.altText ?? "").slice(0, 300),
      })
      .returning({ id: media.id })
      .get();
    return { id: row.id, url: `/media/${key}`, width, height };
  } catch (error) {
    // The file was stored but never recorded — remove it so the media
    // directory never accumulates invisible orphans.
    void deleteObject(key);
    throw error;
  }
}

export interface MediaRow {
  id: number;
  storageKey: string;
  originalFileName: string | null;
  altText: string;
  width: number;
  height: number;
  sizeBytes: number;
  createdAt: Date;
}

export function listMedia(limit = 60, offset = 0): MediaRow[] {
  return getDb()
    .select({
      id: media.id,
      storageKey: media.storageKey,
      originalFileName: media.originalFileName,
      altText: media.altText,
      width: media.width,
      height: media.height,
      sizeBytes: media.sizeBytes,
      createdAt: media.createdAt,
    })
    .from(media)
    .orderBy(media.id)
    .limit(limit)
    .offset(offset)
    .all();
}

export function countMedia(): number {
  return getDb().get<{ n: number }>(sql`select count(*) as n from ${media}`)?.n ?? 0;
}

export function updateMediaAlt(mediaId: number, altText: string): void {
  getDb().update(media).set({ altText: altText.slice(0, 300) }).where(eq(media.id, mediaId)).run();
}

/** Media ids referenced anywhere: catalogue images plus the store logo/favicon. */
export function listUsedMediaIds(): Set<number> {
  const db = getDb();
  const used = new Set<number>();
  for (const row of db.select({ mediaId: productImages.mediaId }).from(productImages).all()) {
    used.add(row.mediaId);
  }
  for (const row of db.select({ mediaId: serviceImages.mediaId }).from(serviceImages).all()) {
    used.add(row.mediaId);
  }
  for (const row of db.select({ imageId: categories.imageMediaId }).from(categories).all()) {
    if (row.imageId !== null) used.add(row.imageId);
  }
  // Store settings keep logo/favicon ids inside a JSON document — they are
  // references too and must never be offered for deletion as "unused".
  const settings = getStoreSettings();
  if (settings.logoMediaId !== null) used.add(settings.logoMediaId);
  if (settings.faviconMediaId !== null) used.add(settings.faviconMediaId);
  return used;
}

/**
 * Deletes a library item only when nothing references it. Returns a
 * user-facing error message instead of throwing, for direct form use.
 */
export function deleteMediaIfUnused(mediaId: number): string | null {
  const db = getDb();
  const row = db.select().from(media).where(eq(media.id, mediaId)).get();
  if (!row) return "That image no longer exists.";

  // Every count(*) query returns a row, so each term must be summed —
  // chaining them with ?? would short-circuit on the first 0 and allow
  // deleting media that a service image or category still references.
  const usageCount =
    (db.select({ n: sql<number>`count(*)` }).from(productImages).where(eq(productImages.mediaId, mediaId)).get()?.n ?? 0) +
    (db.select({ n: sql<number>`count(*)` }).from(serviceImages).where(eq(serviceImages.mediaId, mediaId)).get()?.n ?? 0) +
    (db.select({ n: sql<number>`count(*)` }).from(categories).where(eq(categories.imageMediaId, mediaId)).get()?.n ?? 0);

  const settings = getStoreSettings();
  const isBrandAsset = settings.logoMediaId === mediaId || settings.faviconMediaId === mediaId;

  if (usageCount > 0 || isBrandAsset) {
    return "This image is still in use. Remove it from the product, service or category first.";
  }

  db.delete(media).where(eq(media.id, mediaId)).run();
  void deleteObject(row.storageKey);
  return null;
}

/** Count of media rows used by nothing, for the library's cleanup hint. */
export function countUnusedMedia(): number {
  const used = listUsedMediaIds();
  const all = getDb().select({ id: media.id }).from(media).all();
  return all.filter((row) => !used.has(row.id)).length;
}
