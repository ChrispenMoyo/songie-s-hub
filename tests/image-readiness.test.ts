/**
 * Image readiness, publishing safeguard and media-safety tests (Phase B/D).
 * Runs against the disposable PostgreSQL test database (tests/setup.ts);
 * uploads land in MEDIA_LOCAL_DIR (./data/test-media) which this file cleans up.
 */
import assert from "node:assert/strict";
import { test, before, after } from "node:test";
import { eq } from "drizzle-orm";
import { setupTestDb, resetTestDb, getDb, closeDb } from "./setup";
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

before(async () => {
  process.env.APP_URL = "http://localhost:3000";
  setupTestDb();
  await resetTestDb();
  await seedLaunchCategories();
});

after(async () => {
  await closeDb();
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

async function parseDraft(name: string, categoryId: number, fields?: Record<string, string>) {
  const parsed = await parseProductForm(draftForm(name, categoryId, fields), { currency: "USD" });
  assert.ok("values" in parsed, `unexpected field errors: ${JSON.stringify(parsed)}`);
  return parsed;
}

async function amityId(): Promise<number> {
  return (await getDb().select().from(categories).where(eq(categories.slug, "amity")))[0]!.id;
}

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

test("new products are created as drafts even when publish was requested", async () => {
  const parsed = await parseDraft("Safeguard Draft", await amityId());
  const productId = await createProduct(parsed as never, []);
  const row = (await getDb().select({ isActive: products.isActive }).from(products).where(eq(products.id, productId)))[0];
  assert.equal(row?.isActive, false);
  assert.equal(await getProductBySlug("safeguard-draft"), null);
  await deleteProductSilently(productId);
});

test("publishing a hidden product without an approved image is blocked", async () => {
  const productId = await createProduct((await parseDraft("Blocked Publish", await amityId())) as never, []);
  await attachProductImage(productId, "pending_review", 0);
  assert.equal(await hasApprovedPrimaryImage(productId), false);

  const republished = await parseProductForm(draftForm("Blocked Publish", await amityId()), { currency: "USD", productId });
  assert.ok("values" in republished);
  await assert.rejects(() => updateProduct(productId, republished as never, []), /approved primary image/i);
  await assert.rejects(() => toggleProductFlag(productId, "isActive"), /approved primary image/i);
  const row = (await getDb().select({ isActive: products.isActive }).from(products).where(eq(products.id, productId)))[0];
  assert.equal(row?.isActive, false);
  await deleteProductSilently(productId);
});

test("an approved primary image permits publishing and the product becomes visible", async () => {
  const productId = await createProduct((await parseDraft("Approved Publish", await amityId())) as never, []);
  assert.equal(await publishProductForTest(productId), true);
  assert.ok(await getProductBySlug("approved-publish"));
  assert.equal(await productImageReadiness(productId), "approved");
  await deleteProductSilently(productId);
});

test("legacy published products stay saveable without an approved image (grandfather rule)", async () => {
  const productId = await createProduct((await parseDraft("Legacy Published", await amityId())) as never, []);
  // Simulate a pre-existing published row (as in the current demo catalogue).
  await getDb().update(products).set({ isActive: true }).where(eq(products.id, productId));

  const saved = await parseProductForm(draftForm("Legacy Published", await amityId(), { shortDescription: "kept publish state" }), {
    currency: "USD",
    productId,
  });
  assert.ok("values" in saved);
  await updateProduct(productId, saved as never, []);
  const row = (await getDb().select({ isActive: products.isActive }).from(products).where(eq(products.id, productId)))[0];
  assert.equal(row?.isActive, true);
  await deleteProductSilently(productId);
});

test("setProductImageStatus updates a verdict and rejects unknown product/image pairs", async () => {
  const productId = await createProduct((await parseDraft("Verdict Target", await amityId())) as never, []);
  const mediaId = await attachProductImage(productId, "pending_review", 0);
  await setProductImageStatus(productId, mediaId, "approved");
  const image = (
    await getDb()
      .select({ status: productImages.approvalStatus })
      .from(productImages)
      .where(eq(productImages.mediaId, mediaId))
  )[0];
  assert.equal(image?.status, "approved");
  await assert.rejects(() => setProductImageStatus(productId, mediaId + 999, "approved"), /not attached/i);
  await deleteProductSilently(productId);
});

test("publishedReadinessCounts only counts published products", async () => {
  const before = await publishedReadinessCounts();
  const hiddenId = await createProduct((await parseDraft("Count Hidden", await amityId())) as never, []); // stays draft
  const legacyId = await createProduct((await parseDraft("Count Legacy", await amityId())) as never, []);
  await getDb().update(products).set({ isActive: true }).where(eq(products.id, legacyId));

  const afterCounts = await publishedReadinessCounts();
  assert.equal(afterCounts.missing, before.missing + 1, "legacy published product counts as missing");
  await deleteProductSilently(hiddenId);
  await deleteProductSilently(legacyId);
});

/* ── Admin list filter ───────────────────────────────────────── */

test("listProductsForAdmin filters by derived image readiness", async () => {
  const okId = await createProduct((await parseDraft("Filter Ready", await amityId())) as never, []);
  await attachProductImage(okId, "approved", 0);
  const pendingId = await createProduct((await parseDraft("Filter Pending", await amityId())) as never, []);
  await attachProductImage(pendingId, "pending_review", 0);
  const missingId = await createProduct((await parseDraft("Filter Missing", await amityId())) as never, []);

  const ready = await listProductsForAdmin({ imageStatus: "approved", page: 1 });
  assert.ok(ready.rows.some((row) => row.id === okId));
  assert.ok(!ready.rows.some((row) => row.id === missingId));

  const pending = await listProductsForAdmin({ imageStatus: "pending", page: 1 });
  assert.ok(pending.rows.some((row) => row.id === pendingId));

  const missing = await listProductsForAdmin({ imageStatus: "missing", page: 1 });
  assert.ok(missing.rows.some((row) => row.id === missingId));
  const summary = missing.images.get(missingId);
  assert.equal(summary?.readiness, "missing");
  assert.equal(summary?.primaryUrl, null);

  await deleteProductSilently(okId);
  await deleteProductSilently(pendingId);
  await deleteProductSilently(missingId);
});

/* ── Media reference safety ──────────────────────────────────── */

async function testMediaRow(): Promise<number> {
  const rows = await getDb()
    .insert(media)
    .values({
      storageKey: `uploads/2026/11/safety-${Math.random().toString(36).slice(2, 8)}.webp`,
      mimeType: "image/webp",
      sizeBytes: 10,
      width: 10,
      height: 10,
    })
    .returning({ id: media.id });
  return rows[0]!.id;
}

test("deleteMediaIfUnused refuses media referenced by a service image, category, or brand asset", async () => {
  // Service image reference.
  const serviceRows = await getDb()
    .insert(designServices)
    .values({ name: "Safety Service", slug: `safety-service-${Math.random().toString(36).slice(2, 6)}`, isActive: true })
    .returning({ id: designServices.id });
  const serviceId = serviceRows[0]!.id;
  const serviceMediaId = await testMediaRow();
  await getDb().insert(serviceImages).values({ serviceId, mediaId: serviceMediaId, sortOrder: 0 });
  assert.match(String(await deleteMediaIfUnused(serviceMediaId)), /still in use/i);

  // Category image reference.
  const categoryMediaId = await testMediaRow();
  await getDb().update(categories).set({ imageMediaId: categoryMediaId }).where(eq(categories.slug, "amity"));
  assert.match(String(await deleteMediaIfUnused(categoryMediaId)), /still in use/i);
  await getDb().update(categories).set({ imageMediaId: null }).where(eq(categories.slug, "amity"));

  // Store logo reference.
  const logoMediaId = await testMediaRow();
  const settings = await getStoreSettings();
  await saveStoreSettings({ ...settings, logoMediaId });
  assert.match(String(await deleteMediaIfUnused(logoMediaId)), /still in use/i);
  assert.ok((await listUsedMediaIds()).has(logoMediaId), "logo counts as a used media id");

  // Restore settings, remove the service-image reference, then every
  // reference-free row deletes cleanly.
  await saveStoreSettings({ ...settings, logoMediaId: null });
  await getDb().delete(serviceImages).where(eq(serviceImages.mediaId, serviceMediaId));
  assert.equal(await deleteMediaIfUnused(serviceMediaId), null);
  assert.equal(await deleteMediaIfUnused(categoryMediaId), null);
  assert.equal(await deleteMediaIfUnused(logoMediaId), null);
});

test("deleteMediaIfUnused refuses media attached to a product", async () => {
  const productId = await createProduct((await parseDraft("Delete Safety", await amityId())) as never, []);
  const mediaId = await attachProductImage(productId, "approved", 0);
  assert.match(String(await deleteMediaIfUnused(mediaId)), /still in use/i);
  await deleteProductSilently(productId);
  assert.equal(await deleteMediaIfUnused(mediaId), null, "after the product is gone the media deletes");
});

/* ── Upload pipeline ─────────────────────────────────────────── */

test("uploadImage stores a decoded PNG as WebP with a safe key", async () => {
  const sharp = (await import("sharp")).default;
  const png = await sharp({ create: { width: 800, height: 600, channels: 3, background: "#ffffff" } }).png().toBuffer();
  const file = new File([new Uint8Array(png)], "product.png", { type: "image/png" });
  const result = await uploadImage(file, { altText: "Front of pack" });

  assert.ok(isValidMediaKey(result.url.slice("/media/".length)));
  const row = (await getDb().select().from(media).where(eq(media.id, result.id)))[0];
  assert.ok(row);
  assert.equal(row?.mimeType, "image/webp");
  assert.equal(row?.altText, "Front of pack");
  const stored = await getObject(row!.storageKey);
  assert.ok(stored && stored.length > 0);
  assert.equal(await deleteMediaIfUnused(result.id), null, "unused upload deletes cleanly");
});

test("uploadImage downscales oversized dimensions instead of storing them", async () => {
  const sharp = (await import("sharp")).default;
  const tall = await sharp({ create: { width: 10, height: 3000, channels: 3, background: "#000000" } }).png().toBuffer();
  const result = await uploadImage(new File([new Uint8Array(tall)], "tall.png", { type: "image/png" }));
  assert.ok(result.height <= 1600 && result.width <= 1600);
  assert.equal(await deleteMediaIfUnused(result.id), null);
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

/** Deletes a product row directly (used for cleanup). */
async function deleteProductSilently(productId: number): Promise<void> {
  await getDb().delete(products).where(eq(products.id, productId));
}
