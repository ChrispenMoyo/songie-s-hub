import { and, asc, desc, eq, inArray, ne, sql, type SQL } from "drizzle-orm";
import { getDb } from "../db";
import {
  categories,
  productImages,
  productOptionValues,
  productOptions,
  products,
  slugRedirects,
  subcategories,
} from "../db/schema";
import type { ProductAvailability, ProductImageStatus } from "../constants";
import { RESERVED_PRODUCT_SLUGS } from "../constants";
import { AppError } from "../errors";
import { centsToInput } from "../money";
import { slugify, findAvailableSlug } from "../slug";
import { FormReader, type FieldErrors } from "../validation/form";
import { hasApprovedPrimaryImage, summarizeProductImages } from "./image-readiness";

/* ────────────────────────────────────────────────────────────────
 *  Slug helpers
 * ──────────────────────────────────────────────────────────────── */

function isProductSlugTaken(slug: string, exceptId?: number): boolean {
  if ((RESERVED_PRODUCT_SLUGS as readonly string[]).includes(slug)) return true;
  const db = getDb();
  const hit = db
    .select({ id: products.id })
    .from(products)
    .where(exceptId ? and(eq(products.slug, slug), ne(products.id, exceptId)) : eq(products.slug, slug))
    .get();
  if (hit) return true;
  const categoryHit = db.select({ id: categories.id }).from(categories).where(eq(categories.slug, slug)).get();
  return categoryHit !== undefined;
}

function isCategorySlugTaken(slug: string, exceptId?: number): boolean {
  const db = getDb();
  const hit = db
    .select({ id: categories.id })
    .from(categories)
    .where(exceptId ? and(eq(categories.slug, slug), ne(categories.id, exceptId)) : eq(categories.slug, slug))
    .get();
  return hit !== undefined;
}

function recordSlugRedirect(entity: "product" | "category" | "service", oldSlug: string, entityId: number): void {
  if (!oldSlug) return;
  const db = getDb();
  db.insert(slugRedirects)
    .values({ entity, oldSlug, entityId })
    .onConflictDoUpdate({ target: [slugRedirects.entity, slugRedirects.oldSlug], set: { entityId } })
    .run();
}

/* ────────────────────────────────────────────────────────────────
 *  Product form parsing
 * ──────────────────────────────────────────────────────────────── */

export interface ParsedOptionLine {
  name: string;
  values: { value: string; priceDeltaCents: number }[];
}

/**
 * Parses the option textarea syntax:
 *   Size: 50ml | 100ml (+2.50) | 250ml
 *   Scent: Lavender
 * Values are split on "|". A "(+1.00)" suffix adds a price delta.
 */
export function parseOptionsSyntax(raw: string): { options: ParsedOptionLine[]; errors: string[] } {
  const options: ParsedOptionLine[] = [];
  const errors: string[] = [];
  const seenNames = new Set<string>();

  for (const [index, line] of raw.split("\n").entries()) {
    const text = line.trim();
    if (text === "") continue;
    const colonIndex = text.indexOf(":");
    if (colonIndex <= 0) {
      errors.push(`Line ${index + 1}: use "Name: value | value".`);
      continue;
    }
    const name = text.slice(0, colonIndex).trim();
    const valuesPart = text.slice(colonIndex + 1).trim();
    if (name.length > 40) errors.push(`Line ${index + 1}: option name is too long (max 40 characters).`);
    if (!name || valuesPart === "") {
      errors.push(`Line ${index + 1}: an option needs a name and at least one value.`);
      continue;
    }
    const normalizedName = name.toLowerCase();
    if (seenNames.has(normalizedName)) {
      errors.push(`Line ${index + 1}: the option "${name}" appears more than once.`);
      continue;
    }
    seenNames.add(normalizedName);

    const values: ParsedOptionLine["values"] = [];
    const seenValues = new Set<string>();
    for (const rawValue of valuesPart.split("|")) {
      const match = rawValue.trim().match(/^(.*?)(?:\s*\(\s*([+-])\s*\$?\s*(\d+(?:\.\d{1,2})?)\s*\))?$/i);
      const value = (match?.[1] ?? rawValue).trim();
      if (value === "") continue;
      const key = value.toLowerCase();
      if (seenValues.has(key)) {
        errors.push(`Line ${index + 1}: the value "${value}" is repeated.`);
        continue;
      }
      seenValues.add(key);
      let priceDeltaCents = 0;
      const sign = match?.[2];
      const amount = match?.[3];
      if (sign && amount) {
        priceDeltaCents = Math.round(Number(amount) * 100);
        if (sign === "-") priceDeltaCents = -priceDeltaCents;
      }
      values.push({ value, priceDeltaCents });
    }
    if (values.length === 0) {
      errors.push(`Line ${index + 1}: add at least one value after the colon.`);
      continue;
    }
    options.push({ name, values });
  }
  return { options, errors };
}

