import { and, asc, desc, eq, gte, inArray, isNotNull, lte, ne, sql, type SQL } from "drizzle-orm";
import { getDb } from "../db";
import {
  categories,
  categories as categoriesTable,
  designServices,
  media,
  productImages,
  productOptionValues,
  productOptions,
  products,
  serviceImages,
  slugRedirects,
  subcategories,
} from "../db/schema";
import type { AttributeFilterGroup, ProductCardView, ProductDetailView } from "../catalogue/types";
import type { ProductAvailability } from "../constants";

/* ────────────────────────────────────────────────────────────────
 *  Categories
 * ──────────────────────────────────────────────────────────────── */

export interface CategoryView {
  id: number;
  name: string;
  slug: string;
  kind: "products" | "services";
  tagline: string | null;
  description: string | null;
  imageUrl: string | null;
  imageAlt: string;
  productCount: number;
}

export async function listActiveProductCategories(): Promise<CategoryView[]> {
  const rows = await getDb()
    .select({
      id: categories.id,
      name: categories.name,
      slug: categories.slug,
      kind: categories.kind,
      tagline: categories.tagline,
      description: categories.description,
      imageKey: media.storageKey,
    })
    .from(categories)
    .leftJoin(media, eq(categories.imageMediaId, media.id))
    .where(and(eq(categories.isActive, true), eq(categories.kind, "products")))
    .orderBy(asc(categories.sortOrder), asc(categories.id));

  const counts = await productCountsByCategory();
  return rows.map((row) => ({
    id: row.id,
    name: row.name,
    slug: row.slug,
    kind: row.kind,
    tagline: row.tagline,
    description: row.description,
    imageUrl: row.imageKey ? `/media/${row.imageKey}` : null,
    imageAlt: row.name,
    productCount: counts.get(row.id) ?? 0,
  }));
}

export async function getCategoryBySlug(slug: string): Promise<CategoryView | null> {
  const rows = await getDb()
    .select({
      id: categories.id,
      name: categories.name,
      slug: categories.slug,
      kind: categories.kind,
      tagline: categories.tagline,
      description: categories.description,
      imageKey: categories.imageMediaId,
      isActive: categories.isActive,
    })
    .from(categories)
    .where(eq(categories.slug, slug));
  const row = rows[0];
  if (!row || !row.isActive || row.kind !== "products") return null;
  const counts = await productCountsByCategory();
  return {
    id: row.id,
    name: row.name,
    slug: row.slug,
    kind: row.kind,
    tagline: row.tagline,
    description: row.description,
    imageUrl: row.imageKey ? `/media/${row.imageKey}` : null,
    imageAlt: row.name,
    productCount: counts.get(row.id) ?? 0,
  };
}

/** Old slug → category id, for 301 redirects after a rename. */
export async function findCategorySlugRedirect(oldSlug: string): Promise<number | null> {
  const rows = await getDb()
    .select({ entityId: slugRedirects.entityId })
    .from(slugRedirects)
    .where(and(eq(slugRedirects.entity, "category"), eq(slugRedirects.oldSlug, oldSlug)));
  return rows[0]?.entityId ?? null;
}

export async function getCategoryById(id: number) {
  const rows = await getDb().select().from(categories).where(eq(categories.id, id));
  return rows[0] ?? null;
}

export async function listSubcategories(categoryId: number) {
  return getDb()
    .select()
    .from(subcategories)
    .where(and(eq(subcategories.categoryId, categoryId), eq(subcategories.isActive, true)))
    .orderBy(asc(subcategories.sortOrder), asc(subcategories.id));
}

/**
 * All active categories including the services one — used by homepage
 * sections that must show all four storefront destinations.
 */
export async function listActiveStorefrontCategories(): Promise<CategoryView[]> {
  const rows = await getDb()
    .select({
      id: categories.id,
      name: categories.name,
      slug: categories.slug,
      kind: categories.kind,
      tagline: categories.tagline,
      description: categories.description,
      imageKey: media.storageKey,
    })
    .from(categories)
    .leftJoin(media, eq(categories.imageMediaId, media.id))
    .where(eq(categories.isActive, true))
    .orderBy(asc(categories.sortOrder), asc(categories.id));

  const counts = await productCountsByCategory();
  return rows.map((row) => ({
    id: row.id,
    name: row.name,
    slug: row.slug,
    kind: row.kind,
    tagline: row.tagline,
    description: row.description,
    imageUrl: row.imageKey ? `/media/${row.imageKey}` : null,
    imageAlt: row.name,
    productCount: counts.get(row.id) ?? 0,
  }));
}

