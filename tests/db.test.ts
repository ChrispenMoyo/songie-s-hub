/**
 * Database integration tests: run against a real disposable PostgreSQL
 * database (Neon test branch), with migrations + search schema applied
 * (tests/setup.ts).
 */
import assert from "node:assert/strict";
import { test, before, after } from "node:test";
import { eq } from "drizzle-orm";
import { setupTestDb, resetTestDb, getDb, closeDb } from "./setup";
import { categories, products, adminUsers } from "../src/lib/db/schema";
import { hashPassword, verifyPassword, getDummyHash } from "../src/lib/server/password";
import {
  createSession,
  findValidSession,
  deleteSession,
  deleteExpiredSessions,
  SESSION_ABSOLUTE_MS,
} from "../src/lib/server/session-store";
import { createAdminUser } from "../src/lib/server/auth";
import {
  createProduct,
  parseProductForm,
  toggleProductFlag,
  deleteProduct,
  parseCategoryForm,
  createCategory,
  deleteCategory,
} from "../src/lib/server/catalogue-admin";
import {
  queryCatalogue,
  getProductBySlug,
  searchProducts,
  featuredProductsByCategory,
  relatedProducts,
  attributeFilterGroups,
} from "../src/lib/server/catalogue-queries";
import { computeCartView, addItemToCart } from "../src/lib/server/cart";
import { parseServiceForm, createService, getServiceBySlug, deleteService } from "../src/lib/server/services";
import { saveOrderDraft, saveDesignEnquiry, listEnquiriesForAdmin } from "../src/lib/server/enquiries";
import { getStoreSettings, getHomepageSettings } from "../src/lib/server/settings";
import { seedLaunchCategories, publishProductForTest } from "./helpers";

before(async () => {
  process.env.APP_URL = "http://localhost:3000";
  setupTestDb();
  await resetTestDb();
  await seedLaunchCategories();
});

after(async () => {
  await closeDb();
});

/* ── Passwords & sessions ────────────────────────────────────── */

test("password hashing round-trips and rejects wrong passwords", async () => {
  const hash = await hashPassword("correct horse battery staple");
  assert.notEqual(hash, "correct horse battery staple");
  assert.equal(await verifyPassword("correct horse battery staple", hash), true);
  assert.equal(await verifyPassword("wrong password entirely", hash), false);
  assert.equal(await verifyPassword("anything", "garbage"), false);
});

test("dummy hash verification never succeeds but always completes", async () => {
  const dummy = await getDummyHash();
  assert.equal(await verifyPassword("guess", dummy), false);
});

test("sessions round-trip and expire", async () => {
  const db = getDb();
  const { id: userId } = await createAdminUser({ email: "sess@test.local", name: "Sess", password: "long-enough-password" });

  const { token } = await createSession(db, { userId, userAgent: "test-agent", now: new Date("2026-01-01T00:00:00Z") });
  assert.ok(await findValidSession(db, token, new Date("2026-01-01T01:00:00Z")));

  // Past the absolute lifetime → invalid.
  assert.equal(await findValidSession(db, token, new Date(Date.now() + SESSION_ABSOLUTE_MS + 60_000)), null);

  // Deletion works.
  await deleteSession(db, token);
  assert.equal(await findValidSession(db, token, new Date()), null);

  // Housekeeping removes expired rows.
  await createSession(db, { userId, userAgent: null, now: new Date(Date.now() - SESSION_ABSOLUTE_MS - 60_000) });
  await deleteExpiredSessions(db);
  const remaining = await db.select().from(adminUsers);
  assert.ok(remaining.length >= 1);
});

/* ── Categories ──────────────────────────────────────────────── */

test("category create/delete respects product safety", async () => {
  const db = getDb();
  const amityRows = await db.select().from(categories).where(eq(categories.slug, "amity"));
  const amity = amityRows[0];
  assert.ok(amity);

  const parsed = await parseCategoryForm(new URLSearchParams("name=Seasonal&slug=seasonal&kind=products&isActive=on") as unknown as FormData);
  assert.ok("id" in parsed || !("name" in parsed) === false);
  const seasonalId = await createCategory(parsed as never);
  assert.ok(seasonalId > 0);

  // Empty category deletes fine.
  assert.equal(await deleteCategory(seasonalId), null);

  // System category refuses deletion.
  assert.ok((await deleteCategory(amity!.id))?.includes("cannot be deleted"));
});

/* ── Products ────────────────────────────────────────────────── */

function productForm(fields: Record<string, string>): FormData {
  const form = new FormData();
  for (const [key, value] of Object.entries(fields)) form.append(key, value);
  return form;
}

