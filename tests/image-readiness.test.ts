/**
 * Image readiness, publishing safeguard and media-safety tests (Phase B/D).
 * Runs against the in-memory database (tests/setup.ts); uploads land in
 * MEDIA_LOCAL_DIR (./data/test-media) which this file cleans up.
 */
import assert from "node:assert/strict";
import { test, before, after } from "node:test";
import { eq } from "drizzle-orm";
import { setupTestDb, getDb, closeDb } from "./setup";
import { categories, designServices, media, productImages, products, serviceImages } from "../src/lib/db/schema";
import {
  readinessFromImageRows,
  productImageReadiness,
  publishedReadinessCounts,
  hasApprovedPrimaryImage,
  isProductImageStatus,
} from "../src/lib/server/image-readiness";
import {
  createProduct,
  parseProductForm,
  updateProduct,
  toggleProductFlag,
  setProductImageStatus,
  listProductsForAdmin,
} from "../src/lib/server/catalogue-admin";
import { deleteMediaIfUnused, listUsedMediaIds, uploadImage, MAX_UPLOAD_BYTES } from "../src/lib/server/media";
import { isValidMediaKey, buildMediaKey, getObject } from "../src/lib/server/storage";
import { saveStoreSettings, getStoreSettings } from "../src/lib/server/settings";
import { getProductBySlug } from "../src/lib/server/catalogue-queries";
import { seedLaunchCategories, attachProductImage, publishProductForTest } from "./helpers";
import { rmSync } from "node:fs";

before(() => {
  process.env.APP_URL = "http://localhost:3000";
  setupTestDb();
  seedLaunchCategories();
});

after(() => {
  closeDb();
  // Remove the test upload directory entirely (test-only path from setup.ts).
  rmSync("./data/test-media", { recursive: true, force: true });
});

function draftForm(name: string, categoryId: number, fields: Record<string, string> = {}): FormData {
  const form = new FormData();
  form.append("name", name);
  form.append("categoryId", String(categoryId));
  form.append("isActive", "on");
  for (const [key, value] of Object.entries(fields)) form.append(key, value);
  return form;
}

function parseDraft(name: string, categoryId: number, fields?: Record<string, string>) {
  const parsed = parseProductForm(draftForm(name, categoryId, fields), { currency: "USD" });
  assert.ok("values" in parsed, `unexpected field errors: ${JSON.stringify(parsed)}`);
  return parsed;
}

const amityId = () => getDb().select().from(categories).where(eq(categories.slug, "amity")).get()!.id;

/* ── Readiness derivation ────────────────────────────────────── */

test("readiness derivation covers missing, pending, approved, rejected and replacement", () => {
  assert.equal(readinessFromImageRows([]), "missing");
  assert.equal(readinessFromImageRows([{ sortOrder: 0, approvalStatus: "approved" }]), "approved");
  assert.equal(readinessFromImageRows([{ sortOrder: 0, approvalStatus: "pending_review" }]), "pending");
  // Approved secondary cannot rescue a pending primary.
  assert.equal(
    readinessFromImageRows([
      { sortOrder: 0, approvalStatus: "pending_review" },
      { sortOrder: 1, approvalStatus: "approved" },
    ]),
    "pending",
  );
  assert.equal(readinessFromImageRows([{ sortOrder: 0, approvalStatus: "rejected" }]), "rejected");
  assert.equal(readinessFromImageRows([{ sortOrder: 0, approvalStatus: "replacement_needed" }]), "replacement");
  // Gallery order, not array order, picks the primary.
  assert.equal(
    readinessFromImageRows([
      { sortOrder: 1, approvalStatus: "approved" },
      { sortOrder: 0, approvalStatus: "pending_review" },
    ]),
    "pending",
  );
  assert.ok(isProductImageStatus("approved"));
  assert.ok(!isProductImageStatus("missing")); // derived, never stored
});

/* ── Publishing safeguard ────────────────────────────────────── */

test("new products are created as drafts even when publish was requested", () => {
  const parsed = parseDraft("Safeguard Draft", amityId());
  const productId = createProduct(parsed as never, []);
  assert.equal(getDb().select({ isActive: products.isActive }).from(products).where(eq(products.id, productId)).get()?.isActive, false);
  assert.equal(getProductBySlug("safeguard-draft"), null);
  deleteProductSilently(productId);
});

test("publishing a hidden product without an approved image is blocked", () => {
  const productId = createProduct(parseDraft("Blocked Publish", amityId()) as never, []);
  attachProductImage(productId, "pending_review", 0);
  assert.equal(hasApprovedPrimaryImage(productId), false);

  const republished = parseProductForm(draftForm("Blocked Publish", amityId()), { currency: "USD", productId });
  assert.ok("values" in republished);
  assert.throws(() => updateProduct(productId, republished as never, []), /approved primary image/i);
  assert.throws(() => toggleProductFlag(productId, "isActive"), /approved primary image/i);
  assert.equal(getDb().select({ isActive: products.isActive }).from(products).where(eq(products.id, productId)).get()?.isActive, false);
  deleteProductSilently(productId);
});