export function formatOptionsSyntax(options: { name: string; values: { value: string; priceDeltaCents: number }[] }[]): string {
  return options
    .map((option) => {
      const values = option.values
        .map((value) =>
          value.priceDeltaCents === 0
            ? value.value
            : `${value.value} (${value.priceDeltaCents > 0 ? "+" : "-"}${(
                Math.abs(value.priceDeltaCents) / 100
              ).toFixed(2)})`,
        )
        .join(" | ");
      return `${option.name}: ${values}`;
    })
    .join("\n");
}

export interface ParsedProductForm {
  values: {
    name: string;
    slug: string;
    sku: string | null;
    shortDescription: string | null;
    description: string | null;
    categoryId: number;
    subcategoryId: number | null;
    brand: string | null;
    priceCents: number | null;
    currency: string;
    compareAtPriceCents: number | null;
    availability: ProductAvailability;
    stockQuantity: number | null;
    isFeatured: boolean;
    isActive: boolean;
    sortOrder: number;
    metaTitle: string | null;
    metaDescription: string | null;
  };
  options: ParsedOptionLine[];
  imageUpdates: {
    altById: Map<number, string>;
    orderById: Map<number, number>;
    removeIds: number[];
  };
}

const AVAILABILITY_VALUES: ProductAvailability[] = ["in_stock", "out_of_stock", "pre_order", "enquire"];

export function parseProductForm(form: FormData, context: { currency: string; productId?: number }): ParsedProductForm | FieldErrors {
  const reader = new FormReader(form);
  const errors: FieldErrors = reader.errors;

  const name = reader.text("name").trim();
  if (name.length < 2) errors.name ??= "Enter a product name (at least 2 characters).";
  if (name.length > 120) errors.name ??= "Keep the name under 120 characters.";

  const requestedSlug = slugify(reader.text("slug").trim() || name);
  if (!requestedSlug) errors.slug ??= "The product needs a usable slug.";

  const categoryId = reader.int("categoryId", 1, Number.MAX_SAFE_INTEGER);
  if (categoryId === null) errors.categoryId ??= "Choose a category.";

  const subcategoryId = reader.int("subcategoryId", 1, Number.MAX_SAFE_INTEGER);

  const priceCents = reader.price("price");
  const compareRaw = reader.text("compareAtPrice").trim();
  const compareAtPriceCents = compareRaw === "" ? null : reader.price("compareAtPrice");
  if (compareAtPriceCents !== null && priceCents !== null && compareAtPriceCents <= priceCents) {
    errors.compareAtPrice ??= "The compare-at price should be higher than the price.";
  }

  const availabilityRaw = reader.text("availability");
  // The admin form always posts this field; an absent one (API use, tests) defaults to in stock.
  const availability = (AVAILABILITY_VALUES as string[]).includes(availabilityRaw)
    ? (availabilityRaw as ProductAvailability)
    : availabilityRaw === ""
      ? "in_stock"
      : null;
  if (!availability) errors.availability ??= "Choose an availability status.";

  const stockQuantity = reader.int("stockQuantity", 0, 1_000_000);
  const sortOrder = reader.int("sortOrder", 0, 100_000) ?? 0;

  const optionsParsed = parseOptionsSyntax(reader.text("options"));
  if (optionsParsed.errors.length > 0) {
    errors.options ??= optionsParsed.errors.join(" ");
  }

  // Image bookkeeping fields.
  const altById = new Map<number, string>();
  const orderById = new Map<number, number>();
  const removeIds: number[] = [];
  for (const raw of form.keys()) {
    const altMatch = raw.match(/^img_alt_(\d+)$/);
    if (altMatch?.[1]) altById.set(Number(altMatch[1]), reader.text(raw).trim().slice(0, 300));
    const orderMatch = raw.match(/^img_order_(\d+)$/);
    if (orderMatch?.[1]) {
      const n = Number(reader.text(raw));
      if (Number.isInteger(n) && n >= 0 && n <= 999) orderById.set(Number(orderMatch[1]), n);
    }
    const removeMatch = raw.match(/^img_remove_(\d+)$/);
    if (removeMatch?.[1] && reader.bool(raw)) removeIds.push(Number(removeMatch[1]));
  }

  if (Object.keys(errors).length > 0 || !requestedSlug || categoryId === null || !availability) {
    return errors;
  }

  const slug = findAvailableSlug(requestedSlug, (candidate) =>
    isProductSlugTaken(candidate, context.productId),
  );

  const currencyRaw = reader.text("currency").trim().toUpperCase();
  const currency = /^[A-Z]{3}$/.test(currencyRaw) ? currencyRaw : context.currency;

  return {
    values: {
      name,
      slug,
      sku: reader.optionalText("sku") !== null ? reader.optionalText("sku")!.slice(0, 60) : null,
      shortDescription: reader.optionalText("shortDescription")?.slice(0, 300) ?? null,
      description: reader.optionalText("description")?.slice(0, 10_000) ?? null,
      categoryId,
      subcategoryId: subcategoryId ?? null,
      brand: reader.optionalText("brand")?.slice(0, 60) ?? null,
      priceCents,
      currency,
      compareAtPriceCents,
      availability,
      stockQuantity,
      isFeatured: reader.bool("isFeatured"),
      isActive: reader.bool("isActive"),
      sortOrder,
      metaTitle: reader.optionalText("metaTitle")?.slice(0, 70) ?? null,
      metaDescription: reader.optionalText("metaDescription")?.slice(0, 200) ?? null,
    },
    options: optionsParsed.options,
    imageUpdates: { altById, orderById, removeIds },
  };
}

