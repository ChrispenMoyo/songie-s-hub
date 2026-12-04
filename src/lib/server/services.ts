import { asc, eq, ne, and, sql } from "drizzle-orm";
import { getDb } from "../db";
import { designServices, media, serviceImages, slugRedirects } from "../db/schema";
import { AppError } from "../errors";
import { findAvailableSlug, slugify } from "../slug";
import { FormReader, type FieldErrors } from "../validation/form";
import { deleteMediaIfUnused } from "./media";

export interface ServiceCardView {
  id: number;
  name: string;
  slug: string;
  shortDescription: string | null;
  startingPriceCents: number | null;
  currency: string;
  priceLabel: string | null;
  imageUrl: string | null;
  imageAlt: string;
}

export interface ServiceDetailView extends ServiceCardView {
  description: string | null;
  terms: string | null;
  images: { url: string; alt: string }[];
  metaTitle: string | null;
  metaDescription: string | null;
  updatedAt: Date;
}

export async function listActiveServices(): Promise<ServiceCardView[]> {
  const rows = await getDb()
    .select({
      id: designServices.id,
      name: designServices.name,
      slug: designServices.slug,
      shortDescription: designServices.shortDescription,
      startingPriceCents: designServices.startingPriceCents,
      currency: designServices.currency,
      priceLabel: designServices.priceLabel,
      imageKey: media.storageKey,
      imageAltService: serviceImages.altText,
    })
    .from(designServices)
    .leftJoin(serviceImages, eq(serviceImages.serviceId, designServices.id))
    .leftJoin(media, eq(serviceImages.mediaId, media.id))
    .where(eq(designServices.isActive, true))
    .orderBy(asc(designServices.sortOrder), asc(designServices.id), asc(serviceImages.sortOrder));

  const seen = new Set<number>();
  const views: ServiceCardView[] = [];
  for (const row of rows) {
    if (seen.has(row.id)) continue; // first image wins
    seen.add(row.id);
    views.push({
      id: row.id,
      name: row.name,
      slug: row.slug,
      shortDescription: row.shortDescription,
      startingPriceCents: row.startingPriceCents,
      currency: row.currency,
      priceLabel: row.priceLabel,
      imageUrl: row.imageKey ? `/media/${row.imageKey}` : null,
      imageAlt: row.imageAltService || row.name,
    });
  }
  return views;
}

export async function getServiceBySlug(slug: string): Promise<ServiceDetailView | null> {
  const db = getDb();
  const serviceRows = await db.select().from(designServices).where(eq(designServices.slug, slug));
  const row = serviceRows[0];
  if (!row || !row.isActive) return null;

  const images = await db
    .select({
      storageKey: media.storageKey,
      mediaAlt: media.altText,
      placementAlt: serviceImages.altText,
    })
    .from(serviceImages)
    .innerJoin(media, eq(serviceImages.mediaId, media.id))
    .where(eq(serviceImages.serviceId, row.id))
    .orderBy(asc(serviceImages.sortOrder), asc(serviceImages.id));

  return {
    id: row.id,
    name: row.name,
    slug: row.slug,
    shortDescription: row.shortDescription,
    startingPriceCents: row.startingPriceCents,
    currency: row.currency,
    priceLabel: row.priceLabel,
    imageUrl: images[0] ? `/media/${images[0].storageKey}` : null,
    imageAlt: images[0]?.placementAlt || images[0]?.mediaAlt || row.name,
    description: row.description,
    terms: row.terms,
    images: images.map((image) => ({
      url: `/media/${image.storageKey}`,
      alt: image.placementAlt || image.mediaAlt || row.name,
    })),
    metaTitle: row.metaTitle,
    metaDescription: row.metaDescription,
    updatedAt: row.updatedAt,
  };
}

export async function findServiceSlugRedirect(oldSlug: string): Promise<number | null> {
  const rows = await getDb()
    .select({ entityId: slugRedirects.entityId })
    .from(slugRedirects)
    .where(and(eq(slugRedirects.entity, "service"), eq(slugRedirects.oldSlug, oldSlug)));
  return rows[0]?.entityId ?? null;
}

export async function getServiceById(id: number) {
  const rows = await getDb().select().from(designServices).where(eq(designServices.id, id));
  return rows[0] ?? null;
}

/* ── Admin mutations ─────────────────────────────────────────── */

export interface ParsedServiceForm {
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
}

