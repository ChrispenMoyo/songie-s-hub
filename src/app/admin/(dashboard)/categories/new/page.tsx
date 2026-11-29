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

  return (
    <div className="mx-auto max-w-3xl">
      <h1 className="text-2xl font-extrabold tracking-tight text-primary-strong">Add category</h1>
      <div className="mt-6">
        <CategoryForm
          mode="create"
          category={{
            name: "",
            slug: "",
            kind: "products",
            tagline: null,
            description: null,
            sortOrder: 10,
            isActive: true,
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