/* ────────────────────────────────────────────────────────────────
 *  Product mutations
 * ──────────────────────────────────────────────────────────────── */

function replaceProductOptions(productId: number, options: ParsedOptionLine[]): void {
  const db = getDb();
  db.delete(productOptions).where(eq(productOptions.productId, productId)).run();
  options.forEach((option, optionIndex) => {
    const optionRow = db
      .insert(productOptions)
      .values({ productId, name: option.name, sortOrder: optionIndex })
      .returning({ id: productOptions.id })
      .get();
    db.insert(productOptionValues)
      .values(
        option.values.map((value, valueIndex) => ({
          optionId: optionRow!.id,
          value: value.value,
          priceDeltaCents: value.priceDeltaCents,
          sortOrder: valueIndex,
        })),
      )
      .run();
  });
}

export function createProduct(parsed: ParsedProductForm, uploads: { mediaId: number }[]): number {
  const db = getDb();
  return db.transaction((tx) => {
    // Publishing safeguard: a brand-new product has no approved image yet
    // (uploads always start as pending_review), so a requested publish is
    // downgraded to a draft. The action layer surfaces why.
    const effective = { ...parsed.values };
    if (effective.isActive) effective.isActive = false;
    const row = tx
      .insert(products)
      .values(effective)
      .returning({ id: products.id })
      .get();
    const productId = row!.id;
    replaceProductOptions(productId, parsed.options);
    uploads.forEach((upload, index) => {
      tx.insert(productImages)
        .values({ productId, mediaId: upload.mediaId, sortOrder: index })
        .run();
    });
    return productId;
  });
}

