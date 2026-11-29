import type { Metadata } from "next";
import Link from "next/link";
import { computeCartView, readCartCookie } from "@/lib/server/cart";
import { getStoreSettings } from "@/lib/server/settings";
import { sendOrderOnWhatsApp, updateCartLine } from "@/app/(storefront)/cart-actions";
import { ButtonLink, EmptyState, Price, ProductImage, inputClasses } from "@/components/ui";
import { CartIcon, InfoIcon, MinusIcon, PlusIcon, TrashIcon, WhatsAppIcon } from "@/components/icons";
import { formatMoney } from "@/lib/money";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Your order",
  description: "Review your Songie's Hub order and send it on WhatsApp.",
  robots: { index: false },
};

export default async function CartPage() {
  const items = await readCartCookie();
  const cart = await computeCartView(items);
  const settings = await getStoreSettings();

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-10 sm:px-6 md:py-14">
      <h1 className="text-2xl font-extrabold tracking-tight text-primary-strong sm:text-3xl">
        Your order
      </h1>
      <p className="mt-1.5 max-w-2xl text-sm text-text-muted">
        This is an order builder, not a payment checkout. When you send it, your list opens in
        WhatsApp and the order is only confirmed once we reply.
      </p>

      {cart.lines.length === 0 ? (
        <div className="mt-8">
          <EmptyState
            icon={<CartIcon size={30} />}
            title="Your order list is empty"
            body="Browse the shop and add products — they will show up here."
            action={<ButtonLink href="/shop">Browse the shop</ButtonLink>}
          />
        </div>
      ) : (
        <div className="mt-8 grid gap-8 lg:grid-cols-[1fr_360px]">
          {/* Lines */}
          <ul className="space-y-4">
            {cart.lines.map((line) => (
              <li
                key={line.key}
                className="flex gap-4 rounded-(--radius-card) border border-border bg-surface p-4 shadow-(--shadow-card)"
              >
                <Link
                  href={`/products/${line.slug}`}
                  className="w-20 shrink-0 sm:w-24"
                  aria-label={line.name}
                >
                  <ProductImage
                    src={line.imageUrl}
                    alt={line.imageAlt}
                    sizes="96px"
                    className="aspect-square rounded-lg"
                  />
                </Link>

                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0">
                      <Link
                        href={`/products/${line.slug}`}
                        className="font-semibold text-text hover:text-primary-strong hover:underline"
                      >
                        {line.name}
                      </Link>
                      {line.options.length > 0 && (
                        <p className="mt-0.5 text-sm text-text-muted">
                          {line.options.map((option) => `${option.option}: ${option.value}`).join(" · ")}
                        </p>
                      )}
                      {line.unitPriceCents !== null && (
                        <p className="mt-0.5 text-sm text-text-muted">
                          {formatMoney(line.unitPriceCents, line.currency)} each
                        </p>
                      )}
                    </div>
                    <div className="text-right">
                      {line.lineTotalCents !== null ? (
                        <Price
                          priceCents={line.lineTotalCents}
                          currency={line.currency}
                          enquiryText="To confirm"
                        />
                      ) : (
                        <span className="text-sm font-bold text-primary-strong">To confirm</span>
                      )}
                    </div>
                  </div>

                  <div className="mt-3 flex flex-wrap items-center gap-2">
                    <form action={updateCartLine} className="flex items-center gap-1.5">
                      <input type="hidden" name="key" value={line.key} />
                      <button
                        type="submit"
                        name="quantity"
                        value={Math.max(1, line.quantity - 1)}
                        aria-label={`Decrease quantity of ${line.name}`}
                        className="inline-flex min-h-9 min-w-9 items-center justify-center rounded-lg border border-border text-text hover:border-muted"
                      >
                        <MinusIcon size={15} />
                      </button>
                      <span
                        aria-label={`Quantity: ${line.quantity}`}
                        className="inline-flex min-h-9 min-w-10 items-center justify-center rounded-lg bg-surface-muted px-2 text-sm font-bold"
                      >
                        {line.quantity}
                      </span>
                      <button
                        type="submit"
                        name="quantity"
                        value={Math.min(99, line.quantity + 1)}
                        aria-label={`Increase quantity of ${line.name}`}
                        className="inline-flex min-h-9 min-w-9 items-center justify-center rounded-lg border border-border text-text hover:border-muted"
                      >
                        <PlusIcon size={15} />
                      </button>
                    </form>
                    <form action={updateCartLine}>
                      <input type="hidden" name="key" value={line.key} />
                      <input type="hidden" name="quantity" value="0" />
                      <button
                        type="submit"
                        className="inline-flex min-h-9 items-center gap-1.5 rounded-lg px-2.5 text-sm font-semibold text-danger hover:bg-danger-soft"
                      >
                        <TrashIcon size={15} /> Remove
                      </button>
                    </form>
                  </div>
                </div>
              </li>
            ))}
          </ul>

          {/* Summary + handoff */}
          <aside className="h-fit rounded-(--radius-card) border border-border bg-surface p-6 shadow-(--shadow-card) lg:sticky lg:top-24">
            <h2 className="text-lg font-bold text-primary-strong">Order summary</h2>
            <dl className="mt-4 space-y-2 text-sm">
              <div className="flex justify-between">
                <dt className="text-text-muted">Items</dt>
                <dd className="font-semibold">{cart.lines.reduce((sum, line) => sum + line.quantity, 0)}</dd>
              </div>
              {cart.canShowGrandTotal ? (
                <div className="flex justify-between border-t border-border pt-2.5 text-base">
                  <dt className="font-bold text-primary-strong">Total</dt>
                  <dd className="font-bold text-primary-strong">
                    {formatMoney(cart.totals[0]!.cents, cart.totals[0]!.currency)}
                  </dd>
                </div>
              ) : (
                <div className="flex justify-between border-t border-border pt-2.5">
                  <dt className="font-bold text-primary-strong">Total</dt>
                  <dd className="text-right text-sm font-semibold text-text-muted">
                    {cart.totals.map((total) => `${formatMoney(total.cents, total.currency)}`).join(" + ") ||
                      null}
                    {cart.hasEnquiryOnlyLines && (
                      <>
                        {cart.totals.length > 0 && " + "}
                        <span className="whitespace-nowrap">items to confirm</span>
                      </>
                    )}
                    {cart.totals.length === 0 && !cart.hasEnquiryOnlyLines && (
                      <span>to be confirmed</span>
                    )}
                  </dd>
                </div>
              )}
            </dl>
            {cart.hasEnquiryOnlyLines && (
              <p className="mt-3 flex items-start gap-2 rounded-lg bg-warning-soft px-3 py-2.5 text-xs leading-relaxed text-warning">
                <InfoIcon size={15} />
                Some prices need confirmation — the total is finalised in the WhatsApp conversation.
              </p>
            )}

            <form action={sendOrderOnWhatsApp} className="mt-5 space-y-3.5">
              <div>
                <label htmlFor="customerName" className="block text-sm font-semibold text-primary-strong">
                  Your name <span className="font-normal text-text-muted">(optional)</span>
                </label>
                <input
                  id="customerName"
                  name="customerName"
                  type="text"
                  maxLength={120}
                  autoComplete="name"
                  className={`${inputClasses} mt-1.5`}
                />
              </div>
              <div>
                <label htmlFor="deliveryArea" className="block text-sm font-semibold text-primary-strong">
                  Delivery area <span className="font-normal text-text-muted">(optional)</span>
                </label>
                <input
                  id="deliveryArea"
                  name="deliveryArea"
                  type="text"
                  maxLength={120}
                  className={`${inputClasses} mt-1.5`}
                />
              </div>
              <div>
                <label htmlFor="notes" className="block text-sm font-semibold text-primary-strong">
                  Notes <span className="font-normal text-text-muted">(optional)</span>
                </label>
                <textarea
                  id="notes"
                  name="notes"
                  rows={3}
                  maxLength={2000}
                  className={`${inputClasses} mt-1.5`}
                />
              </div>

              <button
                type="submit"
                className="inline-flex min-h-13 w-full items-center justify-center gap-2 rounded-lg bg-[#1fa855] px-5 font-bold text-white transition hover:bg-[#178a44]"
              >
                <WhatsAppIcon size={20} /> Send order on WhatsApp
              </button>
              <p className="text-xs leading-relaxed text-text-muted">
                Opens WhatsApp with your order written out to {settings.whatsappNumber}. Your order is
                placed only when we confirm it in the chat — nothing is charged automatically.
              </p>
            </form>
          </aside>
        </div>
      )}
    </div>
  );
}
