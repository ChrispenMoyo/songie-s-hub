"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { AppError } from "@/lib/errors";
import type { EnquiryStatus } from "@/lib/constants";
import type { FieldErrors } from "@/lib/validation/form";
import {
  createProduct,
  deleteCategory,
  createCategory,
  createSubcategory,
  deleteProduct,
  deleteSubcategory,
  parseCategoryForm,
  parseProductForm,
  renameSubcategory,
  setProductImageStatus,
  toggleProductFlag,
  updateCategory,
  updateProduct,
} from "@/lib/server/catalogue-admin";
import { isProductImageStatus } from "@/lib/server/image-readiness";
import {
  createService,
  deleteService,
  parseServiceForm,
  removeServiceImage,
  updateService,
  updateServiceImageAlt,
} from "@/lib/server/services";
import { deleteEnquiry, updateEnquiryStatus } from "@/lib/server/enquiries";
import { uploadImage } from "@/lib/server/media";
import { deleteMediaIfUnused, updateMediaAlt } from "@/lib/server/media";
import { getStoreSettings, saveStoreSettings } from "@/lib/server/settings";
import { StoreSettingsSchema } from "@/lib/settings/schemas";
import { logout as destroySession, requireAdmin } from "@/lib/server/auth";

/** Distinguishes a validation failure (plain Record<string,string>) from a parsed payload. */
function isFieldErrors<T extends object>(value: T | FieldErrors): value is FieldErrors {
  // Parsed payloads always carry a `values` object (products) or `name`+`slug` (categories/services).
  return (
    !("values" in value) &&
    !("name" in value && "slug" in value && "isActive" in value)
  );
}

/** Collects uploaded files from a form field. */
function filesFrom(formData: FormData, field: string): File[] {
  return formData
    .getAll(field)
    .filter((entry): entry is File => entry instanceof File && entry.size > 0);
}

async function uploadsFor(formData: FormData, field: string) {
  const files = filesFrom(formData, field);
  const uploaded: { mediaId: number }[] = [];
  for (const file of files) {
    const image = await uploadImage(file);
    uploaded.push({ mediaId: image.id });
  }
  return uploaded;
}

function refreshStorefront(): void {
  revalidatePath("/", "layout");
}

/* ── Auth ─────────────────────────────────────────────────────── */

export async function logoutAction(): Promise<void> {
  await destroySession();
  redirect("/admin/login");
}

/* ── Products ─────────────────────────────────────────────────── */

export async function createProductAction(formData: FormData): Promise<void> {
  await requireAdmin();
  const settings = await getStoreSettings();
  const parsed = await parseProductForm(formData, { currency: settings.currency });
  if (isFieldErrors(parsed)) {
    redirectWithErrors("/admin/products/new", parsed, formData);
  }
  const safe = parsed;
  const requestedPublish = safe.values.isActive;
  let productId: number;
  try {
    const uploads = await uploadsFor(formData, "images");
    productId = await createProduct(safe, uploads);
  } catch (error) {
    if (error instanceof AppError) {
      // e.g. a rejected file type/size — back to the form with everything
      // the admin typed still in place.
      redirectWithErrors("/admin/products/new", { _form: error.message }, formData);
    }
    throw error;
  }
  refreshStorefront();
  // New products always save as a draft (publishing requires an approved
  // primary image, which cannot exist yet) — tell the owner why.
  if (requestedPublish) {
    redirect(`/admin/products/${productId}/edit?created=1&blocked=1`);
  }
  redirect(`/admin/products/${productId}/edit?created=1`);
  // New products always save as a draft (publishing requires an approved
  // primary image, which cannot exist yet) — tell the owner why.
  if (requestedPublish) {
    redirect(`/admin/products/${productId}/edit?created=1&blocked=1`);
  }
  redirect(`/admin/products/${productId}/edit?created=1`);
}

export async function updateProductAction(formData: FormData): Promise<void> {
  await requireAdmin();
  const productId = Number(formData.get("id"));
  if (!Number.isInteger(productId) || productId <= 0) redirect("/admin/products");

  const settings = await getStoreSettings();
  const parsed = await parseProductForm(formData, { currency: settings.currency, productId });
  if (isFieldErrors(parsed)) {
    redirectWithErrors(`/admin/products/${productId}/edit`, parsed, formData);
  }
  const safe = parsed;
  try {
    const uploads = await uploadsFor(formData, "images");
    await updateProduct(productId, safe, uploads);
  } catch (error) {
    if (error instanceof AppError) {
      redirectWithErrors(`/admin/products/${productId}/edit`, { _form: error.message }, formData);
    }
    throw error;
  }
  refreshStorefront();
  redirect(`/admin/products/${productId}/edit?saved=1`);
}