export function updateProduct(
  productId: number,
  parsed: ParsedProductForm,
  uploads: { mediaId: number }[],
): void {
  const db = getDb();
  db.transaction((tx) => {
    const existing = tx.select().from(products).where(eq(products.id, productId)).get();
    if (!existing) throw new AppError("That product no longer exists.");

    // Publishing safeguard: publishing (activating) a hidden product requires
    // an approved primary image. Products that are already published stay
    // published and saveable — legacy rows are never force-unpublished here.
    if (!existing.isActive && parsed.values.isActive && !hasApprovedPrimaryImage(productId)) {
      throw new AppError(
        "Publishing needs an approved primary image first. Approve the main photo on this product, then publish.",
      );
    }

    tx.update(products)
      .set({ ...parsed.values, updatedAt: new Date() })
      .where(eq(products.id, productId))
      .run();

    if (existing.slug !== parsed.values.slug) {
      recordSlugRedirect("product", existing.slug, productId);
    }

    replaceProductOptions(productId, parsed.options);

    for (const mediaId of parsed.imageUpdates.removeIds) {
      tx.delete(productImages)
        .where(and(eq(productImages.productId, productId), eq(productImages.mediaId, mediaId)))
        .run();
    }
    for (const [mediaId, alt] of parsed.imageUpdates.altById) {
      tx.update(productImages).set({ altText: alt }).where(and(eq(productImages.productId, productId), eq(productImages.mediaId, mediaId))).run();
    }
    for (const [mediaId, order] of parsed.imageUpdates.orderById) {
      tx.update(productImages).set({ sortOrder: order }).where(and(eq(productImages.productId, productId), eq(productImages.mediaId, mediaId))).run();
    }
    for (const upload of uploads) {
      const maxOrder = tx
        .select({ max: sql<number>`coalesce(max(${productImages.sortOrder}), -1)` })
        .from(productImages)
        .where(eq(productImages.productId, productId))
        .get()?.max ?? -1;
      tx.insert(productImages)
        .values({ productId, mediaId: upload.mediaId, sortOrder: maxOrder + 1 })
        .onConflictDoNothing()
        .run();
    }
  });
}

export function deleteProduct(productId: number): void {
  getDb().delete(products).where(eq(products.id, productId)).run();
}

/**
 * Records the owner's verdict on one image as a picture of this product.
 * Unknown product/image pairs are ignored rather than inserted.
 */
export function setProductImageStatus(productId: number, mediaId: number, status: ProductImageStatus): void {
  const result = getDb()
    .update(productImages)
    .set({ approvalStatus: status })
    .where(and(eq(productImages.productId, productId), eq(productImages.mediaId, mediaId)))
    .run();
  if (result.changes === 0) {
    throw new AppError("That image is not attached to this product.");
  }
}

export function toggleProductFlag(productId: number, flag: "isFeatured" | "isActive"): boolean {
  const db = getDb();
  const current = db.select({ value: products[flag] }).from(products).where(eq(products.id, productId)).get();
  if (!current) throw new AppError("That product no longer exists.");
  const next = !current.value;
  // Same publishing safeguard as the product form: hidden → published needs
  // an approved primary image. Unpublishing is always allowed.
  if (flag === "isActive" && next && !hasApprovedPrimaryImage(productId)) {
    throw new AppError(
      "Publishing needs an approved primary image first. Approve the main photo on this product, then publish.",
    );
  }
  db.update(products).set({ [flag]: next, updatedAt: new Date() }).where(eq(products.id, productId)).run();
  return next;
}

/* ────────────────────────────────────────────────────────────────
 *  Category mutations
 * ──────────────────────────────────────────────────────────────── */

export interface ParsedCategoryForm {
  name: string;
  slug: string;
  kind: "products" | "services";
  tagline: string | null;
  description: string | null;
  sortOrder: number;
  isActive: boolean;
  imageMediaId: number | null;
}

export function parseCategoryForm(form: FormData, categoryId?: number): ParsedCategoryForm | FieldErrors {
  const reader = new FormReader(form);
  const errors: FieldErrors = reader.errors;

  const name = reader.text("name").trim();
  if (name.length < 2) errors.name ??= "Enter a category name.";
  const requestedSlug = slugify(reader.text("slug").trim() || name);
  if (!requestedSlug) errors.slug ??= "The category needs a usable slug.";

  const kindRaw = reader.text("kind");
  const kind = kindRaw === "services" ? "services" : "products";
  const imageId = reader.int("imageMediaId", 1, Number.MAX_SAFE_INTEGER);
  const sortOrder = reader.int("sortOrder", 0, 100_000) ?? 0;

  if (Object.keys(errors).length > 0 || !requestedSlug) return errors;

  const slug = findAvailableSlug(requestedSlug, (candidate) => isCategorySlugTaken(candidate, categoryId));
  return {
    name,
    slug,
    kind,
    tagline: reader.optionalText("tagline")?.slice(0, 120) ?? null,
    description: reader.optionalText("description")?.slice(0, 2000) ?? null,
    sortOrder,
    isActive: reader.bool("isActive"),
    imageMediaId: imageId ?? null,
  };
}

