/**
 * Gallery persistence and homepage-marquee selection tests (multi-image
 * batch). Runs against the disposable PostgreSQL test database; media
 * files land in MEDIA_LOCAL_DIR (./data/test-media), removed at the end.
 */
import assert from "node:assert/strict";
import { test, before, after } from "node:test";
import { eq } from "drizzle-orm";
import { rmSync } from "node:fs";
import { setupTestDb, resetTestDb, getDb, closeDb } from "./setup";
import { categories, designServices, media, productImages, products, serviceImages } from "../src/lib/db/schema";
import { ulid } from "../src/lib/id";
import {
  createProduct,
  parseProductForm,
  updateProduct,
  deleteProduct,
  listProductImagesForAdmin,
} from "../src/lib/server/catalogue-admin";
import { listShowcaseImages, getProductBySlug } from "../src/lib/server/catalogue-queries";
import {
  parseServiceForm,
  createService,
  updateService,
  deleteService,
  listServiceImagesForAdmin,
} from "../src/lib/server/services";
import { getObject } from "../src/lib/server/storage";
import { seedLaunchCategories, attachProductImage } from "./helpers";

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

function productForm(fields: Record<string, string>): FormData {
  const form = new FormData();
  for (const [key, value] of Object.entries(fields)) form.append(key, value);
  return form;
}

async function amityId(): Promise<number> {
  const rows = await getDb().select().from(categories).where(eq(categories.slug, "amity"));
  return rows[0]!.id;
}

async function sparkleId(): Promise<number> {
  const rows = await getDb().select().from(categories).where(eq(categories.slug, "sparkle"));
  return rows[0]!.id;
}

async function parseDraft(name: string, catId: number, fields: Record<string, string> = {}) {
  const parsed = await parseProductForm(productForm({ name, categoryId: String(catId), ...fields }), { currency: "USD" });
  assert.ok("values" in parsed, `unexpected field errors: ${JSON.stringify(parsed)}`);
  return parsed;
}

/** Media row with a valid storage key (no real upload needed). */
async function makeMedia(): Promise<{ id: number; storageKey: string }> {
  const storageKey = `uploads/2026/12/${ulid()}.webp`;
  const rows = await getDb()
    .insert(media)
    .values({ storageKey, mimeType: "image/webp", sizeBytes: 10, width: 10, height: 10, altText: "gallery test" })
    .returning({ id: media.id });
  return { id: rows[0]!.id, storageKey };
}

/** Publishes a product the "legacy" way — keeps its exact gallery untouched. */
async function publishKeepingGallery(productId: number): Promise<void> {
  await getDb().update(products).set({ isActive: true }).where(eq(products.id, productId));
}

/** Loads the storefront detail view by product id. */
async function getDetail(productId: number) {
  const slugRow = (await getDb().select({ slug: products.slug }).from(products).where(eq(products.id, productId)))[0];
  return slugRow ? getProductBySlug(slugRow.slug) : null;
}

/* ── Marquee: exactly one image per product ──────────────────── */

