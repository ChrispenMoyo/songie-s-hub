"use client";

import { createCategoryAction, updateCategoryAction, addSubcategoryAction, renameSubcategoryAction, deleteSubcategoryAction } from "@/app/admin/actions";
import { inputClasses, labelClasses } from "@/components/ui";
import { TrashIcon } from "@/components/icons";

/**
 * Category form. Posts through server actions and works without client
 * JavaScript.
 */
export function CategoryForm({
  mode,
  category,
  subcategories,
  imageUrl,
  errors,
  notice,
  suberror,
}: {
  mode: "create" | "edit";
  category: {
    id?: number;
    name: string;
    slug: string;
    kind: "products" | "services";
    tagline: string | null;
    description: string | null;
    sortOrder: number;
    isActive: boolean;
    isSystem: boolean;
  };
  subcategories: { id: number; name: string }[];
  imageUrl: string | null;
  errors?: Record<string, string>;
  notice?: string;
  suberror?: string;
}) {
  return (
    <form action={mode === "create" ? createCategoryAction : updateCategoryAction} className="space-y-6">
      {category.id !== undefined && <input type="hidden" name="id" value={category.id} />}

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

      <fieldset className="rounded-(--radius-card) border border-border bg-surface p-5 shadow-(--shadow-card)">
        <legend className="px-1 text-sm font-bold text-primary-strong">Category details</legend>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="name" className={labelClasses}>
              Name
            </label>
            <input id="name" name="name" defaultValue={category.name} required maxLength={60} className={`${inputClasses} mt-1.5`} />
            {errors?.name && <p role="alert" className="mt-1 text-sm text-danger">{errors.name}</p>}
          </div>
          <div>
            <label htmlFor="slug" className={labelClasses}>
              Link (slug)
            </label>
            <input
              id="slug"
              name="slug"
              defaultValue={category.slug}
              maxLength={80}
              className={`${inputClasses} mt-1.5`}
              disabled={category.isSystem}
              aria-disabled={category.isSystem}
            />
            {category.isSystem && (
              <p className="mt-1 text-xs text-text-muted">
                System category — the slug is fixed so storefront links stay stable.
              </p>
            )}
            {errors?.slug && <p role="alert" className="mt-1 text-sm text-danger">{errors.slug}</p>}
          </div>
          <div>
            <label htmlFor="kind" className={labelClasses}>
              Kind
            </label>
            <select id="kind" name="kind" defaultValue={category.kind} className={`${inputClasses} mt-1.5`}>
              <option value="products">Products</option>
              <option value="services">Services</option>
            </select>
            <p className="mt-1 text-xs text-text-muted">“Services” categories link to the design-services page.</p>
          </div>
          <div>
            <label htmlFor="sortOrder" className={labelClasses}>
              Display order
            </label>
            <input id="sortOrder" name="sortOrder" type="number" min={0} max={100000} defaultValue={category.sortOrder} className={`${inputClasses} mt-1.5`} />
          </div>
          <div className="sm:col-span-2">
            <label htmlFor="tagline" className={labelClasses}>
              Tagline <span className="font-normal text-text-muted">(optional)</span>
            </label>
            <input id="tagline" name="tagline" defaultValue={category.tagline ?? ""} maxLength={120} className={`${inputClasses} mt-1.5`} />
          </div>
          <div className="sm:col-span-2">
            <label htmlFor="description" className={labelClasses}>
              Description
            </label>
            <textarea id="description" name="description" rows={4} maxLength={2000} defaultValue={category.description ?? ""} className={`${inputClasses} mt-1.5`} />
          </div>
          <label className="flex items-start gap-2.5 text-sm text-text sm:col-span-2">
            <input type="checkbox" name="isActive" defaultChecked={category.isActive} className="mt-0.5 h-4 w-4 accent-[#142b4a]" />
            <span>
              <span className="font-semibold text-text">Active</span>
              <span className="block text-xs text-text-muted">Hidden categories disappear from the storefront.</span>
            </span>
          </label>
        </div>
      </fieldset>

      {/* Category image */}
      <fieldset className="rounded-(--radius-card) border border-border bg-surface p-5 shadow-(--shadow-card)">
        <legend className="px-1 text-sm font-bold text-primary-strong">Category image</legend>
        {imageUrl && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={imageUrl} alt="Category image" className="mb-3 h-28 w-44 rounded-lg border border-border object-cover" />
        )}
        <input
          type="file"
          name="image"
          accept="image/jpeg,image/png,image/webp,image/avif,image/gif"
          aria-label="Upload category image"
          className="block w-full text-sm text-text-muted file:mr-3 file:min-h-10 file:rounded-lg file:border-0 file:bg-primary-soft file:px-4 file:py-2 file:text-sm file:font-semibold file:text-primary-strong hover:file:bg-primary-soft-hover"
        />
      </fieldset>

      {/* Subcategories (edit mode only) */}
      {mode === "edit" && category.id !== undefined && (
        <fieldset className="rounded-(--radius-card) border border-border bg-surface p-5 shadow-(--shadow-card)">
          <legend className="px-1 text-sm font-bold text-primary-strong">Subcategories</legend>
          {suberror && (
            <p role="alert" className="mb-3 rounded-lg bg-danger-soft px-3.5 py-2 text-sm text-danger">
              {suberror}
            </p>
          )}
          {subcategories.length > 0 && (
            <ul className="mb-4 space-y-2">
              {subcategories.map((sub) => (
                <li key={sub.id} className="flex flex-wrap items-center gap-2">
                  <form action={renameSubcategoryAction} className="flex flex-1 flex-wrap items-center gap-2">
                    <input type="hidden" name="categoryId" value={category.id} />
                    <input type="hidden" name="subcategoryId" value={sub.id} />
                    <input
                      name="name"
                      defaultValue={sub.name}
                      aria-label={`Rename ${sub.name}`}
                      className="min-w-40 flex-1 rounded-lg border border-border px-3 py-2 text-sm hover:border-muted focus:border-primary focus:outline-none"
                    />
                    <button type="submit" className="min-h-9 rounded-lg border border-border px-3 text-xs font-semibold text-text-muted hover:border-muted hover:text-text">
                      Rename
                    </button>
                  </form>
                  <form action={deleteSubcategoryAction}>
                    <input type="hidden" name="categoryId" value={category.id} />
                    <input type="hidden" name="subcategoryId" value={sub.id} />
                    <button
                      type="submit"
                      aria-label={`Delete subcategory ${sub.name}`}
                      className="inline-flex min-h-9 min-w-9 items-center justify-center rounded-lg border border-danger/30 text-danger hover:bg-danger-soft"
                    >
                      <TrashIcon size={15} />
                    </button>
                  </form>
                </li>
              ))}
            </ul>
          )}
          <form action={addSubcategoryAction} className="flex flex-wrap items-center gap-2">
            <input type="hidden" name="categoryId" value={category.id} />
            <input
              name="name"
              placeholder="New subcategory name"
              aria-label="New subcategory name"
              maxLength={60}
              className="min-w-48 flex-1 rounded-lg border border-border px-3 py-2 text-sm hover:border-muted focus:border-primary focus:outline-none"
            />
            <button type="submit" className="min-h-10 rounded-lg bg-primary-soft px-4 text-sm font-semibold text-primary-strong hover:bg-primary-soft-hover">
              Add
            </button>
          </form>
          <p className="mt-2 text-xs text-text-muted">
            Deleting a subcategory never deletes products — they simply lose the grouping.
          </p>
        </fieldset>
      )}

      <button type="submit" className="min-h-12 rounded-lg bg-primary px-6 font-semibold text-white hover:bg-primary-strong">
        {mode === "create" ? "Create category" : "Save changes"}
      </button>
    </form>
  );
}
