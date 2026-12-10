import Link from "next/link";
import { createProductAction, updateProductAction } from "@/app/admin/actions";
import type { FieldErrors } from "@/lib/validation/form";
import type { ProductAvailability } from "@/lib/constants";
import { centsToInput } from "@/lib/money";
import { formatOptionsSyntax } from "@/lib/server/catalogue-admin";
import { inputClasses, labelClasses } from "@/components/ui";
import { UploadPreview } from "./upload-preview";

export interface ProductFormValues {
  id?: number;
  name: string;
  sku: string | null;
  description: string | null;
  categoryId: number;
  subcategoryId: number | null;
  brand: string | null;
  priceCents: number | null;
  currency: string;
  compareAtPriceCents: number | null;
  availability: ProductAvailability;
  stockQuantity: number | null;
  isFeatured: boolean;
  isActive: boolean;
  sortOrder: number;
  metaTitle: string | null;
  metaDescription: string | null;
  optionsSyntax: string;
  images: { mediaId: number; url: string; altText: string | null; sortOrder: number }[];
}

export function ProductForm({ values, categories, subcategories, errors, notice }: {
  values: ProductFormValues;
  categories: { id: number; name: string }[];
  subcategories: { id: number; name: string; categoryId: number }[];
  errors?: FieldErrors;
  notice?: string;
}) {
  const isEdit = values.id !== undefined;
  const relevantSubcategories = subcategories.filter((sub) => sub.categoryId === values.categoryId);

  return (
    <form action={isEdit ? updateProductAction : createProductAction} className="space-y-6" encType="multipart/form-data">
      {isEdit && <input type="hidden" name="id" value={values.id} />}

      {notice && (
        <p role="status" className="rounded-lg bg-success-soft px-4 py-2.5 text-sm font-medium text-success">
          {notice}
        </p>
      )}
      {errors?._form && (
        <p role="alert" className="rounded-lg bg-danger-soft px-4 py-2.5 text-sm font-medium text-danger">
          {errors._form}
        </p>
      )}

      <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
        <div className="space-y-6">
          {/* Basic details */}
          <fieldset className="rounded-(--radius-card) border border-border bg-surface p-5 shadow-(--shadow-card)">
            <legend className="px-1 text-sm font-bold text-primary-strong">Basic details</legend>
            <div className="space-y-4">
              <TextField
                label="Product name"
                name="name"
                value={values.name}
                error={errors?.name}
                required
                maxLength={120}
              />
              <div className="grid gap-4 sm:grid-cols-2">
                <TextField label="Brand" name="brand" value={values.brand ?? ""} error={errors?.brand} maxLength={60} hint="e.g. Amity, Sparkle — optional." />
              </div>
              <div>
                <label htmlFor="description" className={labelClasses}>
                  Description
                </label>
                <textarea
                  id="description"
                  name="description"
                  rows={6}
                  maxLength={10000}
                  defaultValue={values.description ?? ""}
                  className={`${inputClasses} mt-1.5`}
                />
                {errors?.description && <p role="alert" className="mt-1 text-sm text-danger">{errors.description}</p>}
              </div>
            </div>
          </fieldset>

          {/* Pricing */}
          <fieldset className="rounded-(--radius-card) border border-border bg-surface p-5 shadow-(--shadow-card)">
            <legend className="px-1 text-sm font-bold text-primary-strong">Pricing</legend>
            <div className="grid gap-4 sm:grid-cols-3">
              <TextField
                label="Price"
                name="price"
                type="text"
                inputMode="decimal"
                value={values.priceCents === null ? "" : centsToInput(values.priceCents)}
                error={errors?.price}
                hint="Leave empty for Contact for price"
                prefix={values.currency === "USD" ? "US$" : values.currency}
              />
              <TextField
                label="Compare-at price"
                name="compareAtPrice"
                type="text"
                inputMode="decimal"
                value={values.compareAtPriceCents === null ? "" : centsToInput(values.compareAtPriceCents)}
                error={errors?.compareAtPrice}
                hint="Only shown when higher than the price. Use for genuine specials."
                prefix={values.currency === "USD" ? "US$" : values.currency}
              />
              <TextField label="Currency" name="currency" value={values.currency} error={errors?.currency} hint="3-letter code, e.g. USD" />
            </div>
          </fieldset>

          {/* Options & variants */}
          <fieldset className="rounded-(--radius-card) border border-border bg-surface p-5 shadow-(--shadow-card)">
            <legend className="px-1 text-sm font-bold text-primary-strong">Options &amp; variants</legend>
            <label htmlFor="options" className="block text-sm text-text-muted">
              One option per line as <code className="rounded bg-surface-muted px-1 font-mono text-xs">Name: value | value</code>. Add a price
              adjustment with <code className="rounded bg-surface-muted px-1 font-mono text-xs">(+2.50)</code> or{" "}
              <code className="rounded bg-surface-muted px-1 font-mono text-xs">(−1.00)</code>.
            </label>
            <textarea
              id="options"
              name="options"
              rows={4}
              defaultValue={values.optionsSyntax}
              placeholder={"Size: 50ml | 100ml (+2.50)\nScent: Lavender"}
              className={`${inputClasses} mt-2 font-mono text-sm`}
            />
            {errors?.options && <p role="alert" className="mt-1 text-sm text-danger">{errors.options}</p>}
            <p className="mt-2 text-xs text-text-muted">
              A single value (like "Scent: Lavender") is shown as a spec. Multiple values become choices for the customer, and the values
              also power the shop&apos;s attribute filters.
            </p>
          </fieldset>

          {/* Images */}
          <fieldset className="rounded-(--radius-card) border border-border bg-surface p-5 shadow-(--shadow-card)">
            <legend className="px-1 text-sm font-bold text-primary-strong">Images</legend>
            {values.images.length === 0 && (
              <p className="mb-3 rounded-lg bg-warning-soft px-3 py-2 text-sm font-medium text-warning">
                No images yet — upload photos to show the product.
              </p>
            )}
            {values.images.length > 0 && (
              <ul className="mb-4 space-y-3">
                {values.images.map((image) => (
                  <li key={image.mediaId} className="flex flex-wrap items-center gap-3 rounded-xl border border-border p-3">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={image.url} alt="" width={56} height={56} className="h-14 w-14 rounded-lg bg-surface-muted object-contain" />
                    <div className="grid flex-1 gap-2 sm:grid-cols-[1fr_90px_auto]">
                      <input
                        type="text"
                        name={`img_alt_${image.mediaId}`}
                        defaultValue={image.altText ?? ""}
                        placeholder="Alt text (describe the image)"
                        aria-label={`Alt text for image ${image.mediaId}`}
                        className="rounded-lg border border-border px-3 py-2 text-sm hover:border-muted focus:border-primary focus:outline-none"
                      />
                      <input
                        type="number"
                        name={`img_order_${image.mediaId}`}
                        defaultValue={image.sortOrder}
                        min={0}
                        max={999}
                        aria-label={`Sort order for image ${image.mediaId}`}
                        className="rounded-lg border border-border px-3 py-2 text-sm hover:border-muted focus:border-primary focus:outline-none"
                      />
                      <label className="flex items-center gap-2 text-sm text-text-muted">
                        <input type="checkbox" name={`img_remove_${image.mediaId}`} className="h-4 w-4 accent-[#b3392f]" />
                        Remove
                      </label>
                    </div>
                  </li>
                ))}
              </ul>
            )}
            <UploadPreview />
            <p className="mt-2 text-xs text-text-muted">
              JPG, PNG, WebP, AVIF or GIF up to 10 MB each. Images are resized and converted to WebP automatically. Lower sort order = earlier
              in the gallery; the first image is the card image.
            </p>
          </fieldset>

          {/* Inventory & status */}
          <fieldset className="rounded-(--radius-card) border border-border bg-surface p-5 shadow-(--shadow-card)">
            <legend className="px-1 text-sm font-bold text-primary-strong">Inventory &amp; status</legend>
            <div className="space-y-4">
              <div>
                <label htmlFor="availability" className={labelClasses}>
                  Availability
                </label>
                <select id="availability" name="availability" defaultValue={values.availability} className={`${inputClasses} mt-1.5`}>
                  <option value="in_stock">In stock</option>
                  <option value="out_of_stock">Out of stock</option>
                  <option value="pre_order">Pre-order</option>
                  <option value="enquire">Enquire</option>
                </select>
                {errors?.availability && <p role="alert" className="mt-1 text-sm text-danger">{errors.availability}</p>}
              </div>
              <TextField
                label="Stock quantity"
                name="stockQuantity"
                type="number"
                value={values.stockQuantity === null ? "" : String(values.stockQuantity)}
                error={errors?.stockQuantity}
                hint="Leave empty if you do not track stock for this item."
              />
              <label className="flex items-start gap-2.5 text-sm text-text">
                <input type="checkbox" name="isActive" defaultChecked={values.isActive} className="mt-0.5 h-4 w-4 accent-[#142b4a]" />
                <span>
                  <span className="font-semibold text-text">Published</span>
                  <span className="block text-xs text-text-muted">
                    Visible in the shop. Uncheck to hide without deleting.
                  </span>
                </span>
              </label>
              <label className="flex items-start gap-2.5 text-sm text-text">
                <input type="checkbox" name="isFeatured" defaultChecked={values.isFeatured} className="mt-0.5 h-4 w-4 accent-[#142b4a]" />
                <span>
                  <span className="font-semibold text-text">Featured</span>
                  <span className="block text-xs text-text-muted">Eligible for the homepage featured sections.</span>
                </span>
              </label>
            </div>
          </fieldset>

          <div className="flex flex-col gap-2.5">
            <button
              type="submit"
              className="min-h-12 rounded-lg bg-primary font-semibold text-white hover:bg-primary-strong"
            >
              {isEdit ? "Save changes" : "Create product"}
            </button>
            <Link
              href="/admin/products"
              className="flex min-h-11 items-center justify-center rounded-lg border border-border text-sm font-semibold text-text-muted hover:border-muted hover:text-text"
            >
              Cancel
            </Link>
          </div>
        </div>

        {/* Sidebar: organisation */}
        <div className="space-y-6">
          <fieldset className="rounded-(--radius-card) border border-border bg-surface p-5 shadow-(--shadow-card)">
            <legend className="px-1 text-sm font-bold text-primary-strong">Organise</legend>
            <div className="space-y-4">
              <div>
                <label htmlFor="categoryId" className={labelClasses}>
                  Category
                </label>
                <select id="categoryId" name="categoryId" defaultValue={values.categoryId} className={`${inputClasses} mt-1.5`} required>
                  {categories.map((category) => (
                    <option key={category.id} value={category.id}>
                      {category.name}
                    </option>
                  ))}
                </select>
                {errors?.categoryId && <p role="alert" className="mt-1 text-sm text-danger">{errors.categoryId}</p>}
              </div>
              {relevantSubcategories.length > 0 && (
                <div>
                  <label htmlFor="subcategoryId" className={labelClasses}>
                    Subcategory
                  </label>
                  <select id="subcategoryId" name="subcategoryId" defaultValue={values.subcategoryId ?? ""} className={`${inputClasses} mt-1.5`}>
                    <option value="">None</option>
                    {relevantSubcategories.map((sub) => (
                      <option key={sub.id} value={sub.id}>
                        {sub.name}
                      </option>
                    ))}
                  </select>
                </div>
              )}
              <TextField label="Display order" name="sortOrder" type="number" value={String(values.sortOrder)} error={errors?.sortOrder} hint="Lower numbers appear first." />
            </div>
          </fieldset>
        </div>
      </div>
    </form>
  );
}