export async function deleteProductAction(formData: FormData): Promise<void> {
  await requireAdmin();
  const productId = Number(formData.get("id"));
  if (Number.isInteger(productId) && productId > 0) {
    await deleteProduct(productId);
  }
  refreshStorefront();
  redirect("/admin/products?deleted=1");
}

export async function toggleProductFlagAction(formData: FormData): Promise<void> {
  await requireAdmin();
  const productId = Number(formData.get("id"));
  const flag = formData.get("flag") === "isFeatured" ? "isFeatured" : "isActive";
  if (Number.isInteger(productId) && productId > 0) {
    try {
      await toggleProductFlag(productId, flag);
    } catch (error) {
      if (error instanceof AppError) {
        // e.g. publishing without an approved primary image.
        redirect(`/admin/products?publish_error=${encodeURIComponent(error.message)}`);
      }
      throw error;
    }
  }
  refreshStorefront();
  revalidatePath("/admin/products");
}

/**
 * Owner verdict on one image as a picture of this product. Approving the
 * first image also unlocks publishing (the safeguard checks approved rows).
 */
export async function setProductImageStatusAction(formData: FormData): Promise<void> {
  await requireAdmin();
  const productId = Number(formData.get("productId"));
  const mediaId = Number(formData.get("mediaId"));
  const status = String(formData.get("status") ?? "");
  if (
    Number.isInteger(productId) &&
    Number.isInteger(mediaId) &&
    isProductImageStatus(status)
  ) {
    await setProductImageStatus(productId, mediaId, status);
  }
  revalidatePath(`/admin/products/${productId}/edit`);
  revalidatePath("/admin/products");
  refreshStorefront();
}

/* ── Categories ───────────────────────────────────────────────── */

export async function createCategoryAction(formData: FormData): Promise<void> {
  await requireAdmin();
  const parsed = await parseCategoryForm(formData);
  if (isFieldErrors(parsed)) {
    redirectWithErrors("/admin/categories/new", parsed, formData);
  }
  const [upload] = await uploadsFor(formData, "image");
  const categoryId = await createCategory({
    ...parsed,
    imageMediaId: upload?.mediaId ?? parsed.imageMediaId,
  });
  refreshStorefront();
  redirect(`/admin/categories/${categoryId}/edit?created=1`);
}

export async function updateCategoryAction(formData: FormData): Promise<void> {
  await requireAdmin();
  const categoryId = Number(formData.get("id"));
  if (!Number.isInteger(categoryId) || categoryId <= 0) redirect("/admin/categories");
  const parsed = await parseCategoryForm(formData, categoryId);
  if (isFieldErrors(parsed)) {
    redirectWithErrors(`/admin/categories/${categoryId}/edit`, parsed, formData);
  }
  try {
    const [upload] = await uploadsFor(formData, "image");
    await updateCategory(categoryId, {
      ...parsed,
      imageMediaId: upload?.mediaId ?? parsed.imageMediaId,
    });
  } catch (error) {
    if (error instanceof AppError) {
      redirectWithErrors(`/admin/categories/${categoryId}/edit`, { _form: error.message }, formData);
    }
    throw error;
  }
  refreshStorefront();
  redirect(`/admin/categories/${categoryId}/edit?saved=1`);
}

export async function deleteCategoryAction(formData: FormData): Promise<void> {
  await requireAdmin();
  const categoryId = Number(formData.get("id"));
  if (Number.isInteger(categoryId) && categoryId > 0) {
    const failure = await deleteCategory(categoryId);
    if (failure) {
      redirect(`/admin/categories/${categoryId}/delete?error=${encodeURIComponent(failure)}`);
    }
  }
  refreshStorefront();
  redirect("/admin/categories?deleted=1");
}

export async function addSubcategoryAction(formData: FormData): Promise<void> {
  await requireAdmin();
  const categoryId = Number(formData.get("categoryId"));
  const name = String(formData.get("name") ?? "");
  if (!Number.isInteger(categoryId) || categoryId <= 0) redirect("/admin/categories");
  const failure = await createSubcategory(categoryId, name);
  revalidatePath(`/admin/categories/${categoryId}/edit`);
  refreshStorefront();
  if (failure) {
    redirect(`/admin/categories/${categoryId}/edit?suberror=${encodeURIComponent(failure)}`);
  }
}

