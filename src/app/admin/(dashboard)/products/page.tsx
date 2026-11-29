import Link from "next/link";
import { listAllCategoriesForAdmin, listProductsForAdmin } from "@/lib/server/catalogue-admin";
import { toggleProductFlagAction } from "@/app/admin/actions";
import { ButtonLink, Badge, EmptyState } from "@/components/ui";
import { formatMoney } from "@/lib/money";
import { ImageIcon, PlusIcon } from "@/components/icons";
import type { ProductImageReadiness } from "@/lib/constants";

export const dynamic = "force-dynamic";

/** Compact derived image-readiness badge for the product list. */
function ImageReadinessBadge({ readiness, count }: { readiness: ProductImageReadiness; count: number }) {
  const config: Record<ProductImageReadiness, { label: string; tone: "neutral" | "success" | "warning" | "danger" }> = {
    approved: { label: `Approved${count > 1 ? ` · ${count}` : ""}`, tone: "success" },
    pending: { label: "Needs approval", tone: "warning" },
    missing: { label: "No image", tone: "neutral" },
    rejected: { label: "Rejected", tone: "danger" },
    replacement: { label: "Replace image", tone: "warning" },
  };
  const { label, tone } = config[readiness];
  return <Badge tone={tone}>{label}</Badge>;
}

