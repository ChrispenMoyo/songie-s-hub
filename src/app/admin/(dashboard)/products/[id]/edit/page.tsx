import { notFound } from "next/navigation";
import {
  listProductImagesForAdmin,
  listAllCategoriesForAdmin,
  listAllSubcategoriesForAdmin,
} from "@/lib/server/catalogue-admin";
import { getProductById } from "@/lib/server/catalogue-queries";
import { getDb } from "@/lib/db";
import { productOptionValues, productOptions } from "@/lib/db/schema";
import { asc, eq, inArray } from "drizzle-orm";
import { prevBool, prevInt, prevOptionalString, prevPriceCents, prevString, prevStringValues } from "@/lib/server/form-restore";
import type { ProductAvailability } from "@/lib/constants";
import { ProductForm } from "../../product-form";

const AVAILABILITIES: ProductAvailability[] = ["in_stock", "out_of_stock", "pre_order", "enquire"];

export const dynamic = "force-dynamic";

export default async function EditProductPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { id } = await params;
  const query = await searchParams;
  const productId = Number(id);
  if (!Number.isInteger(productId) || productId <= 0) notFound();

  const product = await getProductById(productId);
  if (!product) notFound();

  const categories = (await listAllCategoriesForAdmin()).map((category) => ({ id: category.id, name: category.name }));
  const subcategories = await listAllSubcategoriesForAdmin();
  const images = await listProductImagesForAdmin(productId);

  // Rebuild the option syntax from the stored rows.
  const optionRows = await getDb()
    .select()
    .from(productOptions)
    .where(eq(productOptions.productId, productId))
    .orderBy(asc(productOptions.sortOrder), asc(productOptions.id));
  const valueRows =
    optionRows.length > 0
      ? await getDb()
          .select()
          .from(productOptionValues)
          .where(
            inArray(
              productOptionValues.optionId,
              optionRows.map((option) => option.id),
            ),
          )
          .orderBy(asc(productOptionValues.sortOrder), asc(productOptionValues.id))
      : [];
  const optionsSyntax = optionRows
    .map((option) => ({
      name: option.name,
      values: valueRows
        .filter((value) => value.optionId === option.id)
        .map((value) => ({ value: value.value, priceDeltaCents: value.priceDeltaCents })),
    }))
    .map((option) =>
      `${option.name}: ${option.values
        .map((value) =>
          value.priceDeltaCents === 0
            ? value.value
            : `${value.value} (${value.priceDeltaCents > 0 ? "+" : "-"}${(Math.abs(value.priceDeltaCents) / 100).toFixed(2)})`,
        )
        .join(" | ")}`,
    )
    .join("\n");

  // Field errors and previously typed values, carried back by the action.
  const errors: Record<string, string> = {};
  for (const [key, value] of Object.entries(query)) {
    if (key.startsWith("err_") && typeof value === "string") errors[key.slice(4)] = value;
  }
  const notice =
    query.blocked === "1"
      ? "Saved as a draft. Publishing needs an approved primary image — review a photo below, approve it, then publish."
      : query.created === "1"
        ? "Product created. Add images and any options below, then publish when ready."
        : query.saved === "1"
          ? "Changes saved."
          : undefined;

  // A failed save redirects back here with the typed values as prev_* params,
  // layered over the persisted product so unsaved edits are not lost.
  const prev = prevStringValues(query);
  const availabilityRaw = prev?.availability;
  const availability = AVAILABILITIES.includes(availabilityRaw as ProductAvailability)
    ? (availabilityRaw as ProductAvailability)
    : product.availability;

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-primary-strong">Edit product</h1>
          <p className="mt-1 text-sm text-text-muted">{product.name}</p>
        </div>
      </div>
      <div className="mt-6">
        <ProductForm
          values={{
            id: product.id,
            name: prevString(prev?.name, product.name),
            slug: prevString(prev?.slug, product.slug),
            sku: prevOptionalString(prev?.sku, product.sku),
            shortDescription: prevOptionalString(prev?.shortDescription, product.shortDescription),
            description: prevOptionalString(prev?.description, product.description),
            categoryId: prevInt(prev?.categoryId, product.categoryId, 1, Number.MAX_SAFE_INTEGER)!,
            subcategoryId:
              prev?.subcategoryId !== undefined
                ? prevInt(prev.subcategoryId, null, 1, Number.MAX_SAFE_INTEGER)
                : product.subcategoryId,
            brand: prevOptionalString(prev?.brand, product.brand),
            priceCents: prevPriceCents(prev?.price, product.priceCents),
            currency: prevString(prev?.currency, product.currency),
            compareAtPriceCents: prevPriceCents(prev?.compareAtPrice, product.compareAtPriceCents),
            availability,
            stockQuantity:
              prev?.stockQuantity !== undefined
                ? prevInt(prev.stockQuantity, null, 0, 1_000_000)
                : product.stockQuantity,
            isFeatured: prevBool(prev?.isFeatured, product.isFeatured),
            isActive: prevBool(prev?.isActive, product.isActive),
            sortOrder: prevInt(prev?.sortOrder, product.sortOrder, 0, 100_000)!,
            metaTitle: prevOptionalString(prev?.metaTitle, product.metaTitle),
            metaDescription: prevOptionalString(prev?.metaDescription, product.metaDescription),
            optionsSyntax,
            images: images.map((image) => ({
              mediaId: image.mediaId,
              url: `/media/${image.storageKey}`,
              altText: image.altText,
              sortOrder: image.sortOrder,
              approvalStatus: image.approvalStatus,
            })),
          }}
          categories={categories}
          subcategories={subcategories}
          errors={errors}
          notice={notice}
        />
      </div>
    </div>
  );
}
