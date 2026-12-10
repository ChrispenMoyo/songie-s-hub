import { and, asc, desc, eq, inArray, ne, sql, type SQL } from "drizzle-orm";
import { getDb, type DbExecutor } from "../db";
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
import { deleteMediaIfUnused } from "./media";

/* ────────────────────────────────────────────────────────────────
 *  Slug helpers
 * ──────────────────────────────────────────────────────────────── */

async function isProductSlugTaken(slug: string, exceptId?: number): Promise<boolean> {
  if ((RESERVED_PRODUCT_SLUGS as readonly string[]).includes(slug)) return true;
  const db = getDb();
  const hit = await db
    .select({ id: products.id })
    .from(products)
    .where(exceptId ? and(eq(products.slug, slug), ne(products.id, exceptId)) : eq(products.slug, slug));
  if (hit.length > 0) return true;
  const categoryHit = await db.select({ id: categories.id }).from(categories).where(eq(categories.slug, slug));
  return categoryHit.length > 0;
}

async function isCategorySlugTaken(slug: string, exceptId?: number): Promise<boolean> {
  const db = getDb();
  const hit = await db
    .select({ id: categories.id })
    .from(categories)
    .where(exceptId ? and(eq(categories.slug, slug), ne(categories.id, exceptId)) : eq(categories.slug, slug));
  return hit.length > 0;
}