export default async function AdminProductsPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; cat?: string; status?: string; image?: string; page?: string; deleted?: string; publish_error?: string }>;
}) {
  const params = await searchParams;
  const page = Math.max(Number(params.page ?? "1") || 1, 1);
  const categories = await listAllCategoriesForAdmin();
  const categoryId = params.cat && /^\d+$/.test(params.cat) ? Number(params.cat) : undefined;
  const status =
    params.status === "published" || params.status === "hidden" || params.status === "featured"
      ? params.status
      : undefined;
  const imageStatus =
    params.image === "missing" || params.image === "pending" || params.image === "approved" ||
    params.image === "rejected" || params.image === "replacement"
      ? params.image
      : undefined;

  const result = await listProductsForAdmin({ q: params.q, categoryId, status, imageStatus, page });
  const buildQuery = (overrides: Record<string, string | undefined>) => {
    const search = new URLSearchParams();
    const merged = { q: params.q, cat: params.cat, status: params.status, image: params.image, ...overrides };
    for (const [key, value] of Object.entries(merged)) {
      if (value) search.set(key, value);
    }
    if (overrides.page && overrides.page !== "1") search.set("page", overrides.page);
    else search.delete("page");
    const qs = search.toString();
    return `/admin/products${qs ? `?${qs}` : ""}`;
  };

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-primary-strong">Products</h1>
          <p className="mt-1 text-sm text-text-muted">{result.total} product(s) in the catalogue.</p>
        </div>
        <ButtonLink href="/admin/products/new">
          <PlusIcon size={16} /> Add product
        </ButtonLink>
      </div>

      {params.deleted && (
        <p role="status" className="mt-4 rounded-lg bg-success-soft px-4 py-2.5 text-sm font-medium text-success">
          Product deleted.
        </p>
      )}
      {params.publish_error && (
        <p role="alert" className="mt-4 rounded-lg bg-warning-soft px-4 py-2.5 text-sm font-medium text-warning">
          {params.publish_error}
        </p>
      )}

      {/* Filters */}
      <form method="get" action="/admin/products" className="mt-5 flex flex-wrap items-end gap-3 rounded-(--radius-card) border border-border bg-surface p-4 shadow-(--shadow-card)">
        <div className="min-w-48 flex-1">
          <label htmlFor="q" className="block text-xs font-semibold text-primary-strong">
            Search
          </label>
          <input
            id="q"
            name="q"
            defaultValue={params.q ?? ""}
            placeholder="Name or SKU"
            className="mt-1 w-full rounded-lg border border-border px-3 py-2 text-sm hover:border-muted focus:border-primary focus:outline-none"
          />
        </div>
        <div>
          <label htmlFor="cat" className="block text-xs font-semibold text-primary-strong">
            Category
          </label>
          <select id="cat" name="cat" defaultValue={params.cat ?? ""} className="mt-1 rounded-lg border border-border px-3 py-2 text-sm hover:border-muted focus:border-primary focus:outline-none">
            <option value="">All categories</option>
            {categories.map((category) => (
              <option key={category.id} value={category.id}>
                {category.name}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="status" className="block text-xs font-semibold text-primary-strong">
            Status
          </label>
          <select id="status" name="status" defaultValue={params.status ?? ""} className="mt-1 rounded-lg border border-border px-3 py-2 text-sm hover:border-muted focus:border-primary focus:outline-none">
            <option value="">All</option>
            <option value="published">Published</option>
            <option value="hidden">Hidden</option>
            <option value="featured">Featured</option>
          </select>
        </div>
        <div>
          <label htmlFor="image" className="block text-xs font-semibold text-primary-strong">
            Images
          </label>
          <select id="image" name="image" defaultValue={params.image ?? ""} className="mt-1 rounded-lg border border-border px-3 py-2 text-sm hover:border-muted focus:border-primary focus:outline-none">
            <option value="">All</option>
            <option value="missing">Missing image</option>
            <option value="pending">Needs approval</option>
            <option value="approved">Approved</option>
            <option value="rejected">Rejected</option>
            <option value="replacement">Replacement needed</option>
          </select>
        </div>
        <button type="submit" className="min-h-10 rounded-lg bg-primary px-4 text-sm font-semibold text-white hover:bg-primary-strong">
          Filter
        </button>
        <Link href="/admin/products" className="min-h-10 px-2 py-2 text-sm font-semibold text-text-muted hover:text-text">
          Clear
        </Link>
      </form>

      {result.rows.length > 0 ? (
        <div className="mt-5 overflow-x-auto rounded-(--radius-card) border border-border bg-surface shadow-(--shadow-card)">
          <table className="w-full min-w-[860px] text-sm">
            <thead>
              <tr className="border-b border-border text-left text-xs uppercase tracking-wide text-text-muted">
                <th className="px-4 py-3 font-semibold">Product</th>
                <th className="px-4 py-3 font-semibold">Image</th>
                <th className="px-4 py-3 font-semibold">Category</th>
                <th className="px-4 py-3 font-semibold">Price</th>
                <th className="px-4 py-3 font-semibold">Status</th>
                <th className="px-4 py-3 font-semibold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/70">
              {result.rows.map((row) => {
                const image = result.images.get(row.id);
                return (
                <tr key={row.id} className="hover:bg-surface-muted/60">
                  <td className="px-4 py-3">
                    <Link href={`/admin/products/${row.id}/edit`} className="font-semibold text-text hover:text-primary-strong">
                      {row.name}
                    </Link>
                    <span className="block text-xs text-text-muted">
                      {row.sku ? `SKU ${row.sku}` : row.slug}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2.5">
                      {image?.primaryUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={image.primaryUrl} alt="" width={44} height={44} className="h-11 w-11 rounded-lg bg-surface-muted object-contain" />
                      ) : (
                        <span aria-hidden className="flex h-11 w-11 items-center justify-center rounded-lg bg-surface-muted text-muted">
                          <ImageIcon size={18} />
                        </span>
                      )}
                      <ImageReadinessBadge readiness={image?.readiness ?? "missing"} count={image?.imageCount ?? 0} />
                    </div>
                  </td>
                  <td className="px-4 py-3 text-text-muted">{row.categoryName}</td>
                  <td className="px-4 py-3">
                    {row.priceCents === null ? (
                      <Badge tone="brand">Enquiry</Badge>
                    ) : (
                      formatMoney(row.priceCents, row.currency)
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex flex-wrap gap-1.5">
                      {row.isActive ? <Badge tone="success">Published</Badge> : <Badge>Hidden</Badge>}
                      {row.isFeatured && <Badge tone="brand">Featured</Badge>}
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex justify-end gap-2">
                      <form action={toggleProductFlagAction}>
                        <input type="hidden" name="id" value={row.id} />
                        <input type="hidden" name="flag" value="isFeatured" />
                        <button type="submit" className="rounded-lg border border-border px-2.5 py-1.5 text-xs font-semibold text-text-muted hover:border-muted hover:text-text">
                          {row.isFeatured ? "Unfeature" : "Feature"}
                        </button>
                      </form>
                      <form action={toggleProductFlagAction}>
                        <input type="hidden" name="id" value={row.id} />
                        <input type="hidden" name="flag" value="isActive" />
                        <button type="submit" className="rounded-lg border border-border px-2.5 py-1.5 text-xs font-semibold text-text-muted hover:border-muted hover:text-text">
                          {row.isActive ? "Unpublish" : "Publish"}
                        </button>
                      </form>
                      <Link href={`/admin/products/${row.id}/delete`} className="rounded-lg border border-danger/30 px-2.5 py-1.5 text-xs font-semibold text-danger hover:bg-danger-soft">
                        Delete
                      </Link>
                    </div>
                  </td>
                </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="mt-5">
          <EmptyState
            title="No products found"
            body={
              result.total === 0
                ? "Add your first product to start filling the catalogue."
                : "Nothing matches these filters."
            }
            action={
              result.total === 0 ? (
                <ButtonLink href="/admin/products/new">Add your first product</ButtonLink>
              ) : (
                <ButtonLink href="/admin/products" variant="outline">Clear filters</ButtonLink>
              )
            }
          />
        </div>
      )}

      {result.pageCount > 1 && (
        <nav aria-label="Pages" className="mt-5 flex justify-center gap-2">
          {Array.from({ length: result.pageCount }, (_, index) => index + 1).map((candidate) => (
            <Link
              key={candidate}
              href={buildQuery({ page: String(candidate) })}
              aria-current={candidate === result.page ? "page" : undefined}
              className={`min-w-10 rounded-lg border px-3 py-2 text-center text-sm font-semibold ${
                candidate === result.page
                  ? "border-primary bg-primary text-white"
                  : "border-border text-text hover:border-muted"
              }`}
            >
              {candidate}
            </Link>
          ))}
        </nav>
      )}
    </div>
  );
}
