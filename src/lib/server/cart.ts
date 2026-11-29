import { cookies } from "next/headers";
import { eq, inArray } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "../db";
import { media, productImages, productOptionValues, productOptions, products } from "../db/schema";
import { AppError } from "../errors";

/**
 * The cart is an order builder: a cookie holds product ids, chosen option
 * values and quantities. Every render re-resolves those ids against the
 * database, so prices, names and availability can never go stale — and a
 * tampered cookie simply loses unknown lines.
 */

const COOKIE_NAME = "sh_cart";
const COOKIE_MAX_AGE = 60 * 60 * 24 * 30; // 30 days

export const CartCookieSchema = z.array(
  z.object({
    p: z.number().int().positive(),
    o: z.array(z.number().int().positive()).max(12).default([]),
    q: z.number().int().min(1).max(99),
  }),
).max(50);

export type CartCookieItem = z.infer<typeof CartCookieSchema>[number];

export async function readCartCookie(): Promise<CartCookieItem[]> {
  const store = await cookies();
  const raw = store.get(COOKIE_NAME)?.value;
  if (!raw) return [];
  try {
    const parsed = CartCookieSchema.parse(JSON.parse(raw));
    // Merge duplicate product+option combinations.
    const merged = new Map<string, CartCookieItem>();
    for (const item of parsed) {
      const key = `${item.p}:${[...item.o].sort((a, b) => a - b).join(",")}`;
      const existing = merged.get(key);
      if (existing) {
        existing.q = Math.min(99, existing.q + item.q);
      } else {
        merged.set(key, { ...item, o: [...item.o].sort((a, b) => a - b) });
      }
    }
    return [...merged.values()];
  } catch {
    return [];
  }
}

export async function writeCartCookie(items: CartCookieItem[]): Promise<void> {
  const store = await cookies();
  if (items.length === 0) {
    store.delete(COOKIE_NAME);
    return;
  }
  store.set(COOKIE_NAME, JSON.stringify(items), {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: COOKIE_MAX_AGE,
    secure: process.env.NODE_ENV === "production" && process.env.APP_URL?.startsWith("https://"),
  });
}

export interface CartLine {
  key: string;
  productId: number;
  name: string;
  slug: string;
  quantity: number;
  /** Base price plus the deltas of chosen values. Null = enquiry-only. */
  unitPriceCents: number | null;
  lineTotalCents: number | null;
  currency: string;
  availability: string;
  imageUrl: string | null;
  imageAlt: string;
  options: { option: string; value: string }[];
  /** Chosen option-value ids, for updating quantity/removal. */
  valueIds: number[];
  hasMultiValueOptions: boolean;
}

export interface CartView {
  lines: CartLine[];
  /** Totals per currency, only when every line in that currency has a price. */
  totals: { currency: string; cents: number }[];
  canShowGrandTotal: boolean;
  hasEnquiryOnlyLines: boolean;
}

