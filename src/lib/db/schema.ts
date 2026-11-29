import { index, integer, sqliteTable, text, uniqueIndex } from "drizzle-orm/sqlite-core";
import {
  ADMIN_ROLES,
  CATEGORY_KINDS,
  ENQUIRY_STATUSES,
  ENQUIRY_TYPES,
  PRODUCT_AVAILABILITY,
  PRODUCT_IMAGE_STATUSES,
  SLUG_REDIRECT_ENTITIES,
} from "../constants";
import type { DesignEnquiryDetails, EnquiryOrderItem } from "./types";

/* ────────────────────────────────────────────────────────────────
 *  Shared column helpers
 * ──────────────────────────────────────────────────────────────── */

const id = () => integer("id").primaryKey({ autoIncrement: true });
const now = () => new Date();
const createdAt = () => integer("created_at", { mode: "timestamp_ms" }).notNull().$defaultFn(now);
const updatedAt = () =>
  integer("updated_at", { mode: "timestamp_ms" }).notNull().$defaultFn(now).$onUpdate(now);
const bool = (name: string) => integer(name, { mode: "boolean" }).notNull();
const sortOrder = () => integer("sort_order").notNull().default(0);

/* ────────────────────────────────────────────────────────────────
 *  Admin users & sessions
 * ──────────────────────────────────────────────────────────────── */