export function createCategory(parsed: ParsedCategoryForm): number {
  const row = getDb()
    .insert(categories)
    .values({ ...parsed, isSystem: false })
    .returning({ id: categories.id })
    .get();
  return row!.id;
}

export function updateCategory(categoryId: number, parsed: ParsedCategoryForm): void {
  const db = getDb();
  const existing = db.select().from(categories).where(eq(categories.id, categoryId)).get();
  if (!existing) throw new AppError("That category no longer exists.");

  // System categories keep their slug so storefront links stay stable.
  const slug = existing.isSystem ? existing.slug : parsed.slug;
  db.update(categories)
    .set({ ...parsed, slug, updatedAt: new Date() })
    .where(eq(categories.id, categoryId))
    .run();
  if (existing.slug !== slug) recordSlugRedirect("category", existing.slug, categoryId);
}

/**
 * Deletes a non-system category that has no products. Returns a
 * user-facing error message when deletion is not safe.
 */
export function deleteCategory(categoryId: number): string | null {
  const db = getDb();
  const existing = db.select().from(categories).where(eq(categories.id, categoryId)).get();
  if (!existing) return "That category no longer exists.";
  if (existing.isSystem) {
    return "The four launch categories cannot be deleted. Deactivate it instead if you no longer sell this range.";
  }
  const productCount =
    db.select({ n: sql<number>`count(*)` }).from(products).where(eq(products.categoryId, categoryId)).get()?.n ?? 0;
  if (productCount > 0) {
    return `This category still has ${productCount} product(s). Move them to another category first.`;
  }
  db.delete(categories).where(eq(categories.id, categoryId)).run();
  return null;
}

export function createSubcategory(categoryId: number, name: string): string | null {
  const trimmed = name.trim();
  if (trimmed.length < 1) return "Enter a name.";
  if (trimmed.length > 60) return "Keep the name under 60 characters.";
  const db = getDb();
  const slug = findAvailableSlug(slugify(trimmed) || "group", (candidate) =>
    db
      .select({ id: subcategories.id })
      .from(subcategories)
      .where(and(eq(subcategories.categoryId, categoryId), eq(subcategories.slug, candidate)))
      .get() !== undefined,
  );
  db.insert(subcategories).values({ categoryId, name: trimmed, slug }).run();
  return null;
}

export function renameSubcategory(subcategoryId: number, name: string): string | null {
  const trimmed = name.trim();
  if (trimmed.length < 1) return "Enter a name.";
  getDb().update(subcategories).set({ name: trimmed }).where(eq(subcategories.id, subcategoryId)).run();
  return null;
}

export function deleteSubcategory(subcategoryId: number): void {
  // Products keep their data; the reference is set to NULL.
  getDb().delete(subcategories).where(eq(subcategories.id, subcategoryId)).run();
}

/* ────────────────────────────────────────────────────────────────
 *  Admin listing
 * ──────────────────────────────────────────────────────────────── */

export interface AdminProductListQuery {
  q?: string;
  categoryId?: number;
  status?: "published" | "hidden" | "featured";
  /** Derived image readiness; see image-readiness.ts. */
  imageStatus?: "missing" | "pending" | "approved" | "rejected" | "replacement";
  page?: number;
}