test("listShowcaseImages picks one primary image per product and omits imageless products", async () => {
  const amity = await amityId();
  const sparkle = await sparkleId();

  // Multi-image product (gallery order 0,1,2), created first for stable rotation.
  const multiId = await createProduct((await parseDraft("Marquee Multi", amity)) as never, []);
  await attachProductImage(multiId, "approved", 0);
  await attachProductImage(multiId, "approved", 1);
  await attachProductImage(multiId, "approved", 2);
  const multiSlug = (await getDb().select({ slug: products.slug }).from(products).where(eq(products.id, multiId)))[0]!.slug;

  // Single-image product in the next rotation category.
  const singleId = await createProduct((await parseDraft("Marquee Single", sparkle)) as never, []);
  await attachProductImage(singleId, "approved", 0);
  const singleSlug = (await getDb().select({ slug: products.slug }).from(products).where(eq(products.id, singleId)))[0]!.slug;

  // Imageless product — must never appear in the marquee.
  const bareId = await createProduct((await parseDraft("Marquee Bare", amity)) as never, []);
  const bareSlug = (await getDb().select({ slug: products.slug }).from(products).where(eq(products.id, bareId)))[0]!.slug;

  await publishKeepingGallery(multiId);
  await publishKeepingGallery(singleId);
  await publishKeepingGallery(bareId);

  const showcase = await listShowcaseImages();
  const productEntries = showcase.filter((entry) => entry.href.startsWith("/products/"));

  // One entry per product, in rotation order (amity multi → sparkle single).
  assert.deepEqual(
    productEntries.map((entry) => entry.href),
    [`/products/${multiSlug}`, `/products/${singleSlug}`],
  );

  // The multi-image product appears once, with its first (sort order 0) image.
  const multiEntries = showcase.filter((entry) => entry.href === `/products/${multiSlug}`);
  assert.equal(multiEntries.length, 1, "multi-image product appears exactly once");
  assert.match(multiEntries[0]!.url, new RegExp(`test-${multiId}-0-`));

  // No secondary gallery image of the multi product leaks into the strip.
  assert.equal(showcase.some((entry) => new RegExp(`test-${multiId}-1-`).test(entry.url)), false);
  assert.equal(showcase.some((entry) => new RegExp(`test-${multiId}-2-`).test(entry.url)), false);

  // The single-image product appears once; the imageless product is omitted.
  assert.equal(showcase.filter((entry) => entry.href === `/products/${singleSlug}`).length, 1);
  assert.equal(showcase.some((entry) => entry.href === `/products/${bareSlug}`), false);

  await deleteProduct(multiId);
  await deleteProduct(singleId);
  await deleteProduct(bareId);
});

/* ── Gallery persistence ─────────────────────────────────────── */