export async function renameSubcategoryAction(formData: FormData): Promise<void> {
  await requireAdmin();
  const subcategoryId = Number(formData.get("subcategoryId"));
  const categoryId = Number(formData.get("categoryId"));
  const name = String(formData.get("name") ?? "");
  if (!Number.isInteger(subcategoryId) || subcategoryId <= 0) redirect("/admin/categories");
  const failure = await renameSubcategory(subcategoryId, name);
  revalidatePath(`/admin/categories/${categoryId}/edit`);
  refreshStorefront();
  if (failure) {
    redirect(`/admin/categories/${categoryId}/edit?suberror=${encodeURIComponent(failure)}`);
  }
}

export async function deleteSubcategoryAction(formData: FormData): Promise<void> {
  await requireAdmin();
  const subcategoryId = Number(formData.get("subcategoryId"));
  const categoryId = Number(formData.get("categoryId"));
  if (Number.isInteger(subcategoryId) && subcategoryId > 0) {
    await deleteSubcategory(subcategoryId);
  }
  revalidatePath(`/admin/categories/${categoryId}/edit`);
  refreshStorefront();
}

/* ── Design services ──────────────────────────────────────────── */

export async function createServiceAction(formData: FormData): Promise<void> {
  await requireAdmin();
  const settings = await getStoreSettings();
  const parsed = await parseServiceForm(formData, { currency: settings.currency });
  if (isFieldErrors(parsed)) {
    redirectWithErrors("/admin/services/new", parsed, formData);
  }
  let serviceId: number;
  try {
    const uploads = await uploadsFor(formData, "images");
    serviceId = await createService(parsed, uploads);
  } catch (error) {
    if (error instanceof AppError) {
      redirectWithErrors("/admin/services/new", { _form: error.message }, formData);
    }
    throw error;
  }
  refreshStorefront();
  redirect(`/admin/services/${serviceId}/edit?created=1`);
}

export async function updateServiceAction(formData: FormData): Promise<void> {
  await requireAdmin();
  const serviceId = Number(formData.get("id"));
  if (!Number.isInteger(serviceId) || serviceId <= 0) redirect("/admin/services");
  const settings = await getStoreSettings();
  const parsed = await parseServiceForm(formData, { currency: settings.currency, serviceId });
  if (isFieldErrors(parsed)) {
    redirectWithErrors(`/admin/services/${serviceId}/edit`, parsed, formData);
  }
  try {
    const uploads = await uploadsFor(formData, "images");
    await updateService(serviceId, parsed, uploads);
    // Persist per-image alt text edits from the form.
    for (const key of formData.keys()) {
      const match = key.match(/^img_alt_(\d+)$/);
      if (match?.[1]) {
        await updateServiceImageAlt(serviceId, Number(match[1]), String(formData.get(key)));
      }
    }
  } catch (error) {
    if (error instanceof AppError) {
      redirectWithErrors(`/admin/services/${serviceId}/edit`, { _form: error.message }, formData);
    }
    throw error;
  }
  refreshStorefront();
  redirect(`/admin/services/${serviceId}/edit?saved=1`);
}

export async function deleteServiceAction(formData: FormData): Promise<void> {
  await requireAdmin();
  const serviceId = Number(formData.get("id"));
  if (Number.isInteger(serviceId) && serviceId > 0) {
    await deleteService(serviceId);
  }
  refreshStorefront();
  redirect("/admin/services?deleted=1");
}

export async function removeServiceImageAction(formData: FormData): Promise<void> {
  await requireAdmin();
  const serviceId = Number(formData.get("serviceId") ?? formData.get("id"));
  const mediaId = Number(formData.get("mediaId"));
  if (Number.isInteger(serviceId) && Number.isInteger(mediaId)) {
    await removeServiceImage(serviceId, mediaId);
  }
  revalidatePath(`/admin/services/${serviceId}/edit`);
  refreshStorefront();
}

/* ── Enquiries / orders ───────────────────────────────────────── */

export async function updateEnquiryAction(formData: FormData): Promise<void> {
  await requireAdmin();
  const enquiryId = Number(formData.get("id"));
  const status = String(formData.get("status") ?? "");
  const allowed: EnquiryStatus[] = ["draft", "contacted", "confirmed", "closed"];
  if (!Number.isInteger(enquiryId) || enquiryId <= 0 || !allowed.includes(status as EnquiryStatus)) {
    redirect("/admin/orders");
  }
  await updateEnquiryStatus(enquiryId, status as EnquiryStatus, String(formData.get("adminNote") ?? "").slice(0, 1000) || null);
  revalidatePath("/admin/orders");
}