test("an approved primary image permits publishing and the product becomes visible", () => {
  const productId = createProduct(parseDraft("Approved Publish", amityId()) as never, []);
  assert.equal(publishProductForTest(productId), true);
  assert.ok(getProductBySlug("approved-publish"));
  assert.equal(productImageReadiness(productId), "approved");
  deleteProductSilently(productId);
});

test("legacy published products stay saveable without an approved image (grandfather rule)", () => {
  const productId = createProduct(parseDraft("Legacy Published", amityId()) as never, []);
  // Simulate a pre-existing published row (as in the current demo catalogue).
  getDb().update(products).set({ isActive: true }).where(eq(products.id, productId)).run();

  const saved = parseProductForm(draftForm("Legacy Published", amityId(), { shortDescription: "kept publish state" }), {
    currency: "USD",
    productId,
  });
  assert.ok("values" in saved);
  updateProduct(productId, saved as never, []);
  assert.equal(getDb().select({ isActive: products.isActive }).from(products).where(eq(products.id, productId)).get()?.isActive, true);
  deleteProductSilently(productId);
});

test("setProductImageStatus updates a verdict and rejects unknown product/image pairs", () => {
  const productId = createProduct(parseDraft("Verdict Target", amityId()) as never, []);
  const mediaId = attachProductImage(productId, "pending_review", 0);
  setProductImageStatus(productId, mediaId, "approved");
  const image = getDb()
    .select({ status: productImages.approvalStatus })
    .from(productImages)
    .where(eq(productImages.mediaId, mediaId))
    .get();
  assert.equal(image?.status, "approved");
  assert.throws(() => setProductImageStatus(productId, mediaId + 999, "approved"), /not attached/i);
  deleteProductSilently(productId);
});

test("publishedReadinessCounts only counts published products", () => {
  const before = publishedReadinessCounts();
  const hiddenId = createProduct(parseDraft("Count Hidden", amityId()) as never, []); // stays draft
  const legacyId = createProduct(parseDraft("Count Legacy", amityId()) as never, []);
  getDb().update(products).set({ isActive: true }).where(eq(products.id, legacyId)).run();

  const afterCounts = publishedReadinessCounts();
  assert.equal(afterCounts.missing, before.missing + 1, "legacy published product counts as missing");
  deleteProductSilently(hiddenId);
  deleteProductSilently(legacyId);
});

/* ── Admin list filter ───────────────────────────────────────── */

test("listProductsForAdmin filters by derived image readiness", () => {
  const okId = createProduct(parseDraft("Filter Ready", amityId()) as never, []);
  attachProductImage(okId, "approved", 0);
  const pendingId = createProduct(parseDraft("Filter Pending", amityId()) as never, []);
  attachProductImage(pendingId, "pending_review", 0);
  const missingId = createProduct(parseDraft("Filter Missing", amityId()) as never, []);

  const ready = listProductsForAdmin({ imageStatus: "approved", page: 1 });
  assert.ok(ready.rows.some((row) => row.id === okId));
  assert.ok(!ready.rows.some((row) => row.id === missingId));

  const pending = listProductsForAdmin({ imageStatus: "pending", page: 1 });
  assert.ok(pending.rows.some((row) => row.id === pendingId));

  const missing = listProductsForAdmin({ imageStatus: "missing", page: 1 });
  assert.ok(missing.rows.some((row) => row.id === missingId));
  const summary = missing.images.get(missingId);
  assert.equal(summary?.readiness, "missing");
  assert.equal(summary?.primaryUrl, null);

  deleteProductSilently(okId);
  deleteProductSilently(pendingId);
  deleteProductSilently(missingId);
});

/* ── Media reference safety ──────────────────────────────────── */

function testMediaRow(): number {
  const row = getDb()
    .insert(media)
    .values({
      storageKey: `uploads/2026/11/safety-${Math.random().toString(36).slice(2, 8)}.webp`,
      mimeType: "image/webp",
      sizeBytes: 10,
      width: 10,
      height: 10,
    })
    .returning({ id: media.id })
    .get();
  return row!.id;
}

