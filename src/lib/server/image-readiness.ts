/**
 * Derived image-readiness model. Approval state lives per image row
 * (`product_images.approval_status`); a product's readiness is derived
 * from the set of its image rows, so there is a single source of truth:
 *   - no rows                 → missing
 *   - primary row approved    → approved   (publishable)
 *   - primary rejected/needs-replacement or no primary, rest approved → rejected / replacement / pending
 * `MISSING` is never stored — it is the absence of rows.
 */
import { and, asc, eq, inArray, sql } from "drizzle-orm";
import { getDb } from "../db";
import { media, productImages, products } from "../db/schema";
import type { ProductImageReadiness, ProductImageStatus } from "../constants";
import { PRODUCT_IMAGE_STATUSES } from "../constants";

export function isProductImageStatus(value: string): value is ProductImageStatus {
  return (PRODUCT_IMAGE_STATUSES as readonly string[]).includes(value);
}

/**
 * Readiness for one product from its image rows (ordered by gallery order).
 * The primary image is `sortOrder` 0; when no row holds 0, the first row
 * acts as primary (matches storefront primary selection).
 */
export function readinessFromImageRows(rows: { sortOrder: number; approvalStatus: string }[]): ProductImageReadiness {
  if (rows.length === 0) return "missing";
  const ordered = [...rows].sort((a, b) => a.sortOrder - b.sortOrder);
  const primary = ordered[0]!;
  const statuses = new Set(ordered.map((row) => row.approvalStatus));
  if (primary.approvalStatus === "approved") return "approved";
  if (primary.approvalStatus === "rejected") return "rejected";
  if (primary.approvalStatus === "replacement_needed") return "replacement";
  // Primary still pending: an approved secondary exists?  → pending
  if (statuses.has("approved")) return "pending";
  return "pending";
}

export interface ProductImageSummary {
  readiness: ProductImageReadiness;
  imageCount: number;
  approvedCount: number;
  primaryUrl: string | null;
  primaryStatus: ProductImageStatus | null;
}

/**
 * One query per page of products: fetches every image row for the given
 * product ids plus the media keys, and derives per-product readiness.
 */
export function summarizeProductImages(productIds: number[]): Map<number, ProductImageSummary> {
  const summaries = new Map<number, ProductImageSummary>();
  for (const id of productIds) {
    summaries.set(id, { readiness: "missing", imageCount: 0, approvedCount: 0, primaryUrl: null, primaryStatus: null });
  }
  if (productIds.length === 0) return summaries;

  const rows = getDb()
    .select({
      productId: productImages.productId,
      sortOrder: productImages.sortOrder,
      approvalStatus: productImages.approvalStatus,
      storageKey: media.storageKey,
    })
    .from(productImages)
    .innerJoin(media, eq(productImages.mediaId, media.id))
    .where(inArray(productImages.productId, productIds))
    .orderBy(asc(productImages.productId), asc(productImages.sortOrder), asc(productImages.id))
    .all();

  for (const row of rows) {
    const summary = summaries.get(row.productId);
    if (!summary) continue;
    summary.imageCount += 1;
    if (row.approvalStatus === "approved") summary.approvedCount += 1;
    if (summary.primaryUrl === null) {
      // First row in gallery order is the effective primary.
      summary.primaryUrl = `/media/${row.storageKey}`;
      summary.primaryStatus = row.approvalStatus as ProductImageStatus;
    }
  }
  for (const [id, rowsFor] of groupBy(rows, (row) => row.productId)) {
    const summary = summaries.get(id);
    if (summary) summary.readiness = readinessFromImageRows(rowsFor);
  }
  return summaries;
}

function groupBy<T>(items: T[], key: (item: T) => number): Map<number, T[]> {
  const map = new Map<number, T[]>();
  for (const item of items) {
    const k = key(item);
    const list = map.get(k);
    if (list) list.push(item);
    else map.set(k, [item]);
  }
  return map;
}

/** Readiness of a single product (or `missing` when the product doesn't exist). */
export function productImageReadiness(productId: number): ProductImageReadiness {
  const rows = getDb()
    .select({ sortOrder: productImages.sortOrder, approvalStatus: productImages.approvalStatus })
    .from(productImages)
    .where(eq(productImages.productId, productId))
    .orderBy(asc(productImages.sortOrder), asc(productImages.id))
    .all();
  return readinessFromImageRows(rows);
}

/** Readiness counts across all *published* products — real DB-derived numbers. */
export function publishedReadinessCounts(): Record<ProductImageReadiness, number> {
  const db = getDb();
  const counts: Record<ProductImageReadiness, number> = { missing: 0, pending: 0, approved: 0, rejected: 0, replacement: 0 };
  const rows = db
    .select({
      productId: products.id,
      sortOrder: productImages.sortOrder,
      approvalStatus: productImages.approvalStatus,
    })
    .from(products)
    .leftJoin(productImages, eq(productImages.productId, products.id))
    .where(eq(products.isActive, true))
    .orderBy(asc(products.id), asc(productImages.sortOrder), asc(productImages.id))
    .all();

  const grouped = groupBy(
    rows.filter((row): row is { productId: number; sortOrder: number; approvalStatus: ProductImageStatus } =>
      row.sortOrder !== null && row.approvalStatus !== null,
    ),
    (row) => row.productId,
  );
  for (const row of rows) {
    if (row.sortOrder === null) counts.missing += 1;
  }
  for (const [productId, productRows] of grouped) {
    void productId;
    counts[readinessFromImageRows(productRows)] += 1;
  }
  return counts;
}

/** DB check used by the publishing safeguard: does an approved primary image exist? */
export function hasApprovedPrimaryImage(productId: number): boolean {
  const approved = getDb()
    .select({ n: sql<number>`count(*)` })
    .from(productImages)
    .where(and(eq(productImages.productId, productId), eq(productImages.approvalStatus, "approved")))
    .get()?.n ?? 0;
  if (approved === 0) return false;
  const primary = getDb()
    .select({ approvalStatus: productImages.approvalStatus })
    .from(productImages)
    .where(eq(productImages.productId, productId))
    .orderBy(asc(productImages.sortOrder), asc(productImages.id))
    .get();
  return primary?.approvalStatus === "approved";
}
