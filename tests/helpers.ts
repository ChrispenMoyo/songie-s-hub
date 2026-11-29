import { CartCookieSchema } from "../src/lib/server/cart";
import { getDb } from "./setup";
import { categories, media, productImages } from "../src/lib/db/schema";
import type { ProductImageStatus } from "../src/lib/constants";
import { toggleProductFlag } from "../src/lib/server/catalogue-admin";

/** Public wrapper around the cart cookie schema for unit tests. */
export function parseCartCookieUnsafe(raw: string): unknown[] {
  try {
    const parsed = CartCookieSchema.parse(JSON.parse(raw));
    return parsed;
  } catch {
    return [];
  }
}

/** Inserts the four launch categories (mirrors scripts/seed.ts). */
export async function seedLaunchCategories(): Promise<void> {
  const db = getDb();
  const launch = [
    { name: "Amity Products", slug: "amity", kind: "products" as const, sortOrder: 1 },
    { name: "Sparkle Products", slug: "sparkle", kind: "products" as const, sortOrder: 2 },
    { name: "SHEIN Kitchenware", slug: "shein-kitchenware", kind: "products" as const, sortOrder: 3 },
    { name: "Designing Services", slug: "design-services", kind: "services" as const, sortOrder: 4 },
  ];
  for (const category of launch) {
    await db
      .insert(categories)
      .values({ ...category, isSystem: true })
      .onConflictDoNothing();
  }
}

/**
 * Attaches a gallery image to a product with a chosen approval status
 * (bypasses uploadImage; the media row points at a synthetic key).
 */
export async function attachProductImage(
  productId: number,
  status: ProductImageStatus = "approved",
  sortOrder = 0,
): Promise<number> {
  const db = getDb();
  const rows = await db
    .insert(media)
    .values({
      storageKey: `uploads/2026/11/test-${productId}-${sortOrder}-${Math.random().toString(36).slice(2, 8)}.webp`,
      mimeType: "image/webp",
      sizeBytes: 100,
      width: 100,
      height: 100,
      altText: "Test image",
    })
    .returning({ id: media.id });
  await db
    .insert(productImages)
    .values({ productId, mediaId: rows[0]!.id, sortOrder, approvalStatus: status });
  return rows[0]!.id;
}

/**
 * Publishes a product through the guarded path: attaches an approved
 * primary image when none exists, then toggles isActive.
 */
export async function publishProductForTest(productId: number): Promise<boolean> {
  await attachProductImage(productId, "approved", 0);
  return toggleProductFlag(productId, "isActive");
}
