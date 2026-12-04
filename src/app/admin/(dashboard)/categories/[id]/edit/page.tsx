import { notFound } from "next/navigation";
import { eq } from "drizzle-orm";
import { getCategoryById } from "@/lib/server/catalogue-queries";
import { listSubcategoriesForAdmin } from "@/lib/server/catalogue-admin";
import { getDb } from "@/lib/db";
import { media } from "@/lib/db/schema";
import { prevBool, prevInt, prevOptionalString, prevString, prevStringValues } from "@/lib/server/form-restore";
import { CategoryForm } from "../../category-form";

export const dynamic = "force-dynamic";

export default async function EditCategoryPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { id } = await params;
  const query = await searchParams;
  const categoryId = Number(id);
  if (!Number.isInteger(categoryId) || categoryId <= 0) notFound();

  const category = await getCategoryById(categoryId);
  if (!category) notFound();

  const errors: Record<string, string> = {};
  for (const [key, value] of Object.entries(query)) {
    if (key.startsWith("err_") && typeof value === "string") errors[key.slice(4)] = value;
  }
  const notice =
    query.created === "1" ? "Category created." : query.saved === "1" ? "Changes saved." : undefined;
  const suberror = typeof query.suberror === "string" ? query.suberror : undefined;
  // A failed save redirects back here with the typed values as prev_* params,
  // layered over the persisted category so unsaved edits are not lost.
  const prev = prevStringValues(query);
  const imageKey = category.imageMediaId
    ? (
        await getDb()
          .select({ key: media.storageKey })
          .from(media)
          .where(eq(media.id, category.imageMediaId))
      )[0]?.key
    : null;

  return (
    <div className="mx-auto max-w-3xl">
      <h1 className="text-2xl font-extrabold tracking-tight text-primary-strong">Edit category</h1>
      <p className="mt-1 text-sm text-text-muted">{category.name}</p>
      <div className="mt-6">
        <CategoryForm
          mode="edit"
          category={{
            id: category.id,
            name: prevString(prev?.name, category.name),
            slug: prevString(prev?.slug, category.slug),
            kind: prev?.kind === "services" ? "services" : prev?.kind === "products" ? "products" : category.kind,
            tagline: prevOptionalString(prev?.tagline, category.tagline),
            description: prevOptionalString(prev?.description, category.description),
            sortOrder: prevInt(prev?.sortOrder, category.sortOrder, 0, 100_000)!,
            isActive: prevBool(prev?.isActive, category.isActive),
            isSystem: category.isSystem,
          }}
          subcategories={(await listSubcategoriesForAdmin(category.id)).map((sub) => ({ id: sub.id, name: sub.name }))}
          imageUrl={imageKey ? `/media/${imageKey}` : null}
          errors={errors}
          notice={notice}
          suberror={suberror}
        />
      </div>
    </div>
  );
}
