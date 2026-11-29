import Link from "next/link";
import {
  attributeFilterGroups,
  getCategoryBySlug,
  listActiveProductCategories,
  queryCatalogue,
  searchProducts,
} from "@/lib/server/catalogue-queries";
import type { ProductAvailability } from "@/lib/constants";
import { SORT_OPTIONS, isSortOption, type AttributeFilterGroup } from "@/lib/catalogue/types";
import { ProductCard } from "./product-card";
import { ButtonLink, EmptyState, inputClasses, labelClasses } from "./ui";
import { InboxIcon, SearchIcon } from "./icons";

export interface BrowserParams {
  cat?: string | string[];
  sub?: string;
  availability?: string | string[];
  min?: string;
  max?: string;
  attr?: string | string[];
  sort?: string;
  page?: string;
  q?: string;
}

function toArray(value: string | string[] | undefined): string[] {
  if (!value) return [];
  return Array.isArray(value) ? value : [value];
}

function toIntOrNull(value: string | undefined): number | null {
  if (!value || !/^\d+$/.test(value.trim())) return null;
  return Number(value);
}

/**
 * The catalogue browser shared by /shop, /categories/[slug] and /search.
 * Filters are a plain GET form (works without JavaScript), and every
 * filter/sort/pagination parameter is applied in the database query.
 */
export async function ProductBrowser({
  params,
  scope,
  basePath,
  query,
  heading,
}: {
  params: BrowserParams;
  /** When set, browsing is scoped to one category (slug). */
  scope?: { slug: string; name: string };
  basePath: string;
  /** When set, runs an FTS search instead of the plain catalogue query. */
  query?: string;
  heading?: string;
}) {
  const availability = toArray(params.availability).filter((value) =>
    ["in_stock", "out_of_stock", "pre_order", "enquire"].includes(value),
  ) as ProductAvailability[];
  const attributeIds = toArray(params.attr)
    .map((value) => Number(value))
    .filter((value) => Number.isInteger(value) && value > 0);
  const sort = isSortOption(params.sort) ? params.sort : "featured";
  const page = Math.max(toIntOrNull(params.page) ?? 1, 1);

  const result = await (query
    ? searchProducts(query, { page, categorySlug: scope?.slug })
    : queryCatalogue({
        categorySlugs: scope ? [scope.slug] : toArray(params.cat),
        subcategorySlug: params.sub,
        availability: availability.length > 0 ? availability : undefined,
        minPriceCents: toIntOrNull(params.min),
        maxPriceCents: toIntOrNull(params.max),
        attributeValueIds: attributeIds,
        sort,
        page,
      }));

  // Attribute filter groups come from the real option data in scope.
  // Hidden on search results (the terms already narrow the set).
  const filterGroupId = scope ? (await getCategoryBySlug(scope.slug))?.id : undefined;
  const attributeGroups = query ? [] : await attributeFilterGroups(filterGroupId);

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6 md:py-12">
      <header className="mb-6">
        {heading && (
          <h1 className="text-2xl font-extrabold tracking-tight text-primary-strong sm:text-3xl">
            {heading}
          </h1>
        )}
        <p className="mt-1.5 text-sm text-text-muted" role="status">
          {result.total} {result.total === 1 ? "product" : "products"}
          {query ? (
            <>
              {" "}
              matching <strong className="text-primary-strong">“{query}”</strong>
            </>
          ) : null}
        </p>
      </header>

      <div className="grid gap-8 lg:grid-cols-[250px_1fr]">
        <Filters
          params={params}
          basePath={basePath}
          scope={scope}
          availability={availability}
          attributeIds={attributeIds}
          attributeGroups={attributeGroups}
        />

        <div>
          <SortBar sort={sort} basePath={basePath} params={params} />

          {result.items.length > 0 ? (
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {result.items.map((product, index) => (
                <ProductCard key={product.id} product={product} priority={index < 3} />
              ))}
            </div>
          ) : (
            <EmptyState
              icon={<InboxIcon size={30} />}
              title={query ? "No products match your search" : "No products match these filters"}
              body={
                query
                  ? "Try a different word, or browse the full catalogue."
                  : "Try removing a filter, or browse the full catalogue."
              }
              action={
                <ButtonLink href={query ? "/search" : basePath} variant="secondary">
                  {query ? "Start a new search" : "Clear filters"}
                </ButtonLink>
              }
            />
          )}

          {result.pageCount > 1 && (
            <Pagination
              page={result.page}
              pageCount={result.pageCount}
              basePath={basePath}
              params={params}
            />
          )}
        </div>
      </div>
    </div>
  );
}

