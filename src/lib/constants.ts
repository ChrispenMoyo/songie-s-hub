/**
 * Domain constants shared by the database schema, validation schemas and UI.
 * Keeping the literal tuples here means Drizzle, Zod and TypeScript all agree.
 */

export const CATEGORY_KINDS = ["products", "services"] as const;
export type CategoryKind = (typeof CATEGORY_KINDS)[number];

export const PRODUCT_AVAILABILITY = ["in_stock", "out_of_stock", "pre_order", "enquire"] as const;
export type ProductAvailability = (typeof PRODUCT_AVAILABILITY)[number];

export const ADMIN_ROLES = ["owner", "manager"] as const;
export type AdminRole = (typeof ADMIN_ROLES)[number];

export const ENQUIRY_TYPES = ["order", "design"] as const;
export type EnquiryType = (typeof ENQUIRY_TYPES)[number];

/**
 * `draft` is the only state a customer action can create. Every later
 * state is set by an administrator after the WhatsApp conversation.
 */
export const ENQUIRY_STATUSES = ["draft", "contacted", "confirmed", "closed"] as const;
export type EnquiryStatus = (typeof ENQUIRY_STATUSES)[number];

export const SLUG_REDIRECT_ENTITIES = ["product", "category", "service"] as const;
export type SlugRedirectEntity = (typeof SLUG_REDIRECT_ENTITIES)[number];

/**
 * Approval state of one image *as a representation of one product* (stored
 * on `product_images`). `missing` is never stored — a product with no
 * image rows derives that state. Every row defaults to `pending_review`:
 * an existing file is never treated as a verified match on its own.
 */
export const PRODUCT_IMAGE_STATUSES = ["pending_review", "approved", "rejected", "replacement_needed"] as const;
export type ProductImageStatus = (typeof PRODUCT_IMAGE_STATUSES)[number];

/** Derived per-product readiness used across the admin list and dashboard. */
export const PRODUCT_IMAGE_READINESS = ["missing", "pending", "approved", "rejected", "replacement"] as const;
export type ProductImageReadiness = (typeof PRODUCT_IMAGE_READINESS)[number];

/** Default catalogue currency. Owners can change this in Store settings. */
export const DEFAULT_CURRENCY = "USD";

/** WhatsApp number the store is configured with until an owner changes it. */
export const DEFAULT_WHATSAPP_NUMBER = "+263772455824";

export const STORE_NAME = "Songie's Hub";

/** Slugs this storefront reserves for its own routes and therefore won't hand out to products. */
export const RESERVED_PRODUCT_SLUGS = [
  "new",
  "edit",
  "admin",
  "api",
  "cart",
  "shop",
  "search",
  "media",
  "login",
  "logout",
  "sitemap",
  "robots",
  "favicon",
] as const;
