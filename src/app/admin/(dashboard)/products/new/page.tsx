import { listAllCategoriesForAdmin, listAllSubcategoriesForAdmin } from "@/lib/server/catalogue-admin";
import { getStoreSettings } from "@/lib/server/settings";
import { ProductForm } from "../product-form";

export const dynamic = "force-dynamic";

export default async function NewProductPage() {
  const categories = (await listAllCategoriesForAdmin()).map((category) => ({ id: category.id, name: category.name }));
  const subcategories = await listAllSubcategoriesForAdmin();
  const settings = await getStoreSettings();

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
            name: "",
            slug: "",
            sku: null,
            shortDescription: null,
            description: null,
            categoryId: categories[0]?.id ?? 0,
            subcategoryId: null,
            brand: null,
            priceCents: null,
            currency: settings.currency,
            compareAtPriceCents: null,
            availability: "in_stock",
            stockQuantity: null,
            isFeatured: false,
            isActive: true,
            sortOrder: 0,
            metaTitle: null,
            metaDescription: null,
            optionsSyntax: "",
            images: [],
          }}
          categories={categories}
          subcategories={subcategories}
        />
      </div>
    </div>
  );
}
