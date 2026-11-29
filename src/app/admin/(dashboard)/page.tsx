import Link from "next/link";
import { desc, eq, sql } from "drizzle-orm";
import { getDb } from "@/lib/db";
import { categories, designServices, enquiries, products } from "@/lib/db/schema";
import { publishedReadinessCounts } from "@/lib/server/image-readiness";
import { ButtonLink } from "@/components/ui";
import { PlusIcon } from "@/components/icons";

export const dynamic = "force-dynamic";

export default async function AdminDashboard() {
  const db = getDb();

  const productStats = (
    await db
      .select({
        total: sql<number>`count(*)::int`,
        active: sql<number>`sum(case when ${products.isActive} then 1 else 0 end)::int`,
        featured: sql<number>`sum(case when ${products.isFeatured} then 1 else 0 end)::int`,
        outOfStock: sql<number>`sum(case when ${products.availability} = 'out_of_stock' then 1 else 0 end)::int`,
        enquiryOnly: sql<number>`sum(case when ${products.priceCents} is null then 1 else 0 end)::int`,
      })
      .from(products)
  )[0];

  const perCategory = await db
    .select({
      name: categories.name,
      slug: categories.slug,
      kind: categories.kind,
      isActive: categories.isActive,
      total: sql<number>`(select count(*)::int from ${products} where ${products.categoryId} = ${categories.id})`,
    })
    .from(categories)
    .orderBy(categories.sortOrder);

  const serviceCount = (await db.select({ n: sql<number>`count(*)::int` }).from(designServices))[0]?.n ?? 0;
  const activeServices =
    (
      await db
        .select({ n: sql<number>`count(*)::int` })
        .from(designServices)
        .where(eq(designServices.isActive, true))
    )[0]?.n ?? 0;

  const draftEnquiries =
    (
      await db
        .select({ n: sql<number>`count(*)::int` })
        .from(enquiries)
        .where(eq(enquiries.status, "draft"))
    )[0]?.n ?? 0;

  const recentProducts = await db
    .select({
      id: products.id,
      name: products.name,
      isActive: products.isActive,
      updatedAt: products.updatedAt,
    })
    .from(products)
    .orderBy(desc(products.updatedAt))
    .limit(5);

  const recentEnquiries = await db
    .select({
      id: enquiries.id,
      reference: enquiries.reference,
      type: enquiries.type,
      status: enquiries.status,
      customerName: enquiries.customerName,
      createdAt: enquiries.createdAt,
    })
    .from(enquiries)
    .orderBy(desc(enquiries.createdAt))
    .limit(5);

  const stats = productStats ?? { total: 0, active: 0, featured: 0, outOfStock: 0, enquiryOnly: 0 };
  // Real derived counts over published products — no estimates.
  const readiness = await publishedReadinessCounts();

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-primary-strong">Dashboard</h1>
          <p className="mt-1 text-sm text-text-muted">A quick picture of your catalogue.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <ButtonLink href="/admin/products/new" size="sm">
            <PlusIcon size={15} /> Add product
          </ButtonLink>
          <ButtonLink href="/admin/categories/new" variant="outline" size="sm">
            Manage categories
          </ButtonLink>
          <ButtonLink href="/admin/services/new" variant="outline" size="sm">
            Add design service
          </ButtonLink>
        </div>
      </div>

      {/* Stat cards */}
      <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Active products" value={String(stats.active ?? 0)} sub={`${stats.total} total`} />
        <StatCard label="Featured" value={String(stats.featured ?? 0)} sub="shown on the homepage" />
        <StatCard
          label="Out of stock"
          value={String(stats.outOfStock ?? 0)}
          sub={`${stats.enquiryOnly ?? 0} enquiry-only`}
        />
        <StatCard
          label="Design services"
          value={String(activeServices)}
          sub={`${serviceCount} total`}
        />
      </div>

      {/* Image readiness — every count links to its filtered product list */}
      <section aria-labelledby="dash-readiness" className="mt-6 rounded-(--radius-card) border border-border bg-surface p-5 shadow-(--shadow-card)">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 id="dash-readiness" className="font-bold text-primary-strong">Product image readiness</h2>
          <span className="text-xs text-text-muted">published products only</span>
        </div>
        <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <ReadinessLink label="Approved" count={readiness.approved} href="/admin/products?status=published&image=approved" tone="success" />
          <ReadinessLink label="Missing" count={readiness.missing} href="/admin/products?status=published&image=missing" tone="neutral" />
          <ReadinessLink label="Awaiting approval" count={readiness.pending} href="/admin/products?status=published&image=pending" tone="warning" />
          <ReadinessLink label="Rejected" count={readiness.rejected} href="/admin/products?status=published&image=rejected" tone="danger" />
          <ReadinessLink label="Replacement needed" count={readiness.replacement} href="/admin/products?status=published&image=replacement" tone="warning" />
        </div>
      </section>

      <div className="mt-8 grid gap-6 lg:grid-cols-2">
        {/* Catalogue by category */}
        <section aria-labelledby="dash-cats" className="rounded-(--radius-card) border border-border bg-surface p-5 shadow-(--shadow-card)">
          <h2 id="dash-cats" className="font-bold text-primary-strong">Catalogue by category</h2>
          <ul className="mt-3 divide-y divide-border/70 text-sm">
            {perCategory.map((row) => (
              <li key={row.slug} className="flex items-center justify-between py-2.5">
                <span className="flex items-center gap-2">
                  <Link href={`/admin/categories`} className="font-semibold text-text hover:text-primary-strong">
                    {row.name}
                  </Link>
                  {!row.isActive && <span className="text-xs text-text-muted">(hidden)</span>}
                </span>
                <span className="font-semibold text-text-muted">
                  {row.total} {row.kind === "services" ? "links" : "products"}
                </span>
              </li>
            ))}
          </ul>
        </section>

        {/* Draft enquiries */}
        <section aria-labelledby="dash-enquiries" className="rounded-(--radius-card) border border-border bg-surface p-5 shadow-(--shadow-card)">
          <div className="flex items-center justify-between">
            <h2 id="dash-enquiries" className="font-bold text-primary-strong">Orders &amp; enquiries</h2>
            {draftEnquiries > 0 && (
              <span className="rounded-full bg-primary-soft px-2.5 py-0.5 text-xs font-bold text-primary-strong">
                {draftEnquiries} new
              </span>
            )}
          </div>
          {recentEnquiries.length > 0 ? (
            <ul className="mt-3 divide-y divide-border/70 text-sm">
              {recentEnquiries.map((row) => (
                <li key={row.id} className="flex items-center justify-between gap-2 py-2.5">
                  <span className="min-w-0">
                    <span className="font-mono text-xs text-text-muted">{row.reference}</span>
                    <span className="block truncate font-semibold text-text">
                      {row.customerName ?? (row.type === "order" ? "Order draft" : "Design enquiry")}
                    </span>
                  </span>
                  <span className="shrink-0 text-xs font-semibold text-text-muted">{row.status}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-4 text-sm text-text-muted">
              No orders or enquiries yet. When a customer sends an order through WhatsApp, a copy
              appears here so you can follow up.
            </p>
          )}
          <Link href="/admin/orders" className="mt-3 inline-block text-sm font-semibold text-primary hover:underline">
            View all →
          </Link>
        </section>

        {/* Recently updated products */}
        <section aria-labelledby="dash-recent" className="rounded-(--radius-card) border border-border bg-surface p-5 shadow-(--shadow-card) lg:col-span-2">
          <h2 id="dash-recent" className="font-bold text-primary-strong">Recently updated products</h2>
          {recentProducts.length > 0 ? (
            <ul className="mt-3 divide-y divide-border/70 text-sm">
              {recentProducts.map((row) => (
                <li key={row.id} className="flex items-center justify-between py-2.5">
                  <Link href={`/admin/products/${row.id}/edit`} className="font-semibold text-text hover:text-primary-strong">
                    {row.name}
                  </Link>
                  <span className="text-xs text-text-muted">
                    {row.isActive ? "published" : "hidden"} · {row.updatedAt.toLocaleDateString("en-GB", { day: "numeric", month: "short" })}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-4 text-sm text-text-muted">
              No products yet — add your first one to get started.
            </p>
          )}
        </section>
      </div>
    </div>
  );
}

function StatCard({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <div className="rounded-(--radius-card) border border-border bg-surface p-5 shadow-(--shadow-card)">
      <p className="text-3xl font-extrabold tracking-tight text-primary-strong">{value}</p>
      <p className="mt-1 text-sm font-semibold text-text">{label}</p>
      {sub && <p className="text-xs text-text-muted">{sub}</p>}
    </div>
  );
}

const readinessTones = {
  success: "border-success/30 bg-success-soft text-success",
  neutral: "border-border bg-surface-muted text-text-muted",
  warning: "border-warning/30 bg-warning-soft text-warning",
  danger: "border-danger/30 bg-danger-soft text-danger",
} as const;

/** Dashboard count that links straight to the matching filtered product list. */
function ReadinessLink({
  label,
  count,
  href,
  tone,
}: {
  label: string;
  count: number;
  href: string;
  tone: keyof typeof readinessTones;
}) {
  return (
    <Link
      href={href}
      className={`rounded-xl border p-3 transition hover:-translate-y-0.5 hover:shadow-(--shadow-card) ${readinessTones[tone]}`}
    >
      <span className="text-2xl font-extrabold tracking-tight">{count}</span>
      <span className="mt-0.5 block text-xs font-semibold">{label}</span>
    </Link>
  );
}
