import Link from "next/link";
import { createServiceAction, updateServiceAction, removeServiceImageAction } from "@/app/admin/actions";
import type { FieldErrors } from "@/lib/validation/form";
import { centsToInput } from "@/lib/money";
import { inputClasses, labelClasses } from "@/components/ui";
import { TrashIcon } from "@/components/icons";

export interface ServiceFormValues {
  id?: number;
  name: string;
  slug: string;
  shortDescription: string | null;
  description: string | null;
  startingPriceCents: number | null;
  currency: string;
  priceLabel: string | null;
  terms: string | null;
  isActive: boolean;
  sortOrder: number;
  metaTitle: string | null;
  metaDescription: string | null;
  images: { mediaId: number; storageKey: string; altText: string | null }[];
}

export function ServiceForm({
  values,
  errors,
  notice,
}: {
  values: ServiceFormValues;
  errors?: FieldErrors;
  notice?: string;
}) {
  const isEdit = values.id !== undefined;
  return (
    <form action={isEdit ? updateServiceAction : createServiceAction} className="space-y-6">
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

      <fieldset className="rounded-(--radius-card) border border-border bg-surface p-5 shadow-(--shadow-card)">
        <legend className="px-1 text-sm font-bold text-primary-strong">Service details</legend>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="name" className={labelClasses}>
              Service name
            </label>
            <input id="name" name="name" defaultValue={values.name} required maxLength={80} className={`${inputClasses} mt-1.5`} />
            {errors?.name && <p role="alert" className="mt-1 text-sm text-danger">{errors.name}</p>}
          </div>
          <div>
            <label htmlFor="slug" className={labelClasses}>
              Link (slug)
            </label>
            <input id="slug" name="slug" defaultValue={values.slug} maxLength={80} className={`${inputClasses} mt-1.5`} />
            {errors?.slug && <p role="alert" className="mt-1 text-sm text-danger">{errors.slug}</p>}
          </div>
          <div className="sm:col-span-2">
            <label htmlFor="shortDescription" className={labelClasses}>
              Short descriptor <span className="font-normal text-text-muted">(optional)</span>
            </label>
            <input id="shortDescription" name="shortDescription" defaultValue={values.shortDescription ?? ""} maxLength={300} className={`${inputClasses} mt-1.5`} />
          </div>
          <div className="sm:col-span-2">
            <label htmlFor="description" className={labelClasses}>
              Full description
            </label>
            <textarea id="description" name="description" rows={6} maxLength={10000} defaultValue={values.description ?? ""} className={`${inputClasses} mt-1.5`} />
          </div>
        </div>
      </fieldset>

      <fieldset className="rounded-(--radius-card) border border-border bg-surface p-5 shadow-(--shadow-card)">
        <legend className="px-1 text-sm font-bold text-primary-strong">Pricing</legend>
        <div className="grid gap-4 sm:grid-cols-3">
          <div>
            <label htmlFor="startingPrice" className={labelClasses}>
              Starting price <span className="font-normal text-text-muted">(optional)</span>
            </label>
            <div className="relative mt-1.5">
              <span className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-sm text-text-muted">
                {values.currency === "USD" ? "US$" : values.currency}
              </span>
              <input
                id="startingPrice"
                name="startingPrice"
                inputMode="decimal"
                defaultValue={values.startingPriceCents === null ? "" : centsToInput(values.startingPriceCents)}
                className={`${inputClasses} pl-14`}
              />
            </div>
            {errors?.startingPrice && <p role="alert" className="mt-1 text-sm text-danger">{errors.startingPrice}</p>}
          </div>
          <div>
            <label htmlFor="priceLabel" className={labelClasses}>
              Price note <span className="font-normal text-text-muted">(optional)</span>
            </label>
            <input id="priceLabel" name="priceLabel" defaultValue={values.priceLabel ?? ""} maxLength={60} placeholder="e.g. From $15 per design" className={`${inputClasses} mt-1.5`} />
          </div>
          <div>
            <label htmlFor="currency" className={labelClasses}>
              Currency
            </label>
            <input id="currency" name="currency" defaultValue={values.currency} maxLength={3} className={`${inputClasses} mt-1.5`} />
          </div>
        </div>
        <p className="mt-2 text-xs text-text-muted">
          Leave the starting price empty for quote-only services — customers are invited to request a quote.
        </p>
      </fieldset>

      <fieldset className="rounded-(--radius-card) border border-border bg-surface p-5 shadow-(--shadow-card)">
        <legend className="px-1 text-sm font-bold text-primary-strong">Your terms <span className="font-normal text-text-muted">(optional)</span></legend>
        <label htmlFor="terms" className="block text-sm text-text-muted">
          Anything the customer should know — turnaround you can commit to, what is included, how many revisions. Leave empty to say nothing.
        </label>
        <textarea id="terms" name="terms" rows={3} maxLength={2000} defaultValue={values.terms ?? ""} className={`${inputClasses} mt-2`} />
      </fieldset>

      <fieldset className="rounded-(--radius-card) border border-border bg-surface p-5 shadow-(--shadow-card)">
        <legend className="px-1 text-sm font-bold text-primary-strong">Portfolio images</legend>
        {values.images.length > 0 && (
          <ul className="mb-4 space-y-2">
            {values.images.map((image) => (
              <li key={image.mediaId} className="flex items-center gap-3 rounded-xl border border-border p-3">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={`/media/${image.storageKey}`} alt="" width={48} height={48} className="h-12 w-12 rounded-lg bg-surface-muted object-cover" />
                <input
                  type="text"
                  name={`img_alt_${image.mediaId}`}
                  defaultValue={image.altText ?? ""}
                  placeholder="Alt text"
                  aria-label={`Alt text for image ${image.mediaId}`}
                  className="flex-1 rounded-lg border border-border px-3 py-2 text-sm hover:border-muted focus:border-primary focus:outline-none"
                />
                <button
                  type="submit"
                  formAction={removeServiceImageAction}
                  name="mediaId"
                  value={image.mediaId}
                  aria-label="Remove this image"
                  className="inline-flex min-h-9 min-w-9 items-center justify-center rounded-lg border border-danger/30 text-danger hover:bg-danger-soft"
                >
                  <TrashIcon size={15} />
                </button>
              </li>
            ))}
          </ul>
        )}
        <input
          type="file"
          name="images"
          multiple
          accept="image/jpeg,image/png,image/webp,image/avif,image/gif"
          aria-label="Upload portfolio images"
          className="block w-full text-sm text-text-muted file:mr-3 file:min-h-10 file:rounded-lg file:border-0 file:bg-primary-soft file:px-4 file:py-2 file:text-sm file:font-semibold file:text-primary-strong hover:file:bg-primary-soft-hover"
        />
      </fieldset>

      <fieldset className="rounded-(--radius-card) border border-border bg-surface p-5 shadow-(--shadow-card)">
        <legend className="px-1 text-sm font-bold text-primary-strong">Status &amp; SEO</legend>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="sortOrder" className={labelClasses}>
              Display order
            </label>
            <input id="sortOrder" name="sortOrder" type="number" min={0} max={100000} defaultValue={values.sortOrder} className={`${inputClasses} mt-1.5`} />
          </div>
          <label className="flex items-start gap-2.5 text-sm text-text sm:col-span-2">
            <input type="checkbox" name="isActive" defaultChecked={values.isActive} className="mt-0.5 h-4 w-4 accent-[#142b4a]" />
            <span>
              <span className="font-semibold text-text">Active</span>
              <span className="block text-xs text-text-muted">Visible on the design-services page.</span>
            </span>
          </label>
          <div>
            <label htmlFor="metaTitle" className={labelClasses}>
              Meta title <span className="font-normal text-text-muted">(optional)</span>
            </label>
            <input id="metaTitle" name="metaTitle" defaultValue={values.metaTitle ?? ""} maxLength={70} className={`${inputClasses} mt-1.5`} />
          </div>
          <div>
            <label htmlFor="metaDescription" className={labelClasses}>
              Meta description <span className="font-normal text-text-muted">(optional)</span>
            </label>
            <input id="metaDescription" name="metaDescription" defaultValue={values.metaDescription ?? ""} maxLength={200} className={`${inputClasses} mt-1.5`} />
          </div>
        </div>
      </fieldset>

      <div className="flex flex-wrap gap-3">
        <button type="submit" className="min-h-12 rounded-lg bg-primary px-6 font-semibold text-white hover:bg-primary-strong">
          {isEdit ? "Save changes" : "Create service"}
        </button>
        <Link href="/admin/services" className="flex min-h-11 items-center rounded-lg border border-border px-5 text-sm font-semibold text-text-muted hover:border-muted hover:text-text">
          Cancel
        </Link>
      </div>
    </form>
  );
}