test("deleteMediaIfUnused refuses media referenced by a service image, category, or brand asset", () => {
  // Service image reference.
  const serviceId = getDb()
    .insert(designServices)
    .values({ name: "Safety Service", slug: `safety-service-${Math.random().toString(36).slice(2, 6)}`, isActive: true })
    .returning({ id: designServices.id })
    .get()!.id;
  const serviceMediaId = testMediaRow();
  getDb().insert(serviceImages).values({ serviceId, mediaId: serviceMediaId, sortOrder: 0 }).run();
  assert.match(String(deleteMediaIfUnused(serviceMediaId)), /still in use/i);

  // Category image reference.
  const categoryMediaId = testMediaRow();
  getDb().update(categories).set({ imageMediaId: categoryMediaId }).where(eq(categories.slug, "amity")).run();
  assert.match(String(deleteMediaIfUnused(categoryMediaId)), /still in use/i);
  getDb().update(categories).set({ imageMediaId: null }).where(eq(categories.slug, "amity")).run();

  // Store logo reference.
  const logoMediaId = testMediaRow();
  const settings = getStoreSettings();
  saveStoreSettings({ ...settings, logoMediaId });
  assert.match(String(deleteMediaIfUnused(logoMediaId)), /still in use/i);
  assert.ok(listUsedMediaIds().has(logoMediaId), "logo counts as a used media id");

  // Restore settings, remove the service-image reference, then every
  // reference-free row deletes cleanly.
  saveStoreSettings({ ...settings, logoMediaId: null });
  getDb().delete(serviceImages).where(eq(serviceImages.mediaId, serviceMediaId)).run();
  assert.equal(deleteMediaIfUnused(serviceMediaId), null);
  assert.equal(deleteMediaIfUnused(categoryMediaId), null);
  assert.equal(deleteMediaIfUnused(logoMediaId), null);
});

test("deleteMediaIfUnused refuses media attached to a product", () => {
  const productId = createProduct(parseDraft("Delete Safety", amityId()) as never, []);
  const mediaId = attachProductImage(productId, "approved", 0);
  assert.match(String(deleteMediaIfUnused(mediaId)), /still in use/i);
  deleteProductSilently(productId);
  assert.equal(deleteMediaIfUnused(mediaId), null, "after the product is gone the media deletes");
});

/* ── Upload pipeline ─────────────────────────────────────────── */

test("uploadImage stores a decoded PNG as WebP with a safe key", async () => {
  const sharp = (await import("sharp")).default;
  const png = await sharp({ create: { width: 800, height: 600, channels: 3, background: "#ffffff" } }).png().toBuffer();
  const file = new File([new Uint8Array(png)], "product.png", { type: "image/png" });
  const result = await uploadImage(file, { altText: "Front of pack" });

  assert.ok(isValidMediaKey(result.url.slice("/media/".length)));
  const row = getDb().select().from(media).where(eq(media.id, result.id)).get();
  assert.ok(row);
  assert.equal(row?.mimeType, "image/webp");
  assert.equal(row?.altText, "Front of pack");
  const stored = await getObject(row!.storageKey);
  assert.ok(stored && stored.length > 0);
  assert.equal(deleteMediaIfUnused(result.id), null, "unused upload deletes cleanly");
});

test("uploadImage downscales oversized dimensions instead of storing them", async () => {
  const sharp = (await import("sharp")).default;
  const tall = await sharp({ create: { width: 10, height: 3000, channels: 3, background: "#000000" } }).png().toBuffer();
  const result = await uploadImage(new File([new Uint8Array(tall)], "tall.png", { type: "image/png" }));
  assert.ok(result.height <= 1600 && result.width <= 1600);
  assert.equal(deleteMediaIfUnused(result.id), null);
});

test("uploadImage rejects fake images, unsupported types and oversized files", async () => {
  const fake = new File([Buffer.from("definitely not an image", "utf8")], "fake.png", { type: "image/png" });
  await assert.rejects(() => uploadImage(fake), /could not be read as an image/i);

  const bmp = new File([new Uint8Array(Buffer.alloc(64))], "old.bmp", { type: "image/bmp" });
  await assert.rejects(() => uploadImage(bmp), /Use a JPG|could not be read/i);

  const oversized = new File([new Uint8Array(Buffer.alloc(MAX_UPLOAD_BYTES + 1))], "big.png", { type: "image/png" });
  await assert.rejects(() => uploadImage(oversized), /10 MB or smaller/i);
});

test("media keys are strictly validated against path traversal", () => {
  assert.equal(isValidMediaKey("../../etc/passwd"), false);
  assert.equal(isValidMediaKey("uploads/2026/11/x.png"), false, "only the app's webp key shape is valid");
  assert.ok(isValidMediaKey(buildMediaKey(new Date()).slice(0)));
});

/* ── helpers ─────────────────────────────────────────────────── */

/** Deletes a product row directly (bypasses nothing; used for cleanup). */
function deleteProductSilently(productId: number): void {
  getDb().delete(products).where(eq(products.id, productId)).run();
}
