import { listAllCategoriesForAdmin, listAllSubcategoriesForAdmin } from "@/lib/server/catalogue-admin";
import { getStoreSettings } from "@/lib/server/settings";
import { prevBool, prevInt, prevOptionalString, prevPriceCents, prevString, prevStringValues } from "@/lib/server/form-restore";
import type { ProductAvailability } from "@/lib/constants";
import { ProductForm } from "../product-form";

export const dynamic = "force-dynamic";

const AVAILABILITIES: ProductAvailability[] = ["in_stock", "out_of_stock", "pre_order", "enquire"];

export default async function NewProductPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const query = await searchParams;
  const categories = (await listAllCategoriesForAdmin()).map((category) => ({ id: category.id, name: category.name }));
  const subcategories = await listAllSubcategoriesForAdmin();
  const settings = await getStoreSettings();

  // A failed save redirects back here with the typed values as prev_* params.
  const prev = prevStringValues(query);
  const availabilityRaw = prev?.availability;
  const availability = AVAILABILITIES.includes(availabilityRaw as ProductAvailability)
    ? (availabilityRaw as ProductAvailability)
    : "in_stock";

  return (
    <div>
      <h1 className="text-2xl font-extrabold tracking-tight text-primary-strong">Add product</h1>
      <p className="mt-1 text-sm text-text-muted">
        Fill in what you can — the name and category are enough to start. You can refine everything
        later.
      </p>
      <div className="mt-6">
        <ProductForm
          values={{
            name: prevString(prev?.name, ""),
            slug: prevString(prev?.slug, ""),
            sku: prevOptionalString(prev?.sku, null),
            shortDescription: prevOptionalString(prev?.shortDescription, null),
            description: prevOptionalString(prev?.description, null),
            categoryId: prevInt(prev?.categoryId, categories[0]?.id ?? 0, 1, Number.MAX_SAFE_INTEGER)!,
            subcategoryId: prev?.subcategoryId !== undefined ? prevInt(prev.subcategoryId, null, 1, Number.MAX_SAFE_INTEGER) : null,
            brand: prevOptionalString(prev?.brand, null),
            priceCents: prevPriceCents(prev?.price, null),
            currency: prevString(prev?.currency, settings.currency),
            compareAtPriceCents: prevPriceCents(prev?.compareAtPrice, null),
            availability,
            stockQuantity: prev?.stockQuantity !== undefined ? prevInt(prev.stockQuantity, null, 0, 1_000_000) : null,
            isFeatured: prevBool(prev?.isFeatured, false),
            isActive: prevBool(prev?.isActive, true),
            sortOrder: prevInt(prev?.sortOrder, 0, 0, 100_000)!,
            metaTitle: prevOptionalString(prev?.metaTitle, null),
            metaDescription: prevOptionalString(prev?.metaDescription, null),
            optionsSyntax: prevString(prev?.options, ""),
            images: [],
          }}
          categories={categories}
          subcategories={subcategories}
        />
      </div>
    </div>
  );
}