test("create persists uploads in order; reorder and removal persist; primary follows order", async () => {
  const amity = await amityId();
  const a = await makeMedia();
  const b = await makeMedia();
  const c = await makeMedia();

  const productId = await createProduct((await parseDraft("Gallery Prod", amity)) as never, [
    { mediaId: a.id },
    { mediaId: b.id },
    { mediaId: c.id },
  ]);
  // Publish (keeping the gallery) so the storefront detail view is reachable.
  await publishKeepingGallery(productId);

  const initial = await listProductImagesForAdmin(productId);
  assert.deepEqual(initial.map((row) => row.mediaId), [a.id, b.id, c.id]);
  assert.deepEqual(initial.map((row) => row.sortOrder), [0, 1, 2]);

  // Reorder: a→2, b→1, c→0 through the same fields the admin form posts
  // (the real form always includes the isActive checkbox, so a save keeps
  // the product published).
  const reordered = await parseProductForm(
    productForm({
      name: "Gallery Prod",
      categoryId: String(amity),
      isActive: "on",
      [`img_order_${a.id}`]: "2",
      [`img_order_${b.id}`]: "1",
      [`img_order_${c.id}`]: "0",
    }),
    { currency: "USD", productId },
  );
  assert.ok("values" in reordered);
  await updateProduct(productId, reordered as never, []);

  const afterReorder = await listProductImagesForAdmin(productId);
  assert.deepEqual(afterReorder.map((row) => row.mediaId), [c.id, b.id, a.id], "saved order persists");

  // The storefront primary (detail page) follows the persisted order.
  const detail = await getDetail(productId);
  assert.ok(detail);
  assert.match(detail!.imageUrl ?? "", /uploads\/2026\/12\//);
  assert.equal(detail!.images.length, 3);
  assert.equal(detail!.images[0]!.url, `/media/${c.storageKey}`);

  // Remove one image; the rest stay intact.
  const withRemoval = await parseProductForm(
    productForm({
      name: "Gallery Prod",
      categoryId: String(amity),
      isActive: "on",
      [`img_remove_${c.id}`]: "on",
    }),
    { currency: "USD", productId },
  );
  assert.ok("values" in withRemoval);
  await updateProduct(productId, withRemoval as never, []);
  const afterRemoval = await listProductImagesForAdmin(productId);
  assert.deepEqual(afterRemoval.map((row) => row.mediaId), [b.id, a.id]);

  await deleteProduct(productId);
});

test("adding more images later preserves the existing gallery order", async () => {
  const amity = await amityId();
  const first = await makeMedia();
  const second = await makeMedia();
  const productId = await createProduct((await parseDraft("Append Prod", amity)) as never, [{ mediaId: first.id }]);
  // Publish first: the form below posts isActive=on like the real admin form,
  // and publishing a draft without an approved primary image must stay blocked.
  await publishKeepingGallery(productId);

  const added = await parseProductForm(
    productForm({ name: "Append Prod", categoryId: String(amity), isActive: "on" }),
    {
      currency: "USD",
      productId,
    },
  );
  assert.ok("values" in added);
  await updateProduct(productId, added as never, [{ mediaId: second.id }]);

  const images = await listProductImagesForAdmin(productId);
  assert.deepEqual(images.map((row) => row.mediaId), [first.id, second.id]);
  assert.equal(images[1]!.sortOrder, 1, "new upload appends after the last image");

  // Repeated saves must not duplicate rows (idempotent upsert).
  await updateProduct(productId, added as never, [{ mediaId: second.id }]);
  assert.equal((await listProductImagesForAdmin(productId)).length, 2);

  await deleteProduct(productId);
});

/* ── Deletion cleans up owned media, keeps shared media ──────── */

test("deleteProduct removes gallery rows and now-unused media, keeps media another product still uses", async () => {
  const amity = await amityId();
  const own = await makeMedia();
  const shared = await makeMedia();
  const productId = await createProduct((await parseDraft("Cleanup Prod", amity)) as never, [
    { mediaId: own.id },
    { mediaId: shared.id },
  ]);

  // A second product references the same media (media library reuse).
  const otherId = await createProduct((await parseDraft("Cleanup Other", amity)) as never, [{ mediaId: shared.id }]);

  await deleteProduct(productId);

  assert.equal((await getDb().select().from(productImages).where(eq(productImages.productId, productId))).length, 0, "gallery rows cascade");
  assert.equal((await getDb().select().from(media).where(eq(media.id, own.id))).length, 0, "owned media row deleted");
  assert.equal(await getObject(own.storageKey), null, "owned stored file deleted");
  assert.equal((await getDb().select().from(media).where(eq(media.id, shared.id))).length, 1, "shared media kept");
  assert.equal((await getDb().select().from(productImages).where(eq(productImages.productId, otherId))).length, 1, "other product intact");

  await deleteProduct(otherId);
  assert.equal((await getDb().select().from(media).where(eq(media.id, shared.id))).length, 0, "shared media goes with its last user");
});

/* ── Service gallery ordering + cleanup ──────────────────────── */

async function serviceForm(name: string, fields: Record<string, string> = {}): Promise<FormData> {
  return productForm({ name, isActive: "on", ...fields });
}

test("service uploads append in order and deleteService cleans up owned media", async () => {
  const first = await makeMedia();
  const second = await makeMedia();

  const parsed = await parseServiceForm(await serviceForm("Gallery Service"), { currency: "USD" });
  assert.ok("name" in parsed, `unexpected errors: ${JSON.stringify(parsed)}`);
  const serviceId = await createService(parsed as never, [{ mediaId: first.id }]);
  assert.deepEqual((await listServiceImagesForAdmin(serviceId)).map((row) => row.mediaId), [first.id]);

  // Adding a second image appends after the last one (never resets to 0).
  const updated = await parseServiceForm(await serviceForm("Gallery Service"), { currency: "USD", serviceId });
  assert.ok("name" in updated);
  await updateService(serviceId, updated as never, [{ mediaId: second.id }]);
  const images = await listServiceImagesForAdmin(serviceId);
  assert.deepEqual(images.map((row) => row.mediaId), [first.id, second.id]);
  assert.equal(images[1]!.sortOrder, 1);

  // Deletion removes the service and its now-unused media.
  await deleteService(serviceId);
  assert.equal((await getDb().select().from(designServices).where(eq(designServices.id, serviceId))).length, 0);
  assert.equal((await getDb().select().from(serviceImages).where(eq(serviceImages.serviceId, serviceId))).length, 0);
  assert.equal((await getDb().select().from(media).where(eq(media.id, first.id))).length, 0);
  assert.equal((await getDb().select().from(media).where(eq(media.id, second.id))).length, 0);
});
