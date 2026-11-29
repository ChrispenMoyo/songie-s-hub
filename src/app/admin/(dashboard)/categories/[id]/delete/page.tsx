import Link from "next/link";
import { notFound } from "next/navigation";
import { getCategoryById } from "@/lib/server/catalogue-queries";
import { deleteCategoryAction } from "@/app/admin/actions";

export const dynamic = "force-dynamic";

export default async function DeleteCategoryPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ error?: string }>;
}) {
  const { id } = await params;
  const { error } = await searchParams;
  const categoryId = Number(id);
  if (!Number.isInteger(categoryId) || categoryId <= 0) notFound();

  const category = await getCategoryById(categoryId);
  if (!category) notFound();

  const isSystem = category.isSystem;

  return (
    <div className="mx-auto max-w-lg">
      <h1 className="text-2xl font-extrabold tracking-tight text-danger">Delete category</h1>

      {isSystem ? (
        <div className="mt-5 rounded-(--radius-card) border border-border bg-surface p-5 shadow-(--shadow-card)">
          <p className="text-sm leading-relaxed text-text">
            <strong className="text-primary-strong">{category.name}</strong> is one of the four
            launch categories and cannot be deleted. If you no longer sell this range, edit the
            category and untick “Active” to hide it from the storefront.
          </p>
          <Link
            href={`/admin/categories/${category.id}/edit`}
            className="mt-4 inline-flex min-h-11 items-center rounded-lg border border-border px-5 text-sm font-semibold text-text hover:border-muted"
          >
            Back to editing
          </Link>
        </div>
      ) : (
        <>
          {error && (
            <p role="alert" className="mt-5 rounded-lg bg-danger-soft px-4 py-2.5 text-sm font-medium text-danger">
              {error}
            </p>
          )}
          <div className="mt-5 rounded-(--radius-card) border border-danger/30 bg-danger-soft/50 p-5">
            <p className="text-sm leading-relaxed text-text">
              You are about to permanently delete the category{" "}
              <strong className="text-primary-strong">{category.name}</strong> ({category.slug}).
              Categories that still contain products cannot be deleted — move those products first.
            </p>
          </div>
          <div className="mt-6 flex flex-wrap gap-3">
            <form action={deleteCategoryAction}>
              <input type="hidden" name="id" value={category.id} />
              <button type="submit" className="min-h-11 rounded-lg bg-danger px-5 font-semibold text-white hover:bg-danger/90">
                Yes, delete this category
              </button>
            </form>
            <Link
              href="/admin/categories"
              className="flex min-h-11 items-center rounded-lg border border-border px-5 text-sm font-semibold text-text hover:border-muted"
            >
              Cancel
            </Link>
          </div>
        </>
      )}
    </div>
  );
}