async function productCountsByCategory(): Promise<Map<number, number>> {
  const rows = await getDb()
    .select({ categoryId: products.categoryId, n: sql<number>`count(*)::int` })
    .from(products)
    .where(eq(products.isActive, true))
    .groupBy(products.categoryId);
  return new Map(rows.map((row) => [row.categoryId, row.n]));
}

/* ────────────────────────────────────────────────────────────────
 *  Products — card views
 * ──────────────────────────────────────────────────────────────── */

const productCardColumns = {
  id: products.id,
  name: products.name,
  slug: products.slug,
  shortDescription: products.shortDescription,
  priceCents: products.priceCents,
  compareAtPriceCents: products.compareAtPriceCents,
  currency: products.currency,
  availability: products.availability,
  categoryName: categoriesTable.name,
  categorySlug: categoriesTable.slug,
};

type ProductCardRow = {
  id: number;
  name: string;
  slug: string;
  shortDescription: string | null;
  priceCents: number | null;
  compareAtPriceCents: number | null;
  currency: string;
  availability: ProductAvailability;
  categoryName: string;
  categorySlug: string;
};

function toCardView(row: ProductCardRow, image?: { url: string | null; alt: string | null }): ProductCardView {
  return {
    ...row,
    isEnquiryOnly: row.priceCents === null,
    imageUrl: image?.url ?? null,
    imageAlt: image?.alt || row.name,
  };
}

/* ────────────────────────────────────────────────────────────────
 *  Shared helpers
 * ──────────────────────────────────────────────────────────────── */

async function primaryImagesFor(productIds: number[]): Promise<Map<number, { url: string; alt: string | null }>> {
  const map = new Map<number, { url: string; alt: string | null }>();
  if (productIds.length === 0) return map;
  const rows = await getDb()
    .select({
      productId: productImages.productId,
      storageKey: media.storageKey,
      alt: media.altText,
      placementAlt: productImages.altText,
      sortOrder: productImages.sortOrder,
      imageId: productImages.id,
    })
    .from(productImages)
    .innerJoin(media, eq(productImages.mediaId, media.id))
    .where(inArray(productImages.productId, productIds))
    .orderBy(asc(productImages.productId), asc(productImages.sortOrder), asc(productImages.id));
  for (const row of rows) {
    if (!map.has(row.productId)) {
      map.set(row.productId, { url: `/media/${row.storageKey}`, alt: row.placementAlt || row.alt });
    }
  }
  return map;
}

async function decorateCards(rows: ProductCardRow[]): Promise<ProductCardView[]> {
  const images = await primaryImagesFor(rows.map((row) => row.id));
  return rows.map((row) => toCardView(row, images.get(row.id)));
}

export interface CatalogueQuery {
  categorySlugs?: string[];
  subcategorySlug?: string;
  availability?: ProductAvailability[];
  minPriceCents?: number | null;
  maxPriceCents?: number | null;
  /** Option-value ids; products must match ≥1 value within every group. */
  attributeValueIds?: number[];
  sort?: string;
  page?: number;
  perPage?: number;
  onlyFeatured?: boolean;
}

export interface CataloguePage {
  items: ProductCardView[];
  total: number;
  page: number;
  perPage: number;
  pageCount: number;
}

/** Column that sorts null (enquiry-only) prices last in price sorts. */
function priceOrder(direction: "asc" | "desc"): SQL {
  return direction === "asc"
    ? sql`${products.priceCents} asc nulls last`
    : sql`${products.priceCents} desc nulls last`;
}