export async function parseServiceForm(form: FormData, context: { currency: string; serviceId?: number }): Promise<ParsedServiceForm | FieldErrors> {
  const reader = new FormReader(form);
  const errors: FieldErrors = reader.errors;

  const name = reader.text("name").trim();
  if (name.length < 2) errors.name ??= "Enter a service name.";
  const requestedSlug = slugify(reader.text("slug").trim() || name);
  if (!requestedSlug) errors.slug ??= "The service needs a usable slug.";

  const startingPriceCents = reader.price("startingPrice");
  const sortOrder = reader.int("sortOrder", 0, 100_000) ?? 0;

  if (Object.keys(errors).length > 0 || !requestedSlug) return errors;

  const db = getDb();
  const slug = await findAvailableSlug(requestedSlug, async (candidate) => {
    const hit = await db
      .select({ id: designServices.id })
      .from(designServices)
      .where(
        context.serviceId
          ? and(eq(designServices.slug, candidate), ne(designServices.id, context.serviceId))
          : eq(designServices.slug, candidate),
      );
    return hit.length > 0;
  });

  const currencyRaw = reader.text("currency").trim().toUpperCase();
  return {
    name,
    slug,
    shortDescription: reader.optionalText("shortDescription")?.slice(0, 300) ?? null,
    description: reader.optionalText("description")?.slice(0, 10_000) ?? null,
    startingPriceCents,
    currency: /^[A-Z]{3}$/.test(currencyRaw) ? currencyRaw : context.currency,
    priceLabel: reader.optionalText("priceLabel")?.slice(0, 60) ?? null,
    terms: reader.optionalText("terms")?.slice(0, 2000) ?? null,
    isActive: reader.bool("isActive"),
    sortOrder,
    metaTitle: reader.optionalText("metaTitle")?.slice(0, 70) ?? null,
    metaDescription: reader.optionalText("metaDescription")?.slice(0, 200) ?? null,
  };
}

export async function createService(parsed: ParsedServiceForm, uploads: { mediaId: number }[]): Promise<number> {
  const db = getDb();
  return db.transaction(async (tx) => {
    const rows = await tx.insert(designServices).values(parsed).returning({ id: designServices.id });
    const serviceId = rows[0]!.id;
    for (const [index, upload] of uploads.entries()) {
      await tx.insert(serviceImages).values({ serviceId, mediaId: upload.mediaId, sortOrder: index });
    }
    return serviceId;
  });
}

export async function updateService(
  serviceId: number,
  parsed: ParsedServiceForm,
  uploads: { mediaId: number }[],
): Promise<void> {
  const db = getDb();
  await db.transaction(async (tx) => {
    const existingRows = await tx.select().from(designServices).where(eq(designServices.id, serviceId));
    const existing = existingRows[0];
    if (!existing) throw new AppError("That service no longer exists.");

    await tx.update(designServices).set({ ...parsed, updatedAt: new Date() }).where(eq(designServices.id, serviceId));
    if (existing.slug !== parsed.slug) {
      await tx
        .insert(slugRedirects)
        .values({ entity: "service", oldSlug: existing.slug, entityId: serviceId })
        .onConflictDoUpdate({
          target: [slugRedirects.entity, slugRedirects.oldSlug],
          set: { entityId: serviceId },
        });
    }
    for (const upload of uploads) {
      // Append after the current last image so new uploads never reset the
      // gallery order (mirrors the product gallery behaviour).
      const maxRows = await tx
        .select({ max: sql<number>`coalesce(max(${serviceImages.sortOrder}), -1)::int` })
        .from(serviceImages)
        .where(eq(serviceImages.serviceId, serviceId));
      const maxOrder = maxRows[0]?.max ?? -1;
      await tx
        .insert(serviceImages)
        .values({ serviceId, mediaId: upload.mediaId, sortOrder: maxOrder + 1 })
        .onConflictDoNothing();
    }
  });
}

export async function deleteService(serviceId: number): Promise<void> {
  const db = getDb();
  const linked = await db
    .select({ mediaId: serviceImages.mediaId })
    .from(serviceImages)
    .where(eq(serviceImages.serviceId, serviceId));
  await db.delete(designServices).where(eq(designServices.id, serviceId));
  // Same cleanup contract as deleteProduct: media still referenced anywhere
  // else (or used as a brand asset) is kept.
  for (const row of linked) {
    await deleteMediaIfUnused(row.mediaId);
  }
}

export async function removeServiceImage(serviceId: number, mediaId: number): Promise<void> {
  await getDb()
    .delete(serviceImages)
    .where(and(eq(serviceImages.serviceId, serviceId), eq(serviceImages.mediaId, mediaId)));
}

export async function listServiceImagesForAdmin(serviceId: number) {
  return getDb()
    .select({
      mediaId: serviceImages.mediaId,
      altText: serviceImages.altText,
      sortOrder: serviceImages.sortOrder,
      storageKey: media.storageKey,
    })
    .from(serviceImages)
    .innerJoin(media, eq(serviceImages.mediaId, media.id))
    .where(eq(serviceImages.serviceId, serviceId))
    .orderBy(asc(serviceImages.sortOrder), asc(serviceImages.id));
}

export async function updateServiceImageAlt(serviceId: number, mediaId: number, altText: string): Promise<void> {
  await getDb()
    .update(serviceImages)
    .set({ altText: altText.slice(0, 300) })
    .where(and(eq(serviceImages.serviceId, serviceId), eq(serviceImages.mediaId, mediaId)));
}