function TextField({
  label,
  name,
  value,
  error,
  hint,
  type = "text",
  inputMode,
  required,
  maxLength,
  prefix,
}: {
  label: string;
  name: string;
  value: string;
  error?: string;
  hint?: string;
  type?: string;
  inputMode?: "text" | "decimal" | "numeric";
  required?: boolean;
  maxLength?: number;
  prefix?: string;
}) {
  return (
    <div>
      <label htmlFor={`f-${name}`} className={labelClasses}>
        {label} {required ? "" : <span className="font-normal text-text-muted">(optional)</span>}
      </label>
      <div className="relative mt-1.5">
        {prefix && (
          <span className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-sm text-text-muted">
            {prefix}
          </span>
        )}
        <input
          id={`f-${name}`}
          name={name}
          type={type}
          inputMode={inputMode}
          required={required}
          maxLength={maxLength}
          defaultValue={value}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `f-${name}-error` : hint ? `f-${name}-hint` : undefined}
          className={`${inputClasses} ${prefix ? "pl-14" : ""} ${error ? "border-danger" : ""}`}
        />
      </div>
      {error ? (
        <p id={`f-${name}-error`} role="alert" className="mt-1 text-sm font-medium text-danger">
          {error}
        </p>
      ) : hint ? (
        <p id={`f-${name}-hint`} className="mt-1 text-xs text-text-muted">
          {hint}
        </p>
      ) : null}
    </div>
  );
}

/** Convenience for building the form values from a DB row + parsed options. */
export function optionsSyntaxFrom(options: { name: string; values: { value: string; priceDeltaCents: number }[] }[]): string {
  return formatOptionsSyntax(options);
}