export async function deleteEnquiryAction(formData: FormData): Promise<void> {
  await requireAdmin();
  const enquiryId = Number(formData.get("id"));
  if (Number.isInteger(enquiryId) && enquiryId > 0) {
    await deleteEnquiry(enquiryId);
  }
  revalidatePath("/admin/orders");
}

/* ── Media library ────────────────────────────────────────────── */

export async function uploadMediaAction(formData: FormData): Promise<void> {
  await requireAdmin();
  const files = filesFrom(formData, "files");
  const alt = String(formData.get("altText") ?? "").slice(0, 300);
  try {
    for (const file of files) {
      await uploadImage(file, { altText: alt });
    }
  } catch (error) {
    if (error instanceof AppError) {
      redirect(`/admin/media?error=${encodeURIComponent(error.message)}`);
    }
    throw error;
  }
  revalidatePath("/admin/media");
  redirect(`/admin/media?uploaded=${files.length}`);
}

export async function updateMediaAltAction(formData: FormData): Promise<void> {
  await requireAdmin();
  const mediaId = Number(formData.get("id"));
  const alt = String(formData.get("altText") ?? "");
  if (Number.isInteger(mediaId) && mediaId > 0) {
    await updateMediaAlt(mediaId, alt);
  }
  revalidatePath("/admin/media");
}

export async function deleteMediaAction(formData: FormData): Promise<void> {
  await requireAdmin();
  const mediaId = Number(formData.get("id"));
  if (Number.isInteger(mediaId) && mediaId > 0) {
    const failure = await deleteMediaIfUnused(mediaId);
    if (failure) {
      redirect(`/admin/media?error=${encodeURIComponent(failure)}`);
    }
  }
  revalidatePath("/admin/media");
  refreshStorefront();
}

/* ── Settings ─────────────────────────────────────────────────── */

export async function saveSettingsAction(formData: FormData): Promise<void> {
  await requireAdmin();
  const settings = await getStoreSettings();

  const announcementEnabled = formData.get("announcementEnabled") !== null;

  const draft = {
    ...settings,
    storeName: String(formData.get("storeName") ?? settings.storeName),
    tagline: String(formData.get("tagline") ?? ""),
    shortDescription: String(formData.get("shortDescription") ?? ""),
    whatsappNumber: String(formData.get("whatsappNumber") ?? settings.whatsappNumber),
    currency: String(formData.get("currency") ?? settings.currency).toUpperCase(),
    contactEmail: String(formData.get("contactEmail") ?? ""),
    facebookUrl: String(formData.get("facebookUrl") ?? ""),
    instagramUrl: String(formData.get("instagramUrl") ?? ""),
    announcement: {
      enabled: announcementEnabled,
      text: String(formData.get("announcementText") ?? ""),
    },
    seo: {
      defaultTitle: String(formData.get("seoTitle") ?? settings.seo.defaultTitle),
      defaultDescription: String(formData.get("seoDescription") ?? settings.seo.defaultDescription),
    },
  };

  const parsed = StoreSettingsSchema.safeParse(draft);
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues) {
      fieldErrors[issue.path.join(".")] ??= issue.message;
    }
    redirectWithErrors("/admin/settings", fieldErrors, formData);
  }

  await saveStoreSettings(parsed.data);

  // Optional logo / favicon uploads.
  const [logo] = await uploadsFor(formData, "logo");
  const [favicon] = await uploadsFor(formData, "favicon");
  if (logo || favicon) {
    await saveStoreSettings({
      ...parsed.data,
      logoMediaId: logo?.mediaId ?? parsed.data.logoMediaId,
      faviconMediaId: favicon?.mediaId ?? parsed.data.faviconMediaId,
    });
  }

  refreshStorefront();
  redirect("/admin/settings?saved=1");
}

/* ── helpers ──────────────────────────────────────────────────── */

/**
 * Redirects back to a form with field errors carried in the URL (the
 * values themselves are preserved by returning the submitted data to the
 * form via searchParams where practical). Errors are short by design.
 */
function redirectWithErrors(path: string, errors: FieldErrors, formData: FormData): never {
  const params = new URLSearchParams();
  for (const [field, message] of Object.entries(errors)) {
    params.set(`err_${field}`, message.slice(0, 200));
  }
  // Preserve the fields the user typed so nothing is silently discarded.
  for (const [key, value] of formData.entries()) {
    if (typeof value === "string" && key !== "images" && key !== "files" && key !== "logo" && key !== "favicon" && !key.startsWith("img_")) {
      params.set(`prev_${key}`, value.slice(0, 2000));
    }
  }
  redirect(`${path}?${params.toString()}`);
}