export async function queryCatalogue(query: CatalogueQuery): Promise<CataloguePage> {
  const db = getDb();
  const perPage = Math.min(Math.max(query.perPage ?? 12, 1), 48);
  const page = Math.max(query.page ?? 1, 1);

  const conditions: (SQL | undefined)[] = [eq(products.isActive, true)];

  if (query.categorySlugs && query.categorySlugs.length > 0) {
    conditions.push(inArray(categoriesTable.slug, query.categorySlugs));
  }
  if (query.subcategorySlug) {
    conditions.push(eq(subcategories.slug, query.subcategorySlug));
  }
  if (query.availability && query.availability.length > 0) {
    conditions.push(inArray(products.availability, query.availability));
  }
  if (query.minPriceCents !== null && query.minPriceCents !== undefined) {
    // A price filter means the customer wants known prices; enquiry-only rows drop out.
    conditions.push(and(isNotNull(products.priceCents), gte(products.priceCents, query.minPriceCents)));
  }
  if (query.maxPriceCents !== null && query.maxPriceCents !== undefined) {
    conditions.push(and(isNotNull(products.priceCents), lte(products.priceCents, query.maxPriceCents)));
  }
  if (query.onlyFeatured) {
    conditions.push(eq(products.isFeatured, true));
  }

  const attributeConditions = await attributeGroupConditions(query.attributeValueIds ?? []);
  conditions.push(...attributeConditions);

  const where = and(...conditions.filter((c): c is SQL => c !== undefined));

  const orderBy = (() => {
    switch (query.sort) {
      case "newest":
        return [desc(products.createdAt), desc(products.id)];
      case "name":
        return [asc(products.name), asc(products.id)];
      case "price_asc":
        return [priceOrder("asc"), asc(products.id)];
      case "price_desc":
        return [priceOrder("desc"), asc(products.id)];
      default:
        return [asc(products.sortOrder), desc(products.isFeatured), desc(products.id)];
    }
  })();

  const base = db
    .select(productCardColumns)
    .from(products)
    .innerJoin(categoriesTable, eq(products.categoryId, categoriesTable.id))
    .leftJoin(subcategories, eq(products.subcategoryId, subcategories.id))
    .where(where);

  const totalRows = await db
    .select({ n: sql<number>`count(*)::int` })
    .from(products)
    .innerJoin(categoriesTable, eq(products.categoryId, categoriesTable.id))
    .leftJoin(subcategories, eq(products.subcategoryId, subcategories.id))
    .where(where);

  const total = totalRows[0]?.n ?? 0;

  const rows = await base
    .orderBy(...orderBy)
    .limit(perPage)
    .offset((page - 1) * perPage);

  const pageCount = Math.max(1, Math.ceil(total / perPage));

  return {
    items: await decorateCards(rows),
    total,
    page: Math.min(page, pageCount),
    perPage,
    pageCount,
  };
}

/**
 * One condition per option group: at least one selected value inside that
 * group. Values not belonging to a live product in scope are ignored.
 */
async function attributeGroupConditions(valueIds: number[]): Promise<SQL[]> {
  if (valueIds.length === 0) return [];
  const db = getDb();
  const rows = await db
    .select({ id: productOptionValues.id, optionId: productOptionValues.optionId })
    .from(productOptionValues)
    .where(inArray(productOptionValues.id, valueIds));
  if (rows.length === 0) return [];

  const byOption = new Map<number, number[]>();
  for (const row of rows) {
    const list = byOption.get(row.optionId) ?? [];
    list.push(row.id);
    byOption.set(row.optionId, list);
  }

  return [...byOption.values()].map((ids) =>
    sql`exists (select 1 from ${productOptions} po
                join ${productOptionValues} pov on pov.option_id = po.id
                where po.product_id = ${products.id} and pov.id in (${sql.join(
                  ids.map((id) => sql`${id}`),
                  sql`, `,
                )}))`,
  );
}

/** Distinct option groups with counts, for building the filter UI in a category scope. */
export async function attributeFilterGroups(categoryId?: number): Promise<AttributeFilterGroup[]> {
  const db = getDb();
  const scope = categoryId
    ? sql`join products p on p.id = po.product_id and p.is_active = true and p.category_id = ${categoryId}`
    : sql`join products p on p.id = po.product_id and p.is_active = true`;

  const rows = await db.execute<{ option_name: string; value_id: number; value: string; n: number }>(sql`
    select po.name as option_name, pv.id as value_id, pv.value as value, count(*)::int as n
    from product_options po
    join product_option_values pv on pv.option_id = po.id
    ${scope}
    group by po.name, pv.id, pv.value
    order by po.name, pv.sort_order, pv.value
  `);

  const groups = new Map<string, AttributeFilterGroup>();
  for (const row of rows) {
    const group = groups.get(row.option_name) ?? { optionName: row.option_name, values: [] };
    group.values.push({ id: row.value_id, value: row.value, count: row.n });
    groups.set(row.option_name, group);
  }
  return [...groups.values()];
}