export const adminUsers = sqliteTable(
  "admin_users",
  {
    id: id(),
    /** Always stored lower-cased. There is no public sign-up. */
    email: text("email").notNull(),
    name: text("name").notNull(),
    /** `scrypt$N$r$p$salt$key` — see lib/server/password.ts. Never a plain password. */
    passwordHash: text("password_hash").notNull(),
    role: text("role", { enum: ADMIN_ROLES }).notNull().default("manager"),
    isActive: bool("is_active").default(true),
    failedLoginAttempts: integer("failed_login_attempts").notNull().default(0),
    lockedUntil: integer("locked_until", { mode: "timestamp_ms" }),
    lastLoginAt: integer("last_login_at", { mode: "timestamp_ms" }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [uniqueIndex("admin_users_email_unique").on(t.email)],
);

export const adminSessions = sqliteTable("admin_sessions", {
  /** SHA-256 hex digest of the opaque browser token, so a leaked database yields no usable sessions. */
  id: text("id").primaryKey(),
  userId: integer("user_id")
    .notNull()
    .references(() => adminUsers.id, { onDelete: "cascade" }),
  createdAt: createdAt(),
  expiresAt: integer("expires_at", { mode: "timestamp_ms" }).notNull(),
  lastSeenAt: integer("last_seen_at", { mode: "timestamp_ms" }).notNull(),
  userAgent: text("user_agent"),
});

/* ────────────────────────────────────────────────────────────────
 *  Media
 * ──────────────────────────────────────────────────────────────── */

export const media = sqliteTable("media", {
  id: id(),
  /** Driver-relative key, e.g. `uploads/2026/11/<random>.webp`. Never a client-supplied path. */
  storageKey: text("storage_key").notNull(),
  originalFileName: text("original_file_name"),
  mimeType: text("mime_type").notNull(),
  sizeBytes: integer("size_bytes").notNull(),
  width: integer("width").notNull(),
  height: integer("height").notNull(),
  altText: text("alt_text").notNull().default(""),
  createdAt: createdAt(),
});

/* ────────────────────────────────────────────────────────────────
 *  Categories & subcategories
 * ──────────────────────────────────────────────────────────────── */

export const categories = sqliteTable(
  "categories",
  {
    id: id(),
    name: text("name").notNull(),
    slug: text("slug").notNull(),
    /**
     * `products` categories are browsed at /categories/[slug]. The one
     * `services` category is a navigation entry that leads to /design-services.
     */
    kind: text("kind", { enum: CATEGORY_KINDS }).notNull().default("products"),
    tagline: text("tagline"),
    description: text("description"),
    imageMediaId: integer("image_media_id").references(() => media.id, { onDelete: "set null" }),
    sortOrder: sortOrder(),
    isActive: bool("is_active").default(true),
    /** The four launch categories. They can be edited but never deleted. */
    isSystem: bool("is_system").default(false),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [uniqueIndex("categories_slug_unique").on(t.slug)],
);

export const subcategories = sqliteTable(
  "subcategories",
  {
    id: id(),
    categoryId: integer("category_id")
      .notNull()
      .references(() => categories.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    slug: text("slug").notNull(),
    sortOrder: sortOrder(),
    isActive: bool("is_active").default(true),
  },
  (t) => [uniqueIndex("subcategories_category_slug_unique").on(t.categoryId, t.slug)],
);

/* ────────────────────────────────────────────────────────────────
 *  Products, options & images
 * ──────────────────────────────────────────────────────────────── */

export const products = sqliteTable(
  "products",
  {
    id: id(),
    name: text("name").notNull(),
    slug: text("slug").notNull(),
    /** Optional; unique when present. */
    sku: text("sku"),
    shortDescription: text("short_description"),
    description: text("description"),
    categoryId: integer("category_id")
      .notNull()
      .references(() => categories.id),
    subcategoryId: integer("subcategory_id").references(() => subcategories.id, {
      onDelete: "set null",
    }),
    brand: text("brand"),
    /** Integer minor units (cents). `null` means enquiry-only / "contact for price". */
    priceCents: integer("price_cents"),
    currency: text("currency").notNull().default("USD"),
    /** Only shown when set AND greater than price — a genuine, owner-configured comparison. */
    compareAtPriceCents: integer("compare_at_price_cents"),
    availability: text("availability", { enum: PRODUCT_AVAILABILITY })
      .notNull()
      .default("in_stock"),
    /** `null` = stock is not tracked for this product. */
    stockQuantity: integer("stock_quantity"),
    isFeatured: bool("is_featured").default(false),
    /** Published state. Unpublished products never appear on the storefront. */
    isActive: bool("is_active").default(true),
    sortOrder: sortOrder(),
    metaTitle: text("meta_title"),
    metaDescription: text("meta_description"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    uniqueIndex("products_slug_unique").on(t.slug),
    uniqueIndex("products_sku_unique").on(t.sku),
    index("products_category_idx").on(t.categoryId),
    index("products_list_idx").on(t.isActive, t.isFeatured, t.sortOrder),
  ],
);

/** An option group, e.g. "Size" or "Scent". */
export const productOptions = sqliteTable(
  "product_options",
  {
    id: id(),
    productId: integer("product_id")
      .notNull()
      .references(() => products.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    sortOrder: sortOrder(),
  },
  (t) => [uniqueIndex("product_options_name_unique").on(t.productId, t.name)],
);

/**
 * A value inside an option group. A group with two or more values is a
 * choice the customer makes; a group with one value is shown as a spec line.
 * Either way every value feeds the catalogue's attribute filters.
 */
export const productOptionValues = sqliteTable(
  "product_option_values",
  {
    id: id(),
    optionId: integer("option_id")
      .notNull()
      .references(() => productOptions.id, { onDelete: "cascade" }),
    value: text("value").notNull(),
    /** Signed adjustment in cents added to the product price, e.g. +500 for a larger size. */
    priceDeltaCents: integer("price_delta_cents").notNull().default(0),
    sku: text("sku"),
    sortOrder: sortOrder(),
  },
  (t) => [uniqueIndex("product_option_values_unique").on(t.optionId, t.value)],
);

/** Gallery ordering lives here (position 0 = primary image); `media` holds the file itself. */
export const productImages = sqliteTable(
  "product_images",
  {
    id: id(),
    productId: integer("product_id")
      .notNull()
      .references(() => products.id, { onDelete: "cascade" }),
    mediaId: integer("media_id")
      .notNull()
      .references(() => media.id, { onDelete: "cascade" }),
    /** Per-placement alt text; falls back to the media library's alt text. */
    altText: text("alt_text"),
    sortOrder: sortOrder(),
    /**
     * Owner-verified state of this image as a picture of THIS product.
     * Defaults to `pending_review` — uploading alone never certifies a match.
     */
    approvalStatus: text("approval_status", { enum: PRODUCT_IMAGE_STATUSES })
      .notNull()
      .default("pending_review"),
  },
  (t) => [
    uniqueIndex("product_images_unique").on(t.productId, t.mediaId),
    index("product_images_order_idx").on(t.productId, t.sortOrder),
    index("product_images_status_idx").on(t.productId, t.approvalStatus),
  ],
);

/* ────────────────────────────────────────────────────────────────
 *  Design services
 * ──────────────────────────────────────────────────────────────── */

export const designServices = sqliteTable(
  "design_services",
  {
    id: id(),
    name: text("name").notNull(),
    slug: text("slug").notNull(),
    shortDescription: text("short_description"),
    description: text("description"),
    /** Optional starting price. `null` means the service is quote-only. */
    startingPriceCents: integer("starting_price_cents"),
    currency: text("currency").notNull().default("USD"),
    /** Free-text price note, e.g. "From $20" or "Price depends on size". */
    priceLabel: text("price_label"),
    /**
     * Owner-written terms (turnaround, revisions, what's delivered).
     * Never shown unless the owner fills it in.
     */
    terms: text("terms"),
    isActive: bool("is_active").default(true),
    sortOrder: sortOrder(),
    metaTitle: text("meta_title"),
    metaDescription: text("meta_description"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [uniqueIndex("design_services_slug_unique").on(t.slug)],
);

export const serviceImages = sqliteTable(
  "service_images",
  {
    id: id(),
    serviceId: integer("service_id")
      .notNull()
      .references(() => designServices.id, { onDelete: "cascade" }),
    mediaId: integer("media_id")
      .notNull()
      .references(() => media.id, { onDelete: "cascade" }),
    altText: text("alt_text"),
    sortOrder: sortOrder(),
  },
  (t) => [
    uniqueIndex("service_images_unique").on(t.serviceId, t.mediaId),
    index("service_images_order_idx").on(t.serviceId, t.sortOrder),
  ],
);

/* ────────────────────────────────────────────────────────────────
 *  Order drafts & design enquiries
 * ──────────────────────────────────────────────────────────────── */

/**
 * A snapshot saved right before the customer is handed to WhatsApp.
 * Nothing here is ever marked paid, and `draft` is the only status a
 * visitor's action can produce.
 */
export const enquiries = sqliteTable(
  "enquiries",
  {
    id: id(),
    /** Human-readable, e.g. `SH-O-000123`. Quoted in the WhatsApp message. */
    reference: text("reference").notNull(),
    type: text("type", { enum: ENQUIRY_TYPES }).notNull(),
    status: text("status", { enum: ENQUIRY_STATUSES }).notNull().default("draft"),
    serviceId: integer("service_id").references(() => designServices.id, { onDelete: "set null" }),
    customerName: text("customer_name"),
    deliveryArea: text("delivery_area"),
    notes: text("notes"),
    itemsJson: text("items_json", { mode: "json" }).$type<EnquiryOrderItem[]>(),
    detailsJson: text("details_json", { mode: "json" }).$type<DesignEnquiryDetails[]>(),
    /** Only set when every line had a known price in a single currency. */
    totalCents: integer("total_cents"),
    currency: text("currency"),
    /** The exact text that was placed in the WhatsApp link. */
    whatsappMessage: text("whatsapp_message").notNull(),
    adminNote: text("admin_note"),
    statusChangedAt: integer("status_changed_at", { mode: "timestamp_ms" }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    uniqueIndex("enquiries_reference_unique").on(t.reference),
    index("enquiries_status_idx").on(t.status, t.createdAt),
  ],
);

/* ────────────────────────────────────────────────────────────────
 *  Store settings (typed JSON documents, keyed)
 * ──────────────────────────────────────────────────────────────── */

export const storeSettings = sqliteTable("store_settings", {
  key: text("key").primaryKey(),
  /** JSON-encoded document. Shape is enforced by lib/settings schemas. */
  value: text("value").notNull(),
  updatedAt: updatedAt(),
});

/* ────────────────────────────────────────────────────────────────
 *  Slug history → 301 redirects
 * ──────────────────────────────────────────────────────────────── */

/** When an owner changes a slug, the old one is remembered so existing links keep working. */
export const slugRedirects = sqliteTable(
  "slug_redirects",
  {
    id: id(),
    entity: text("entity", { enum: SLUG_REDIRECT_ENTITIES }).notNull(),
    oldSlug: text("old_slug").notNull(),
    entityId: integer("entity_id").notNull(),
    createdAt: createdAt(),
  },
  (t) => [uniqueIndex("slug_redirects_lookup_unique").on(t.entity, t.oldSlug)],
);