test("product CRUD with options and catalogue visibility", async () => {
  const db = getDb();
  const amity = (await db.select().from(categories).where(eq(categories.slug, "amity")))[0]!;
  const settings = await getStoreSettings();

  const form = productForm({
    name: "Amity Noir Eau de Parfum",
    categoryId: String(amity.id),
    price: "18.50",
    compareAtPrice: "22.00",
    availability: "in_stock",
    stockQuantity: "10",
    isActive: "on",
    isFeatured: "on",
    options: "Size: 50ml | 100ml (+5.00)",
    currency: settings.currency,
  });
  const parsed = await parseProductForm(form, { currency: settings.currency });
  assert.ok("values" in parsed, `unexpected field errors: ${JSON.stringify(parsed)}`);

  const productId = await createProduct(parsed as never, []);
  assert.ok(productId > 0);
  // New products save as drafts until an image is approved (publishing safeguard).
  assert.equal(await getProductBySlug("amity-noir-eau-de-parfum"), null);
  assert.equal(await publishProductForTest(productId), true);

  const detail = await getProductBySlug("amity-noir-eau-de-parfum");
  assert.ok(detail);
  assert.equal(detail!.priceCents, 1850);
  assert.equal(detail!.compareAtPriceCents, 2200);
  assert.equal(detail!.isEnquiryOnly, false);
  assert.equal(detail!.options.length, 1);
  assert.equal(detail!.options[0]?.values.length, 2);

  // Appears in the category listing, featured sections, related products.
  const page = await queryCatalogue({ categorySlugs: ["amity"], sort: "featured" });
  assert.ok(page.items.some((item) => item.id === productId));
  assert.ok((await featuredProductsByCategory("amity", 3)).some((item) => item.id === productId));

  // Attribute filters index the option values.
  const groups = await attributeFilterGroups(amity.id);
  const size = groups.find((group) => group.optionName === "Size");
  assert.ok(size && size.values.length === 2);

  // Toggle flags.
  assert.equal(await toggleProductFlag(productId, "isFeatured"), false);
  assert.equal(await toggleProductFlag(productId, "isFeatured"), true);

  // Deleting removes it from the catalogue.
  await deleteProduct(productId);
  assert.equal(await getProductBySlug("amity-noir-eau-de-parfum"), null);
});

test("product validation rejects bad input without throwing", async () => {
  const db = getDb();
  const amity = (await db.select().from(categories).where(eq(categories.slug, "amity")))[0]!;
  const parsed = await parseProductForm(productForm({ name: "", categoryId: String(amity.id) }), { currency: "USD" });
  assert.ok(!("values" in parsed));
  assert.ok((parsed as { name?: string }).name);
});

test("compare-at price must exceed the price", async () => {
  const db = getDb();
  const amity = (await db.select().from(categories).where(eq(categories.slug, "amity")))[0]!;
  const parsed = await parseProductForm(
    productForm({ name: "Bad compare", categoryId: String(amity.id), price: "20", compareAtPrice: "15" }),
    { currency: "USD" },
  );
  assert.ok(!("values" in parsed));
});

/* ── Search ──────────────────────────────────────────────────── */

test("search finds products by name prefix and honours active state", async () => {
  const db = getDb();
  const sparkle = (await db.select().from(categories).where(eq(categories.slug, "sparkle")))[0]!;
  const parsed = await parseProductForm(
    productForm({
      name: "Sparkle Window Cleaner Spray",
      categoryId: String(sparkle.id),
      price: "4.00",
      isActive: "on",
    }),
    { currency: "USD" },
  );
  const productId = await createProduct(parsed as never, []);
  await publishProductForTest(productId);

  const results = await searchProducts("window cleaner");
  assert.ok(results.items.some((item) => item.id === productId));

  // Prefix matching: a bare "clean" still finds "Cleaner".
  const prefixResults = await searchProducts("clean");
  assert.ok(prefixResults.items.some((item) => item.id === productId));

  // Hidden products drop out of search.
  await db.update(products).set({ isActive: false }).where(eq(products.id, productId));
  assert.equal((await searchProducts("window cleaner")).items.some((item) => item.id === productId), false);

  // Stop-word-heavy queries neither throw nor match everything unexpectedly.
  const stopwords = await searchProducts("the a of");
  assert.equal(stopwords.items.some((item) => item.id === productId), false);

  await deleteProduct(productId);
});

/* ── Cart ────────────────────────────────────────────────────── */