/* ────────────────────────────────────────────────────────────────
 *  Product detail & featured
 * ──────────────────────────────────────────────────────────────── */

export async function getProductBySlug(slug: string): Promise<ProductDetailView | null> {
  const db = getDb();
  const rows = await db
    .select({
      ...productCardColumns,
      sku: products.sku,
      brand: products.brand,
      description: products.description,
      stockQuantity: products.stockQuantity,
      isActive: products.isActive,
      subcategoryName: subcategories.name,
      metaTitle: products.metaTitle,
      metaDescription: products.metaDescription,
      updatedAt: products.updatedAt,
    })
    .from(products)
    .innerJoin(categoriesTable, eq(products.categoryId, categoriesTable.id))
    .leftJoin(subcategories, eq(products.subcategoryId, subcategories.id))
    .where(eq(products.slug, slug));
  const row = rows[0];
  if (!row || !row.isActive) return null;

  const images = await db
    .select({
      mediaId: media.id,
      storageKey: media.storageKey,
      mediaAlt: media.altText,
      placementAlt: productImages.altText,
    })
    .from(productImages)
    .innerJoin(media, eq(productImages.mediaId, media.id))
    .where(eq(productImages.productId, row.id))
    .orderBy(asc(productImages.sortOrder), asc(productImages.id));

  const optionRows = await db
    .select({ id: productOptions.id, name: productOptions.name, sortOrder: productOptions.sortOrder })
    .from(productOptions)
    .where(eq(productOptions.productId, row.id))
    .orderBy(asc(productOptions.sortOrder), asc(productOptions.id));

  const valueRows =
    optionRows.length > 0
      ? await db
          .select({
            optionId: productOptionValues.optionId,
            id: productOptionValues.id,
            value: productOptionValues.value,
            priceDeltaCents: productOptionValues.priceDeltaCents,
            sku: productOptionValues.sku,
            sortOrder: productOptionValues.sortOrder,
          })
          .from(productOptionValues)
          .where(
            inArray(
              productOptionValues.optionId,
              optionRows.map((option) => option.id),
            ),
          )
          .orderBy(asc(productOptionValues.sortOrder), asc(productOptionValues.id))
      : [];

  const options = optionRows.map((option) => ({
    id: option.id,
    name: option.name,
    values: valueRows
      .filter((value) => value.optionId === option.id)
      .map((value) => ({
        id: value.id,
        value: value.value,
        priceDeltaCents: value.priceDeltaCents,
        sku: value.sku,
      })),
  }));

  const primary = images[0];
  return {
    id: row.id,
    name: row.name,
    slug: row.slug,
    shortDescription: row.shortDescription,
    priceCents: row.priceCents,
    compareAtPriceCents: row.compareAtPriceCents,
    currency: row.currency,
    availability: row.availability,
    isEnquiryOnly: row.priceCents === null,
    imageUrl: primary ? `/media/${primary.storageKey}` : null,
    imageAlt: primary?.placementAlt || primary?.mediaAlt || row.name,
    categoryName: row.categoryName,
    categorySlug: row.categorySlug,
    sku: row.sku,
    brand: row.brand,
    description: row.description,
    stockQuantity: row.stockQuantity,
    options,
    images: images.map((image) => ({
      mediaId: image.mediaId,
      url: `/media/${image.storageKey}`,
      alt: image.placementAlt || image.mediaAlt || row.name,
    })),
    subcategoryName: row.subcategoryName,
    metaTitle: row.metaTitle,
    metaDescription: row.metaDescription,
    updatedAt: row.updatedAt,
  };
}

/** Old product slug → product id. */
export async function findProductSlugRedirect(oldSlug: string): Promise<number | null> {
  const rows = await getDb()
    .select({ entityId: slugRedirects.entityId })
    .from(slugRedirects)
    .where(and(eq(slugRedirects.entity, "product"), eq(slugRedirects.oldSlug, oldSlug)));
  return rows[0]?.entityId ?? null;
}

export async function getProductById(id: number) {
  const rows = await getDb().select().from(products).where(eq(products.id, id));
  return rows[0] ?? null;
}

