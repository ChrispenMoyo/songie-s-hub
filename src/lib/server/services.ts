import { asc, eq, ne, and } from "drizzle-orm";
import { getDb } from "../db";
import { designServices, media, serviceImages, slugRedirects } from "../db/schema";
import { AppError } from "../errors";
import { findAvailableSlug, slugify } from "../slug";
import { FormReader, type FieldErrors } from "../validation/form";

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

export function listActiveServices(): ServiceCardView[] {
  const rows = getDb()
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
    .orderBy(asc(designServices.sortOrder), asc(designServices.id), asc(serviceImages.sortOrder))
    .all();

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

export function getServiceBySlug(slug: string): ServiceDetailView | null {
  const db = getDb();
  const row = db.select().from(designServices).where(eq(designServices.slug, slug)).get();
  if (!row || !row.isActive) return null;

  const images = db
    .select({
      storageKey: media.storageKey,
      mediaAlt: media.altText,
      placementAlt: serviceImages.altText,
    })
    .from(serviceImages)
    .innerJoin(media, eq(serviceImages.mediaId, media.id))
    .where(eq(serviceImages.serviceId, row.id))
    .orderBy(asc(serviceImages.sortOrder), asc(serviceImages.id))
    .all();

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

export function findServiceSlugRedirect(oldSlug: string): number | null {
  const row = getDb()
    .select({ entityId: slugRedirects.entityId })
    .from(slugRedirects)
    .where(and(eq(slugRedirects.entity, "service"), eq(slugRedirects.oldSlug, oldSlug)))
    .get();
  return row?.entityId ?? null;
}

export function getServiceById(id: number) {
  return getDb().select().from(designServices).where(eq(designServices.id, id)).get() ?? null;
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

export function parseServiceForm(form: FormData, context: { currency: string; serviceId?: number }): ParsedServiceForm | FieldErrors {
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
  const slug = findAvailableSlug(requestedSlug, (candidate) => {
    const hit = db
      .select({ id: designServices.id })
      .from(designServices)
      .where(
        context.serviceId
          ? and(eq(designServices.slug, candidate), ne(designServices.id, context.serviceId))
          : eq(designServices.slug, candidate),
      )
      .get();
    return hit !== undefined;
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

export function createService(parsed: ParsedServiceForm, uploads: { mediaId: number }[]): number {
  const db = getDb();
  return db.transaction((tx) => {
    const row = tx.insert(designServices).values(parsed).returning({ id: designServices.id }).get();
    const serviceId = row!.id;
    uploads.forEach((upload, index) => {
      tx.insert(serviceImages).values({ serviceId, mediaId: upload.mediaId, sortOrder: index }).run();
    });
    return serviceId;
  });
}

export function updateService(
  serviceId: number,
  parsed: ParsedServiceForm,
  uploads: { mediaId: number }[],
): void {
  const db = getDb();
  db.transaction((tx) => {
    const existing = tx.select().from(designServices).where(eq(designServices.id, serviceId)).get();
    if (!existing) throw new AppError("That service no longer exists.");

    tx.update(designServices).set({ ...parsed, updatedAt: new Date() }).where(eq(designServices.id, serviceId)).run();
    if (existing.slug !== parsed.slug) {
      tx.insert(slugRedirects)
        .values({ entity: "service", oldSlug: existing.slug, entityId: serviceId })
        .onConflictDoUpdate({
          target: [slugRedirects.entity, slugRedirects.oldSlug],
          set: { entityId: serviceId },
        })
        .run();
    }
    for (const upload of uploads) {
      tx.insert(serviceImages)
        .values({ serviceId, mediaId: upload.mediaId, sortOrder: 0 })
        .onConflictDoNothing()
        .run();
    }
  });
}

export function deleteService(serviceId: number): void {
  getDb().delete(designServices).where(eq(designServices.id, serviceId)).run();
}

export function removeServiceImage(serviceId: number, mediaId: number): void {
  getDb()
    .delete(serviceImages)
    .where(and(eq(serviceImages.serviceId, serviceId), eq(serviceImages.mediaId, mediaId)))
    .run();
}

export function listServiceImagesForAdmin(serviceId: number) {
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
    .orderBy(asc(serviceImages.sortOrder), asc(serviceImages.id))
    .all();
}

export function updateServiceImageAlt(serviceId: number, mediaId: number, altText: string): void {
  getDb()
    .update(serviceImages)
    .set({ altText: altText.slice(0, 300) })
    .where(and(eq(serviceImages.serviceId, serviceId), eq(serviceImages.mediaId, mediaId)))
    .run();
}