export function listProductsForAdmin(query: AdminProductListQuery) {
  const db = getDb();
  const perPage = 20;
  const page = Math.max(query.page ?? 1, 1);

  const conditions: (SQL | undefined)[] = [];
  if (query.q) {
    const like = `%${query.q.replace(/[%_]/g, (c) => `\\${c}`)}%`;
    conditions.push(sql`(${products.name} like ${like} escape '\\' or coalesce(${products.sku}, '') like ${like} escape '\\')`);
  }
  if (query.categoryId) conditions.push(eq(products.categoryId, query.categoryId));
  if (query.status === "published") conditions.push(eq(products.isActive, true));
  if (query.status === "hidden") conditions.push(eq(products.isActive, false));
  if (query.status === "featured") conditions.push(eq(products.isFeatured, true));

  // Readiness is derived from image rows, so it filters by id set: resolve
  // the matching products first, then constrain the main query to them.
  if (query.imageStatus) {
    const ids = db
      .select({ id: products.id })
      .from(products)
      .where(and(...conditions.filter((c): c is SQL => c !== undefined)))
      .all()
      .map((row) => row.id);
    const matching = [...summarizeProductImages(ids).entries()]
      .filter(([, summary]) => summary.readiness === query.imageStatus)
      .map(([id]) => id);
    conditions.push(matching.length > 0 ? inArray(products.id, matching) : sql`0 = 1`);
  }
  const where = and(...conditions.filter((c): c is SQL => c !== undefined));

  const total =
    db.select({ n: sql<number>`count(*)` }).from(products).where(where).get()?.n ?? 0;

  const rows = db
    .select({
      id: products.id,
      name: products.name,
      slug: products.slug,
      sku: products.sku,
      priceCents: products.priceCents,
      currency: products.currency,
      availability: products.availability,
      isActive: products.isActive,
      isFeatured: products.isFeatured,
      updatedAt: products.updatedAt,
      categoryName: categories.name,
    })
    .from(products)
    .innerJoin(categories, eq(products.categoryId, categories.id))
    .where(where)
    .orderBy(asc(products.sortOrder), desc(products.updatedAt))
    .limit(perPage)
    .offset((page - 1) * perPage)
    .all();

  const images = summarizeProductImages(rows.map((row) => row.id));
  return { rows, images, total, page, perPage, pageCount: Math.max(1, Math.ceil(total / perPage)) };
}

/** Form helper: prefill price inputs. */
export function priceInput(cents: number | null): string {
  return centsToInput(cents);
}

export function listAllCategoriesForAdmin() {
  return getDb()
    .select({
      id: categories.id,
      name: categories.name,
      slug: categories.slug,
      kind: categories.kind,
      tagline: categories.tagline,
      description: categories.description,
      sortOrder: categories.sortOrder,
      isActive: categories.isActive,
      isSystem: categories.isSystem,
      imageMediaId: categories.imageMediaId,
    })
    .from(categories)
    .orderBy(asc(categories.sortOrder), asc(categories.id))
    .all();
}

export function listSubcategoriesForAdmin(categoryId: number) {
  return getDb()
    .select()
    .from(subcategories)
    .where(eq(subcategories.categoryId, categoryId))
    .orderBy(asc(subcategories.sortOrder), asc(subcategories.id))
    .all();
}

export function listProductImagesForAdmin(productId: number) {
  return getDb()
    .select({
      mediaId: productImages.mediaId,
      altText: productImages.altText,
      sortOrder: productImages.sortOrder,
      approvalStatus: productImages.approvalStatus,
      storageKey: sql<string>`(select storage_key from media where media.id = ${productImages.mediaId})`,
    })
    .from(productImages)
    .where(eq(productImages.productId, productId))
    .orderBy(asc(productImages.sortOrder), asc(productImages.id))
    .all();
}

export function subcategoryOptionsForSelect(categoryId: number) {
  return getDb()
    .select({ id: subcategories.id, name: subcategories.name })
    .from(subcategories)
    .where(eq(subcategories.categoryId, categoryId))
    .orderBy(asc(subcategories.sortOrder))
    .all();
}

/** Every subcategory with its parent id — for the product form's grouped select. */
export function listAllSubcategoriesForAdmin(): { id: number; name: string; categoryId: number }[] {
  return getDb()
    .select({ id: subcategories.id, name: subcategories.name, categoryId: subcategories.categoryId })
    .from(subcategories)
    .orderBy(asc(subcategories.sortOrder), asc(subcategories.id))
    .all();
}

export function countProductsByCategory(): Map<number, { total: number; active: number }> {
  const rows = getDb()
    .select({
      categoryId: products.categoryId,
      total: sql<number>`count(*)`,
      active: sql<number>`sum(case when ${products.isActive} = 1 then 1 else 0 end)`,
    })
    .from(products)
    .groupBy(products.categoryId)
    .all();
  return new Map(rows.map((row) => [row.categoryId, { total: row.total, active: row.active }]));
}

export function productsInCategories(categoryIds: number[]) {
  if (categoryIds.length === 0) return [];
  return getDb().select({ id: products.id }).from(products).where(inArray(products.categoryId, categoryIds)).all();
}
