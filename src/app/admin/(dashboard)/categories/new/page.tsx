import { prevBool, prevInt, prevOptionalString, prevString, prevStringValues } from "@/lib/server/form-restore";
import { CategoryForm } from "../category-form";

export const dynamic = "force-dynamic";

export default async function NewCategoryPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const query = await searchParams;
  const errors: Record<string, string> = {};
  for (const [key, value] of Object.entries(query)) {
    if (key.startsWith("err_") && typeof value === "string") errors[key.slice(4)] = value;
  }
  // A failed save redirects back here with the typed values as prev_* params.
  const prev = prevStringValues(query);

  return (
    <div className="mx-auto max-w-3xl">
      <h1 className="text-2xl font-extrabold tracking-tight text-primary-strong">Add category</h1>
      <div className="mt-6">
        <CategoryForm
          mode="create"
          category={{
            name: prevString(prev?.name, ""),
            slug: prevString(prev?.slug, ""),
            kind: prev?.kind === "services" ? "services" : "products",
            tagline: prevOptionalString(prev?.tagline, null),
            description: prevOptionalString(prev?.description, null),
            sortOrder: prevInt(prev?.sortOrder, 10, 0, 100_000)!,
            isActive: prevBool(prev?.isActive, true),
            isSystem: false,
          }}
          subcategories={[]}
          imageUrl={null}
          errors={errors}
        />
      </div>
    </div>
  );
}
