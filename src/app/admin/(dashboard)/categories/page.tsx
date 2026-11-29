import Link from "next/link";
import { countProductsByCategory, listAllCategoriesForAdmin } from "@/lib/server/catalogue-admin";
import { Badge, ButtonLink, EmptyState } from "@/components/ui";
import { PlusIcon } from "@/components/icons";

export const dynamic = "force-dynamic";

export default async function AdminCategoriesPage({
  searchParams,
}: {
  searchParams: Promise<{ deleted?: string }>;
}) {
  const params = await searchParams;
  const categories = await listAllCategoriesForAdmin();
  const counts = await countProductsByCategory();

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-primary-strong">Categories</h1>
          <p className="mt-1 text-sm text-text-muted">
            The four launch categories are marked system — they can be edited but not deleted.
          </p>
        </div>
        <ButtonLink href="/admin/categories/new">
          <PlusIcon size={16} /> Add category
        </ButtonLink>
      </div>

      {params.deleted && (
        <p role="status" className="mt-4 rounded-lg bg-success-soft px-4 py-2.5 text-sm font-medium text-success">
          Category deleted.
        </p>
      )}

      {categories.length > 0 ? (
        <div className="mt-5 overflow-x-auto rounded-(--radius-card) border border-border bg-surface shadow-(--shadow-card)">
          <table className="w-full min-w-[640px] text-sm">
            <thead>
              <tr className="border-b border-border text-left text-xs uppercase tracking-wide text-text-muted">
                <th className="px-4 py-3 font-semibold">Category</th>
                <th className="px-4 py-3 font-semibold">Kind</th>
                <th className="px-4 py-3 font-semibold">Products</th>
                <th className="px-4 py-3 font-semibold">Status</th>
                <th className="px-4 py-3 font-semibold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/70">
              {categories.map((category) => {
                const count = counts.get(category.id);
                return (
                  <tr key={category.id} className="hover:bg-surface-muted/60">
                    <td className="px-4 py-3">
                      <Link href={`/admin/categories/${category.id}/edit`} className="font-semibold text-text hover:text-primary-strong">
                        {category.name}
                      </Link>
                      <span className="block text-xs text-text-muted">/{category.slug}</span>
                    </td>
                    <td className="px-4 py-3 text-text-muted">{category.kind}</td>
                    <td className="px-4 py-3 text-text-muted">
                      {count ? `${count.total} (${count.active} active)` : "0"}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap gap-1.5">
                        {category.isActive ? <Badge tone="success">Active</Badge> : <Badge>Hidden</Badge>}
                        {category.isSystem && <Badge tone="brand">System</Badge>}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex justify-end gap-2">
                        <Link href={`/admin/categories/${category.id}/edit`} className="rounded-lg border border-border px-2.5 py-1.5 text-xs font-semibold text-text-muted hover:border-muted hover:text-text">
                          Edit
                        </Link>
                        {!category.isSystem && (
                          <Link href={`/admin/categories/${category.id}/delete`} className="rounded-lg border border-danger/30 px-2.5 py-1.5 text-xs font-semibold text-danger hover:bg-danger-soft">
                            Delete
                          </Link>
                        )}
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
          <EmptyState title="No categories" body="Add a category to start organising products." action={<ButtonLink href="/admin/categories/new">Add category</ButtonLink>} />
        </div>
      )}
    </div>
  );
}
