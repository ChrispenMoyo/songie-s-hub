import { formatMoney } from "./money";

/**
 * Single source of truth for WhatsApp links. `number` is the configured
 * store number in international form ("+263…"); it is stripped to bare
 * digits for the wa.me URL, exactly as WhatsApp requires.
 */
export function whatsappUrl(number: string, message: string): string {
  const digits = number.replace(/\D/g, "");
  return `https://wa.me/${digits}?text=${encodeURIComponent(message)}`;
}

/** Number as dialled from a phone app (tel:), e.g. "+263772455824". */
export function telHref(number: string): string {
  return `tel:${number.replace(/[^\d+]/g, "")}`;
}

export function humaniseNumber(number: string): string {
  return number;
}

/* ── Product enquiry ─────────────────────────────────────────── */

export interface ProductEnquiryLine {
  name: string;
  options?: { option: string; value: string }[];
  quantity: number;
  /** Preformatted price/subtotal string, or null for "to confirm". */
  lineTotalText: string | null;
}

export function buildProductEnquiryMessage(line: ProductEnquiryLine): string {
  const optionText =
    line.options && line.options.length > 0
      ? line.options.map((o) => `${o.option}: ${o.value}`).join(", ")
      : null;
  return [
    "Hello Songie's Hub! I'm interested in:",
    `Product: ${line.name}`,
    optionText ? `Option: ${optionText}` : null,
    `Quantity: ${line.quantity}`,
    line.lineTotalText ? `Subtotal: ${line.lineTotalText}` : null,
    "Could you please confirm availability and details?",
  ]
    .filter((part): part is string => part !== null)
    .join("\n");
}

/* ── Cart order ──────────────────────────────────────────────── */

export interface CartOrderLine {
  name: string;
  options?: { option: string; value: string }[];
  quantity: number;
  /** Preformatted per-line subtotal, or null when the price must be confirmed. */
  lineTotalText: string | null;
}

export interface CartOrderSummary {
  lines: CartOrderLine[];
  /** Preformatted total per currency, e.g. ["US$48.50"]. Empty when not computable. */
  totalTexts: string[];
  customerName?: string | null;
  deliveryArea?: string | null;
  notes?: string | null;
}

export function buildCartOrderMessage(summary: CartOrderSummary): string {
  const body = summary.lines.map((line, index) => {
    const parts = [`${index + 1}. ${line.name}`];
    if (line.options && line.options.length > 0) {
      parts.push(` — ${line.options.map((o) => `${o.option}: ${o.value}`).join(", ")}`);
    }
    parts.push(` — Qty ${line.quantity}`);
    parts.push(` — ${line.lineTotalText ?? "To confirm"}`);
    return parts.join("");
  });

  return [
    "Hello Songie's Hub! I'd like to place an order:",
    "",
    ...body,
    "",
    ...(summary.totalTexts.length > 0
      ? [`Total: ${summary.totalTexts.join(" + ")}`]
      : ["Total: to be confirmed (some prices need confirmation)"]),
    summary.customerName ? `Name: ${summary.customerName}` : null,
    summary.deliveryArea ? `Delivery area: ${summary.deliveryArea}` : null,
    summary.notes ? `Notes: ${summary.notes}` : null,
    "",
    "Please confirm availability and the next steps. Thank you!",
  ]
    .filter((part): part is string => part !== null)
    .join("\n");
}

/* ── Design enquiry ──────────────────────────────────────────── */

export interface DesignEnquiryInput {
  serviceName: string;
  /** Ordered brief fields; empty values are skipped. */
  details: { label: string; value: string }[];
}

export function buildDesignEnquiryMessage(input: DesignEnquiryInput): string {
  const detailLines = input.details
    .filter((d) => d.value.trim() !== "")
    .map((d) => `${d.label}: ${d.value.trim()}`);
  return [
    "Hello Songie's Hub! I'd like to enquire about a design:",
    `Service: ${input.serviceName}`,
    ...detailLines,
    "Please let me know the next steps and quote. Thank you!",
  ].join("\n");
}

/* ── Formatting helper shared by cart/enquiry callers ────────── */

export function priceText(cents: number, currency: string): string {
  return formatMoney(cents, currency);
}