export async function relatedProducts(product: Pick<ProductDetailView, "id" | "categorySlug">, limit = 4): Promise<ProductCardView[]> {
  const rows = await getDb()
    .select(productCardColumns)
    .from(products)
    .innerJoin(categoriesTable, eq(products.categoryId, categoriesTable.id))
    .where(
      and(
        eq(products.isActive, true),
        eq(categoriesTable.slug, product.categorySlug),
        ne(products.id, product.id),
      ),
    )
    .orderBy(asc(products.sortOrder), desc(products.id))
    .limit(limit);
  return decorateCards(rows);
}

export async function featuredProductsByCategory(categorySlug: string, limit = 3): Promise<ProductCardView[]> {
  const rows = await getDb()
    .select(productCardColumns)
    .from(products)
    .innerJoin(categoriesTable, eq(products.categoryId, categoriesTable.id))
    .where(
      and(
        eq(products.isActive, true),
        eq(categoriesTable.slug, categorySlug),
        eq(products.isFeatured, true),
      ),
    )
    .orderBy(asc(products.sortOrder), desc(products.id))
    .limit(limit);
  // Featured selection may be empty — fall back to newest so sections never look broken.
  if (rows.length > 0) return decorateCards(rows);
  const fallback = await getDb()
    .select(productCardColumns)
    .from(products)
    .innerJoin(categoriesTable, eq(products.categoryId, categoriesTable.id))
    .where(and(eq(products.isActive, true), eq(categoriesTable.slug, categorySlug)))
    .orderBy(desc(products.createdAt))
    .limit(limit);
  return decorateCards(fallback);
}

/* ────────────────────────────────────────────────────────────────
 *  Search (PostgreSQL tsvector, GIN-indexed)
 * ──────────────────────────────────────────────────────────────── */

/**
 * Builds a safe `to_tsquery` expression: prefix search per term, implicit
 * AND. Terms are reduced to bare letters/numbers, so no tsquery operator
 * syntax can be injected; the `:*` suffix is appended afterwards.
 */
export function buildSearchTsQueryExpression(rawQuery: string): string | null {
  const terms = rawQuery
    .split(/[^\p{L}\p{N}]+/u)
    .filter((term) => term.length >= 2)
    .slice(0, 8);
  if (terms.length === 0) return null;
  return terms.map((term) => `${term}:*`).join(" & ");
}

export async function searchProducts(
  rawQuery: string,
  options: { page?: number; perPage?: number; categorySlug?: string } = {},
): Promise<CataloguePage & { query: string }> {
  const perPage = Math.min(Math.max(options.perPage ?? 12, 1), 48);
  const page = Math.max(options.page ?? 1, 1);
  const tsQuery = buildSearchTsQueryExpression(rawQuery);
  if (!tsQuery) {
    return { items: [], total: 0, page: 1, perPage, pageCount: 1, query: rawQuery };
  }

  const db = getDb();
  const scopeCondition = options.categorySlug ? sql` and c.slug = ${options.categorySlug}` : sql``;

  // `to_tsquery` can reject exotic input; degrade to plain matching rather
  // than failing the search page.
  let query: SQL;
  try {
    await db.execute(sql`select to_tsquery('english', ${tsQuery}) as q`);
    query = sql`to_tsquery('english', ${tsQuery})`;
  } catch {
    query = sql`plainto_tsquery('english', ${rawQuery})`;
  }

  const totalRows = await db.execute<{ n: number }>(sql`
    select count(*)::int as n
    from products p
    join categories c on c.id = p.category_id
    where p.search_vector @@ ${query} and p.is_active = true${scopeCondition}
  `);
  const total = totalRows[0]?.n ?? 0;

  const idRows = await db.execute<{ id: number }>(sql`
    select p.id as id
    from products p
    join categories c on c.id = p.category_id
    where p.search_vector @@ ${query} and p.is_active = true${scopeCondition}
    order by ts_rank(p.search_vector, ${query}) desc, p.sort_order asc, p.id desc
    limit ${perPage} offset ${(page - 1) * perPage}
  `);

  const rows =
    idRows.length > 0
      ? await db
          .select(productCardColumns)
          .from(products)
          .innerJoin(categoriesTable, eq(products.categoryId, categoriesTable.id))
          .where(inArray(products.id, idRows.map((row) => row.id)))
      : [];

  const byId = new Map(rows.map((row) => [row.id, row]));
  const ordered = idRows.map((row) => byId.get(row.id)).filter((row): row is ProductCardRow => row !== undefined);
  const images = await primaryImagesFor(ordered.map((row) => row.id));

  return {
    items: ordered.map((row) => toCardView(row, images.get(row.id))),
    total,
    page: Math.min(page, Math.max(1, Math.ceil(total / perPage))),
    perPage,
    pageCount: Math.max(1, Math.ceil(total / perPage)),
    query: rawQuery,
  };
}