export function computeCartView(items: CartCookieItem[]): CartView {
  const db = getDb();
  if (items.length === 0) {
    return { lines: [], totals: [], canShowGrandTotal: false, hasEnquiryOnlyLines: false };
  }

  const productIds = [...new Set(items.map((item) => item.p))];
  const productRows = db
    .select({
      id: products.id,
      name: products.name,
      slug: products.slug,
      priceCents: products.priceCents,
      currency: products.currency,
      availability: products.availability,
      isActive: products.isActive,
    })
    .from(products)
    .where(inArray(products.id, productIds))
    .all();
  const productsById = new Map(productRows.map((row) => [row.id, row]));

  const valueIds = [...new Set(items.flatMap((item) => item.o))];
  const valueRows =
    valueIds.length > 0
      ? db
          .select({
            id: productOptionValues.id,
            value: productOptionValues.value,
            priceDeltaCents: productOptionValues.priceDeltaCents,
            optionId: productOptionValues.optionId,
            productId: productOptions.productId,
            optionName: productOptions.name,
          })
          .from(productOptionValues)
          .innerJoin(productOptions, eq(productOptionValues.optionId, productOptions.id))
          .where(inArray(productOptionValues.id, valueIds))
          .all()
      : [];
  const valuesById = new Map(valueRows.map((row) => [row.id, row]));

  const imageRows = db
    .select({
      productId: productImages.productId,
      storageKey: media.storageKey,
      alt: productImages.altText,
      mediaAlt: media.altText,
      sortOrder: productImages.sortOrder,
      imageId: productImages.id,
    })
    .from(productImages)
    .innerJoin(media, eq(productImages.mediaId, media.id))
    .where(inArray(productImages.productId, productIds))
    .orderBy(productImages.productId, productImages.sortOrder, productImages.id)
    .all();
  const primaryImageByProduct = new Map<number, { url: string; alt: string }>();
  for (const row of imageRows) {
    if (!primaryImageByProduct.has(row.productId)) {
      primaryImageByProduct.set(row.productId, { url: `/media/${row.storageKey}`, alt: row.alt || row.mediaAlt || "" });
    }
  }

  const lines: CartLine[] = [];
  for (const item of items) {
    const product = productsById.get(item.p);
    if (!product || !product.isActive) continue; // Deleted or hidden products drop out silently.

    const chosen = item.o
      .map((id) => valuesById.get(id))
      .filter((row): row is NonNullable<typeof row> => row !== undefined && row.productId === item.p);

    const deltaSum = chosen.reduce((sum, row) => sum + row.priceDeltaCents, 0);
    const unitPriceCents = product.priceCents === null ? null : product.priceCents + deltaSum;
    const sortedIds = [...chosen].map((row) => row.id).sort((a, b) => a - b);

    lines.push({
      key: `${item.p}:${sortedIds.join(",")}`,
      productId: item.p,
      name: product.name,
      slug: product.slug,
      quantity: item.q,
      unitPriceCents,
      lineTotalCents: unitPriceCents === null ? null : unitPriceCents * item.q,
      currency: product.currency,
      availability: product.availability,
      imageUrl: primaryImageByProduct.get(item.p)?.url ?? null,
      imageAlt: primaryImageByProduct.get(item.p)?.alt || product.name,
      options: chosen.map((row) => ({ option: row.optionName, value: row.value })),
      valueIds: sortedIds,
      hasMultiValueOptions: chosen.length > 0,
    });
  }

  // Totals per currency; only when every line with that currency has a known price.
  const totals: { currency: string; cents: number }[] = [];
  const byCurrency = new Map<string, { sum: number; allKnown: boolean }>();
  for (const line of lines) {
    const bucket = byCurrency.get(line.currency) ?? { sum: 0, allKnown: true };
    if (line.lineTotalCents === null) bucket.allKnown = false;
    else bucket.sum += line.lineTotalCents;
    byCurrency.set(line.currency, bucket);
  }
  for (const [currency, bucket] of byCurrency) {
    if (bucket.allKnown && bucket.sum > 0) totals.push({ currency, cents: bucket.sum });
  }

  return {
    lines,
    totals,
    canShowGrandTotal: totals.length === 1 && lines.length > 0,
    hasEnquiryOnlyLines: lines.some((line) => line.lineTotalCents === null),
  };
}

/** Adds or increments a line. Returns the updated cookie contents. */
export function addItemToCart(
  items: CartCookieItem[],
  input: { productId: number; valueIds: number[]; quantity: number },
): CartCookieItem[] {
  if (input.quantity < 1 || input.quantity > 99) {
    throw new AppError("Quantity must be between 1 and 99.");
  }
  const normalized = [...new Set(input.valueIds)].sort((a, b) => a - b);
  const key = (p: number, o: number[]) => `${p}:${o.join(",")}`;
  const next = items.map((item) => ({ ...item, o: [...item.o].sort((a, b) => a - b) }));
  const existing = next.find((item) => key(item.p, item.o) === key(input.productId, normalized));
  if (existing) {
    existing.q = Math.min(99, existing.q + input.quantity);
  } else {
    next.push({ p: input.productId, o: normalized, q: input.quantity });
  }
  return next;
}

/** Cart badge count (number of distinct lines) for the header. */
export async function cartLineCount(): Promise<number> {
  return (await readCartCookie()).length;
}