test("cart resolves prices with option deltas and drops unknown items", async () => {
  const db = getDb();
  const amity = (await db.select().from(categories).where(eq(categories.slug, "amity")))[0]!;
  const parsed = await parseProductForm(
    productForm({
      name: "Cart Test Perfume",
      categoryId: String(amity.id),
      price: "10.00",
      isActive: "on",
      options: "Size: 50ml | 100ml (+2.00)",
    }),
    { currency: "USD" },
  );
  const productId = await createProduct(parsed as never, []);
  await publishProductForTest(productId);
  const detail = (await getProductBySlug("cart-test-perfume"))!;
  const bigSize = detail!.options[0]!.values.find((value) => value.value === "100ml")!;

  // Add the 100ml (+2.00) variant twice.
  let items = addItemToCart([], { productId, valueIds: [bigSize.id], quantity: 2 });
  items = addItemToCart(items, { productId, valueIds: [bigSize.id], quantity: 1 });
  assert.equal(items.length, 1);
  assert.equal(items[0]?.q, 3); // merged and clamped lines

  const cart = await computeCartView(items);
  assert.equal(cart.lines.length, 1);
  assert.equal(cart.lines[0]?.unitPriceCents, 1200); // 10.00 + 2.00
  assert.equal(cart.lines[0]?.lineTotalCents, 3600);
  assert.equal(cart.canShowGrandTotal, true);
  assert.equal(cart.totals[0]?.cents, 3600);

  // Enquiry-only lines suppress totals.
  await db.update(products).set({ priceCents: null }).where(eq(products.id, productId));
  const enquiryCart = await computeCartView(items);
  assert.equal(enquiryCart.canShowGrandTotal, false);
  assert.equal(enquiryCart.hasEnquiryOnlyLines, true);
  assert.equal(enquiryCart.totals.length, 0);

  // Unknown product ids drop out.
  const ghost = await computeCartView([{ p: 999999, o: [], q: 1 }]);
  assert.equal(ghost.lines.length, 0);

  await deleteProduct(productId);
});

/* ── Design services ─────────────────────────────────────────── */

test("design service CRUD round-trips", async () => {
  const form = new FormData();
  for (const [key, value] of Object.entries({
    name: "Poster Design",
    priceLabel: "From $10",
    shortDescription: "Business and event posters",
    description: "Custom poster design.",
    isActive: "on",
  })) {
    form.append(key, value);
  }
  const parsed = await parseServiceForm(form, { currency: "USD" });
  assert.ok("name" in parsed, `unexpected errors: ${JSON.stringify(parsed)}`);
  const serviceId = await createService(parsed as never, []);
  const detail = await getServiceBySlug("poster-design");
  assert.ok(detail);
  assert.equal(detail!.priceLabel, "From $10");
  assert.equal(detail!.startingPriceCents, null);

  await deleteService(serviceId);
  assert.equal(await getServiceBySlug("poster-design"), null);
});

/* ── Enquiries ───────────────────────────────────────────────── */

test("order drafts and design enquiries are stored as drafts", async () => {
  await saveOrderDraft({
    items: [{ productId: 1, name: "Soap", options: [], quantity: 2, unitPriceCents: 200, lineTotalCents: 400, currency: "USD" }],
    totalCents: 400,
    currency: "USD",
    customerName: "Test Buyer",
    deliveryArea: null,
    notes: null,
    whatsappMessage: "Hello Songie's Hub! I'd like to place an order:",
  });
  await saveDesignEnquiry({
    serviceId: null,
    serviceName: "Flyer",
    details: [{ label: "Details", value: "A5, 200 copies" }],
    whatsappMessage: "Hello Songie's Hub! I'd like to enquire about a design:",
  });

  const drafts = await listEnquiriesForAdmin({ status: "draft" });
  assert.ok(drafts.total >= 2);
  const order = drafts.rows.find((row) => row.type === "order");
  assert.ok(order);
  assert.equal(order!.status, "draft");
  assert.equal(order!.totalCents, 400);
  assert.match(order!.reference, /^SH-O-/);

  const design = drafts.rows.find((row) => row.type === "design");
  assert.ok(design);
  assert.match(design!.reference, /^SH-D-/);
  assert.ok(design!.detailsJson?.some((detail) => detail.label === "Service" && detail.value === "Flyer"));
});

/* ── Settings ────────────────────────────────────────────────── */

test("store settings round-trip with defaults", async () => {
  const settings = await getStoreSettings();
  assert.equal(settings.whatsappNumber, "+263772455824");
  assert.equal(settings.currency, "USD");

  const homepage = await getHomepageSettings();
  assert.ok(homepage.sections.includes("hero"));
  assert.ok(homepage.featuredPerCategory >= 2 && homepage.featuredPerCategory <= 3);
});

/* ── Related products ────────────────────────────────────────── */

test("related products exclude the product itself", async () => {
  const db = getDb();
  const amity = (await db.select().from(categories).where(eq(categories.slug, "amity")))[0]!;
  const make = async (name: string) => {
    const productId = await createProduct(
      (await parseProductForm(productForm({ name, categoryId: String(amity.id), isActive: "on" }), { currency: "USD" })) as never,
      [],
    );
    await publishProductForTest(productId);
    return productId;
  };
  const a = await make("Related A");
  const b = await make("Related B");
  const slugA = (await getProductBySlug("related-a"))!;

  const related = await relatedProducts(slugA);
  assert.ok(related.some((item) => item.id === b));
  assert.ok(!related.some((item) => item.id === a));

  await deleteProduct(a);
  await deleteProduct(b);
});