/* ────────────────────────────────────────────────────────────────
 *  Homepage showcase marquee
 * ──────────────────────────────────────────────────────────────── */

export interface ShowcaseImage {
  href: string;
  url: string;
  alt: string;
}

/** Category slugs in marquee rotation order. */
const SHOWCASE_ROTATION = ["amity", "sparkle", "shein-kitchenware", "design-services"] as const;

/**
 * Round-robins the per-category image buckets in rotation order (one image
 * per category per round) until every image is used exactly once, so the
 * marquee mixes categories instead of grouping them.
 */
export function interleaveShowcaseImages(
  buckets: Map<string, ShowcaseImage[]>,
  rotation: readonly string[] = SHOWCASE_ROTATION,
): ShowcaseImage[] {
  const queues = rotation.map((slug) => [...(buckets.get(slug) ?? [])]);
  const result: ShowcaseImage[] = [];
  let remaining = queues.reduce((sum, queue) => sum + queue.length, 0);
  while (remaining > 0) {
    let progressed = false;
    for (const queue of queues) {
      const next = queue.shift();
      if (next) {
        result.push(next);
        remaining -= 1;
        progressed = true;
      }
    }
    if (!progressed) break;
  }
  return result;
}

/**
 * Every active product's primary image plus every design-service gallery
 * image, interleaved so categories alternate (Amity → Sparkle → SHEIN →
 * Design Services → repeat) instead of grouping. Data for the homepage's
 * moving product showcase — exactly one entry per image, no duplication
 * (the marquee component repeats the sequence in the rendering layer only).
 */
export async function listShowcaseImages(): Promise<ShowcaseImage[]> {
  const db = getDb();

  const buckets = new Map<string, ShowcaseImage[]>(SHOWCASE_ROTATION.map((slug) => [slug, []]));

  // One entry per product: its primary image (lowest sort order, then id).
  const productRows = await db
    .select({
      productId: products.id,
      slug: products.slug,
      name: products.name,
      categorySlug: categoriesTable.slug,
      storageKey: media.storageKey,
      placementAlt: productImages.altText,
      mediaAlt: media.altText,
    })
    .from(productImages)
    .innerJoin(products, eq(productImages.productId, products.id))
    .innerJoin(categoriesTable, eq(products.categoryId, categoriesTable.id))
    .innerJoin(media, eq(productImages.mediaId, media.id))
    .where(and(eq(products.isActive, true), eq(categoriesTable.isActive, true)))
    .orderBy(asc(products.sortOrder), asc(products.id), asc(productImages.sortOrder), asc(productImages.id));

  const seenProducts = new Set<number>();
  for (const row of productRows) {
    const bucket = buckets.get(row.categorySlug);
    if (!bucket || seenProducts.has(row.productId)) continue;
    seenProducts.add(row.productId);
    bucket.push({
      href: `/products/${row.slug}`,
      url: `/media/${row.storageKey}`,
      alt: row.placementAlt || row.mediaAlt || row.name,
    });
  }

  // Services contribute every gallery image (posters/flyers showcases are
  // distinct tiles pointing at the same service page).
  const serviceRows = await db
    .select({
      slug: designServices.slug,
      storageKey: media.storageKey,
      placementAlt: serviceImages.altText,
      mediaAlt: media.altText,
    })
    .from(serviceImages)
    .innerJoin(designServices, eq(serviceImages.serviceId, designServices.id))
    .innerJoin(media, eq(serviceImages.mediaId, media.id))
    .where(eq(designServices.isActive, true))
    .orderBy(asc(designServices.sortOrder), asc(designServices.id), asc(serviceImages.sortOrder), asc(serviceImages.id));

  const serviceBucket = buckets.get("design-services");
  if (serviceBucket) {
    for (const row of serviceRows) {
      serviceBucket.push({
        href: `/design-services/${row.slug}`,
        url: `/media/${row.storageKey}`,
        alt: row.placementAlt || row.mediaAlt || row.slug,
      });
    }
  }

  // Round-robin across the rotation order until every image is used once.
  return interleaveShowcaseImages(buckets);
}