async function recordSlugRedirect(entity: "product" | "category" | "service", oldSlug: string, entityId: number): Promise<void> {
  if (!oldSlug) return;
  const db = getDb();
  await db
    .insert(slugRedirects)
    .values({ entity, oldSlug, entityId })
    .onConflictDoUpdate({ target: [slugRedirects.entity, slugRedirects.oldSlug], set: { entityId } });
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

export async function parseProductForm(form: FormData, context: { currency: string; productId?: number }): Promise<ParsedProductForm | FieldErrors> {
  const reader = new FormReader(form);
  const errors: FieldErrors = reader.errors;

  const name = reader.text("name").trim();
  if (name.length < 2) errors.name ??= "Enter a product name (at least 2 characters).";
  if (name.length > 120) errors.name ??= "Keep the name under 120 characters.";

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

  if (Object.keys(errors).length > 0 || categoryId === null || !availability) {
    return errors;
  }

  // Generate slug from the product name, ensuring uniqueness.
  const slugBase = slugify(name);
  const slug = await findAvailableSlug(slugBase, (candidate) =>
    isProductSlugTaken(candidate, context.productId),
  );

  const currencyRaw = reader.text("currency").trim().toUpperCase();
  const currency = /^[A-Z]{3}$/.test(currencyRaw) ? currencyRaw : context.currency;

  return {
    values: {
      name,
      slug,
      sku: reader.optionalText("sku") !== null ? reader.optionalText("sku")!.slice(0, 60) : null,
      // shortDescription is no longer entered via the form; preserve column if
      // existing products have data, but do not attempt to read it from the form.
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

async function replaceProductOptions(tx: DbExecutor, productId: number, options: ParsedOptionLine[]): Promise<void> {
  await tx.delete(productOptions).where(eq(productOptions.productId, productId));
  for (const [optionIndex, option] of options.entries()) {
    const optionRows = await tx
      .insert(productOptions)
      .values({ productId, name: option.name, sortOrder: optionIndex })
      .returning({ id: productOptions.id });
    await tx.insert(productOptionValues).values(
      option.values.map((value, valueIndex) => ({
        optionId: optionRows[0]!.id,
        value: value.value,
        priceDeltaCents: value.priceDeltaCents,
        sortOrder: valueIndex,
      })),
    );
  }
}

export async function createProduct(parsed: ParsedProductForm, uploads: { mediaId: number }[]): Promise<number> {
  const db = getDb();
  return db.transaction(async (tx) => {
    // New products are published immediately. The admin can uncheck
    // "Published" later if a draft is needed, but the default path is
    // immediate visibility on the storefront.
    const effective = { ...parsed.values };
    // Ensure isActive is preserved as-is (default: true for new products)
    // The admin's "Published" checkbox state is already in parsed.values.isActive.
    const rows = await tx.insert(products).values(effective).returning({ id: products.id });
    const productId = rows[0]!.id;
    await replaceProductOptions(tx, productId, parsed.options);
    for (const [index, upload] of uploads.entries()) {
      await tx.insert(productImages).values({ productId, mediaId: upload.mediaId, sortOrder: index });
    }
    return productId;
  });
}

export async function updateProduct(
  productId: number,
  parsed: ParsedProductForm,
  uploads: { mediaId: number }[],
): Promise<void> {
  const db = getDb();
  await db.transaction(async (tx) => {
    const existingRows = await tx.select().from(products).where(eq(products.id, productId));
    const existing = existingRows[0];
    if (!existing) throw new AppError("That product no longer exists.");

    // Publishing safeguard: publishing (activating) a hidden product requires
    // an approved primary image. Products that are already published stay
    // published and saveable — legacy rows are never force-unpublished here.
    if (!existing.isActive && parsed.values.isActive && !(await hasApprovedPrimaryImage(tx, productId))) {
      throw new AppError(
        "Publishing needs an approved primary image first. Approve the main photo on this product, then publish.",
      );
    }

    await tx
      .update(products)
      .set({ ...parsed.values, updatedAt: new Date() })
      .where(eq(products.id, productId));

    if (existing.slug !== parsed.values.slug) {
      await recordSlugRedirect("product", existing.slug, productId);
    }

    await replaceProductOptions(tx, productId, parsed.options);

    for (const mediaId of parsed.imageUpdates.removeIds) {
      await tx
        .delete(productImages)
        .where(and(eq(productImages.productId, productId), eq(productImages.mediaId, mediaId)));
    }
    for (const [mediaId, alt] of parsed.imageUpdates.altById) {
      await tx.update(productImages).set({ altText: alt }).where(and(eq(productImages.productId, productId), eq(productImages.mediaId, mediaId)));
    }
    for (const [mediaId, order] of parsed.imageUpdates.orderById) {
      await tx.update(productImages).set({ sortOrder: order }).where(and(eq(productImages.productId, productId), eq(productImages.mediaId, mediaId)));
    }
    for (const upload of uploads) {
      const maxRows = await tx
        .select({ max: sql<number>`coalesce(max(${productImages.sortOrder}), -1)::int` })
        .from(productImages)
        .where(eq(productImages.productId, productId));
      const maxOrder = maxRows[0]?.max ?? -1;
      await tx
        .insert(productImages)
        .values({ productId, mediaId: upload.mediaId, sortOrder: maxOrder + 1 })
        .onConflictDoNothing();
    }
  });
}

export async function deleteProduct(productId: number): Promise<void> {
  const db = getDb();
  const linked = await db
    .select({ mediaId: productImages.mediaId })
    .from(productImages)
    .where(eq(productImages.productId, productId));
  await db.delete(products).where(eq(products.id, productId));
  // The cascade removed this product's gallery rows. Any of its images that
  // are now referenced nowhere are deleted with their stored files by the
  // shared helper — media still used by other products, services, categories
  // or brand settings is kept.
  for (const row of linked) {
    await deleteMediaIfUnused(row.mediaId);
  }
}

/**
 * Records the owner's verdict on one image as a picture of this product.
 * Unknown product/image pairs are ignored rather than inserted.
 * (No-op in the new workflow: images are accepted immediately without approval.)
 * @deprecated Image approval is no longer used; new products accept images immediately.
 */
export async function setProductImageStatus(
  _productId: number,
  _mediaId: number,
  _status: ProductImageStatus,
): Promise<void> {
  // Image approval is no longer part of the product-creation workflow.
  // This function is preserved for legacy image records; new products
  // have images accepted on upload.
  return Promise.resolve();
}

export async function toggleProductFlag(productId: number, flag: "isFeatured" | "isActive"): Promise<boolean> {
  const db = getDb();
  const currentRows = await db.select({ value: products[flag] }).from(products).where(eq(products.id, productId));
  const current = currentRows[0];
  if (!current) throw new AppError("That product no longer exists.");
  const next = !current.value;
  // Same publishing safeguard as the product form: hidden → published needs
  // an approved primary image. Unpublishing is always allowed.
  if (flag === "isActive" && next && !(await hasApprovedPrimaryImage(db, productId))) {
    throw new AppError(
      "Publishing needs an approved primary image first. Approve the main photo on this product, then publish.",
    );
  }
  await db.update(products).set({ [flag]: next, updatedAt: new Date() }).where(eq(products.id, productId));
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

export async function parseCategoryForm(form: FormData, categoryId?: number): Promise<ParsedCategoryForm | FieldErrors> {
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

  const slug = await findAvailableSlug(requestedSlug, (candidate) => isCategorySlugTaken(candidate, categoryId));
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

export async function createCategory(parsed: ParsedCategoryForm): Promise<number> {
  const rows = await getDb()
    .insert(categories)
    .values({ ...parsed, isSystem: false })
    .returning({ id: categories.id });
  return rows[0]!.id;
}

export async function updateCategory(categoryId: number, parsed: ParsedCategoryForm): Promise<void> {
  const db = getDb();
  const existingRows = await db.select().from(categories).where(eq(categories.id, categoryId));
  const existing = existingRows[0];
  if (!existing) throw new AppError("That category no longer exists.");

  // System categories keep their slug so storefront links stay stable.
  const slug = existing.isSystem ? existing.slug : parsed.slug;
  await db
    .update(categories)
    .set({ ...parsed, slug, updatedAt: new Date() })
    .where(eq(categories.id, categoryId));
  if (existing.slug !== slug) await recordSlugRedirect("category", existing.slug, categoryId);
}

/**
 * Deletes a non-system category that has no products. Returns a
 * user-facing error message when deletion is not safe.
 */
export async function deleteCategory(categoryId: number): Promise<string | null> {
  const db = getDb();
  const existingRows = await db.select().from(categories).where(eq(categories.id, categoryId));
  const existing = existingRows[0];
  if (!existing) return "That category no longer exists.";
  if (existing.isSystem) {
    return "The four launch categories cannot be deleted. Deactivate it instead if you no longer sell this range.";
  }
  const countRows = await db
    .select({ n: sql<number>`count(*)::int` })
    .from(products)
    .where(eq(products.categoryId, categoryId));
  const productCount = countRows[0]?.n ?? 0;
  if (productCount > 0) {
    return `This category still has ${productCount} product(s). Move them to another category first.`;
  }
  await db.delete(categories).where(eq(categories.id, categoryId));
  return null;
}

export async function createSubcategory(categoryId: number, name: string): Promise<string | null> {
  const trimmed = name.trim();
  if (trimmed.length < 1) return "Enter a name.";
  if (trimmed.length > 60) return "Keep the name under 60 characters.";
  const db = getDb();
  const slug = await findAvailableSlug(slugify(trimmed) || "group", async (candidate) => {
    const hit = await db
      .select({ id: subcategories.id })
      .from(subcategories)
      .where(and(eq(subcategories.categoryId, categoryId), eq(subcategories.slug, candidate)));
    return hit.length > 0;
  });
  await db.insert(subcategories).values({ categoryId, name: trimmed, slug });
  return null;
}

export async function renameSubcategory(subcategoryId: number, name: string): Promise<string | null> {
  const trimmed = name.trim();
  if (trimmed.length < 1) return "Enter a name.";
  await getDb().update(subcategories).set({ name: trimmed }).where(eq(subcategories.id, subcategoryId));
  return null;
}

export async function deleteSubcategory(subcategoryId: number): Promise<void> {
  // Products keep their data; the reference is set to NULL.
  await getDb().delete(subcategories).where(eq(subcategories.id, subcategoryId));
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

export async function listProductsForAdmin(query: AdminProductListQuery) {
  const db = getDb();
  const perPage = 20;
  const page = Math.max(query.page ?? 1, 1);

  const conditions: (SQL | undefined)[] = [];
  if (query.q) {
    // PostgreSQL's LIKE is case-sensitive; ILIKE keeps the previous
    // case-insensitive admin search behaviour.
    const like = `%${query.q.replace(/[%_]/g, (c) => `\\${c}`)}%`;
    conditions.push(sql`(${products.name} ilike ${like} escape '\\' or coalesce(${products.sku}, '') ilike ${like} escape '\\')`);
  }
  if (query.categoryId) conditions.push(eq(products.categoryId, query.categoryId));
  if (query.status === "published") conditions.push(eq(products.isActive, true));
  if (query.status === "hidden") conditions.push(eq(products.isActive, false));
  if (query.status === "featured") conditions.push(eq(products.isFeatured, true));

  const filteredWhere = and(...conditions.filter((c): c is SQL => c !== undefined));

  // Readiness is derived from image rows, so it filters by id set: resolve
  // the matching products first, then constrain the main query to them.
  if (query.imageStatus) {
    const ids = (
      await db
        .select({ id: products.id })
        .from(products)
        .where(filteredWhere)
    ).map((row) => row.id);
    const matching = [...(await summarizeProductImages(ids)).entries()]
      .filter(([, summary]) => summary.readiness === query.imageStatus)
      .map(([id]) => id);
    conditions.push(matching.length > 0 ? inArray(products.id, matching) : sql`0 = 1`);
  }
  const where = and(...conditions.filter((c): c is SQL => c !== undefined));

  const totalRows = await db.select({ n: sql<number>`count(*)::int` }).from(products).where(where);
  const total = totalRows[0]?.n ?? 0;

  const rows = await db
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
    .offset((page - 1) * perPage);

  const images = await summarizeProductImages(rows.map((row) => row.id));
  return { rows, images, total, page, perPage, pageCount: Math.max(1, Math.ceil(total / perPage)) };
}

/** Form helper: prefill price inputs. */
export function priceInput(cents: number | null): string {
  return centsToInput(cents);
}

export async function listAllCategoriesForAdmin() {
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
    .orderBy(asc(categories.sortOrder), asc(categories.id));
}

export async function listSubcategoriesForAdmin(categoryId: number) {
  return getDb()
    .select()
    .from(subcategories)
    .where(eq(subcategories.categoryId, categoryId))
    .orderBy(asc(subcategories.sortOrder), asc(subcategories.id));
}

export async function listProductImagesForAdmin(productId: number) {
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
    .orderBy(asc(productImages.sortOrder), asc(productImages.id));
}

export async function subcategoryOptionsForSelect(categoryId: number) {
  return getDb()
    .select({ id: subcategories.id, name: subcategories.name })
    .from(subcategories)
    .where(eq(subcategories.categoryId, categoryId))
    .orderBy(asc(subcategories.sortOrder));
}

/** Every subcategory with its parent id — for the product form's grouped select. */
export async function listAllSubcategoriesForAdmin(): Promise<{ id: number; name: string; categoryId: number }[]> {
  return getDb()
    .select({ id: subcategories.id, name: subcategories.name, categoryId: subcategories.categoryId })
    .from(subcategories)
    .orderBy(asc(subcategories.sortOrder), asc(subcategories.id));
}

export async function countProductsByCategory(): Promise<Map<number, { total: number; active: number }>> {
  const rows = await getDb()
    .select({
      categoryId: products.categoryId,
      total: sql<number>`count(*)::int`,
      active: sql<number>`sum(case when ${products.isActive} then 1 else 0 end)::int`,
    })
    .from(products)
    .groupBy(products.categoryId);
  return new Map(rows.map((row) => [row.categoryId, { total: row.total, active: row.active }]));
}

export async function productsInCategories(categoryIds: number[]) {
  if (categoryIds.length === 0) return [];
  return getDb().select({ id: products.id }).from(products).where(inArray(products.categoryId, categoryIds));
}