/* ── Filters ──────────────────────────────────────────────────── */

async function Filters({
  params,
  basePath,
  scope,
  availability,
  attributeIds,
  attributeGroups,
}: {
  params: BrowserParams;
  basePath: string;
  scope?: { slug: string; name: string };
  availability: ProductAvailability[];
  attributeIds: number[];
  attributeGroups: AttributeFilterGroup[];
}) {
  const categories = scope ? [] : await listActiveProductCategories();
  const selectedCat = toArray(params.cat);

  return (
    <form
      method="get"
      action={basePath}
      className="h-fit rounded-(--radius-card) border border-border bg-surface p-5 shadow-(--shadow-card) lg:sticky lg:top-24"
      aria-label="Filter products"
    >
      {!scope && params.q !== undefined && <input type="hidden" name="q" value={params.q} />}

      <fieldset className="border-0 p-0">
        <legend className={labelClasses}>Availability</legend>
        <div className="mt-2.5 space-y-2">
          {(["in_stock", "pre_order", "out_of_stock", "enquire"] as const).map((value) => (
            <label key={value} className="flex min-h-8 items-center gap-2.5 text-sm text-text">
              <input
                type="checkbox"
                name="availability"
                value={value}
                defaultChecked={availability.includes(value)}
                className="h-4 w-4 accent-[#142b4a]"
              />
              {value === "in_stock" && "In stock"}
              {value === "pre_order" && "Pre-order"}
              {value === "out_of_stock" && "Out of stock"}
              {value === "enquire" && "Enquire"}
            </label>
          ))}
        </div>
      </fieldset>

      <fieldset className="mt-5 border-0 p-0">
        <legend className={labelClasses}>Price (US$)</legend>
        <div className="mt-2.5 flex items-center gap-2">
          <input
            type="text"
            name="min"
            inputMode="numeric"
            placeholder="Min"
            defaultValue={params.min ?? ""}
            aria-label="Minimum price"
            className={`${inputClasses} px-2.5 py-2`}
          />
          <span className="text-muted">–</span>
          <input
            type="text"
            name="max"
            inputMode="numeric"
            placeholder="Max"
            defaultValue={params.max ?? ""}
            aria-label="Maximum price"
            className={`${inputClasses} px-2.5 py-2`}
          />
        </div>
      </fieldset>

      {!scope && (
        <fieldset className="mt-5 border-0 p-0">
          <legend className={labelClasses}>Category</legend>
          <div className="mt-2.5 space-y-2">
            {categories.map((category) => (
              <label key={category.id} className="flex min-h-8 items-center gap-2.5 text-sm text-text">
                <input
                  type="checkbox"
                  name="cat"
                  value={category.slug}
                  defaultChecked={selectedCat.includes(category.slug)}
                  className="h-4 w-4 accent-[#142b4a]"
                />
                {category.name}
              </label>
            ))}
          </div>
        </fieldset>
      )}

      {attributeGroups.map((group) => (
        <fieldset key={group.optionName} className="mt-5 border-0 p-0">
          <legend className={labelClasses}>{group.optionName}</legend>
          <div className="mt-2.5 space-y-2">
            {group.values.map((value) => (
              <label key={value.id} className="flex min-h-8 items-center gap-2.5 text-sm text-text">
                <input
                  type="checkbox"
                  name="attr"
                  value={value.id}
                  defaultChecked={attributeIds.includes(value.id)}
                  className="h-4 w-4 accent-[#142b4a]"
                />
                {value.value} <span className="text-xs text-muted">({value.count})</span>
              </label>
            ))}
          </div>
        </fieldset>
      ))}

      <div className="mt-6 flex flex-wrap gap-2.5">
        <button
          type="submit"
          className="inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-lg bg-primary px-4 font-semibold text-white hover:bg-primary-strong"
        >
          <SearchIcon size={16} /> Apply
        </button>
        <Link
          href={basePath}
          className="inline-flex min-h-11 items-center justify-center rounded-lg border border-border px-4 text-sm font-semibold text-text-muted hover:border-muted hover:text-text"
        >
          Clear
        </Link>
      </div>
    </form>
  );
}

