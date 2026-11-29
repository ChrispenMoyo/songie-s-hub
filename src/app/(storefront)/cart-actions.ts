"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { and, eq, sql } from "drizzle-orm";
import { getDb } from "@/lib/db";
import { productOptions, products } from "@/lib/db/schema";
import {
  addItemToCart,
  computeCartView,
  readCartCookie,
  writeCartCookie,
} from "@/lib/server/cart";
import { getStoreSettings } from "@/lib/server/settings";
import { saveOrderDraft } from "@/lib/server/enquiries";
import {
  buildCartOrderMessage,
  priceText,
  whatsappUrl,
} from "@/lib/whatsapp";

/** Quick add from a product card. Routes to the product page when options must be chosen. */
export async function quickAddToCart(formData: FormData): Promise<void> {
  const productId = Number(formData.get("productId"));
  if (!Number.isInteger(productId) || productId <= 0) return;

  const db = getDb();
  const product = (
    await db
      .select({ id: products.id, slug: products.slug })
      .from(products)
      .where(and(eq(products.id, productId), eq(products.isActive, true)))
  )[0];
  if (!product) return;

  // Does this product have any choice the customer must make?
  const choiceCount =
    (
      await db
        .select({ n: sql<number>`count(*)::int` })
        .from(productOptions)
        .where(eq(productOptions.productId, productId))
    )[0]?.n ?? 0;
  if (choiceCount > 0) {
    redirect(`/products/${product.slug}`);
  }

  const cart = await readCartCookie();
  const next = addItemToCart(cart, { productId, valueIds: [], quantity: 1 });
  await writeCartCookie(next);
  revalidatePath("/", "layout");
}

/** Add to order from the product detail page, with chosen option values. */
export async function addToCart(formData: FormData): Promise<void> {
  const productId = Number(formData.get("productId"));
  const quantity = Number(formData.get("quantity") ?? "1");
  const valueIds = formData
    .getAll("optionValue")
    .map((value) => Number(value))
    .filter((value) => Number.isInteger(value) && value > 0);

  if (!Number.isInteger(productId) || productId <= 0) return;
  if (!Number.isInteger(quantity) || quantity < 1 || quantity > 99) return;

  const cart = await readCartCookie();
  const next = addItemToCart(cart, { productId, valueIds, quantity });
  await writeCartCookie(next);
  revalidatePath("/", "layout");
  redirect("/cart");
}

/** Quantity update from the cart page (replace line or remove when qty = 0). */
export async function updateCartLine(formData: FormData): Promise<void> {
  const key = String(formData.get("key") ?? "");
  const quantity = Number(formData.get("quantity"));

  const cart = await readCartCookie();
  const [rawProductId, rawValues] = key.split(":");
  const productId = Number(rawProductId);
  if (!Number.isInteger(productId) || productId <= 0) return;
  const valueIds = (rawValues ?? "").split(",").filter(Boolean).map(Number);

  let next = cart.filter(
    (item) => !(item.p === productId && item.o.join(",") === valueIds.join(",")),
  );
  if (Number.isInteger(quantity) && quantity >= 1 && quantity <= 99) {
    next = addItemToCart(next, { productId, valueIds, quantity });
  }
  await writeCartCookie(next);
  revalidatePath("/cart");
  revalidatePath("/", "layout");
}

/**
 * Builds the WhatsApp order message from the live cart, stores an order
 * draft, and hands off to WhatsApp. Nothing is ever marked paid here.
 */
export async function sendOrderOnWhatsApp(formData: FormData): Promise<void> {
  const items = await readCartCookie();
  const cart = await computeCartView(items);
  if (cart.lines.length === 0) {
    redirect("/cart");
  }

  const customerName = String(formData.get("customerName") ?? "").trim().slice(0, 120) || null;
  const deliveryArea = String(formData.get("deliveryArea") ?? "").trim().slice(0, 120) || null;
  const notes = String(formData.get("notes") ?? "").trim().slice(0, 2000) || null;

  const message = buildCartOrderMessage({
    lines: cart.lines.map((line) => ({
      name: line.name,
      options: line.options,
      quantity: line.quantity,
      lineTotalText:
        line.lineTotalCents === null ? null : priceText(line.lineTotalCents, line.currency),
    })),
    totalTexts: cart.totals.map((total) => priceText(total.cents, total.currency)),
    customerName,
    deliveryArea,
    notes,
  });

  const settings = await getStoreSettings();
  const grandTotal =
    cart.canShowGrandTotal && cart.totals.length === 1 ? cart.totals[0] : null;

  await saveOrderDraft({
    items: cart.lines.map((line) => ({
      productId: line.productId,
      name: line.name,
      options: line.options,
      quantity: line.quantity,
      unitPriceCents: line.unitPriceCents,
      lineTotalCents: line.lineTotalCents,
      currency: line.lineTotalCents === null ? null : line.currency,
    })),
    totalCents: grandTotal?.cents ?? null,
    currency: grandTotal?.currency ?? null,
    customerName,
    deliveryArea,
    notes,
    whatsappMessage: message,
  });

  await writeCartCookie([]); // The order now lives in the chat and the admin list.
  revalidatePath("/", "layout");
  redirect(whatsappUrl(settings.whatsappNumber, message));
}