/* ── Sort bar ─────────────────────────────────────────────────── */

function SortBar({ sort, basePath, params }: { sort: string; basePath: string; params: BrowserParams }) {
  const buildHref = (nextSort: string) => {
    const search = new URLSearchParams();
    for (const [key, value] of Object.entries(params)) {
      if (value === undefined || key === "sort" || key === "page") continue;
      for (const item of toArray(value)) search.append(key, item);
    }
    if (nextSort !== "featured") search.set("sort", nextSort);
    const queryString = search.toString();
    return `${basePath}${queryString ? `?${queryString}` : ""}`;
  };

  return (
    <div className="mb-4 flex flex-wrap items-center gap-2">
      <span className="text-sm font-semibold text-text-muted">Sort:</span>
      {SORT_OPTIONS.map((option) => (
        <Link
          key={option.value}
          href={buildHref(option.value)}
          aria-current={sort === option.value ? "true" : undefined}
          className={`rounded-full border px-3 py-1.5 text-sm font-semibold transition ${
            sort === option.value
              ? "border-primary bg-primary text-white"
              : "border-border text-text-muted hover:border-muted hover:text-text"
          }`}
        >
          {option.label}
        </Link>
      ))}
    </div>
  );
}

/* ── Pagination ───────────────────────────────────────────────── */

function Pagination({
  page,
  pageCount,
  basePath,
  params,
}: {
  page: number;
  pageCount: number;
  basePath: string;
  params: BrowserParams;
}) {
  const buildHref = (nextPage: number) => {
    const search = new URLSearchParams();
    for (const [key, value] of Object.entries(params)) {
      if (value === undefined || key === "page") continue;
      for (const item of toArray(value)) search.append(key, item);
    }
    if (nextPage > 1) search.set("page", String(nextPage));
    const queryString = search.toString();
    return `${basePath}${queryString ? `?${queryString}` : ""}`;
  };

  const pages = Array.from({ length: pageCount }, (_, index) => index + 1).filter(
    (candidate) => candidate === 1 || candidate === pageCount || Math.abs(candidate - page) <= 1,
  );

  return (
    <nav aria-label="Pages" className="mt-8 flex flex-wrap items-center justify-center gap-1.5">
      {page > 1 && (
        <Link
          href={buildHref(page - 1)}
          rel="prev"
          className="rounded-lg border border-border px-3 py-2 text-sm font-semibold text-text hover:border-muted"
        >
          Previous
        </Link>
      )}
      {pages.map((candidate, index) => (
        <span key={candidate} className="flex items-center gap-1.5">
          {index > 0 && candidate - pages[index - 1] > 1 && <span className="px-1 text-muted">…</span>}
          <Link
            href={buildHref(candidate)}
            aria-current={candidate === page ? "page" : undefined}
            aria-label={`Page ${candidate}`}
            className={`min-w-10 rounded-lg border px-3 py-2 text-center text-sm font-semibold ${
              candidate === page
                ? "border-primary bg-primary text-white"
                : "border-border text-text hover:border-muted"
            }`}
          >
            {candidate}
          </Link>
        </span>
      ))}
      {page < pageCount && (
        <Link
          href={buildHref(page + 1)}
          rel="next"
          className="rounded-lg border border-border px-3 py-2 text-sm font-semibold text-text hover:border-muted"
        >
          Next
        </Link>
      )}
    </nav>
  );
}

