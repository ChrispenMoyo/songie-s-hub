const CURRENCY_CODE = /^[A-Z]{3}$/;

export function isCurrencyCode(value: string): boolean {
  return CURRENCY_CODE.test(value);
}

/**
 * Money typed by a person → minor units.
 *   "12" → 1200 · "12.5" → 1250 · "1 200" → 120000 · "1,200.50" → 120050
 *   "1200,50" → 120050 · "US$12" → 1200
 * Returns null when the text is not a clear amount. Anything ambiguous
 * fails closed rather than guessing: "1.200" is rejected instead of
 * silently meaning either 1.20 or 1200.
 */
export function parsePriceInput(raw: string): number | null {
  let text = raw.trim().replace(/^(?:[a-z]{0,3}\$|[a-z]{3}\s)/i, "").trim();
  if (!/^[0-9][0-9.,\s]*$/.test(text)) return null;

  let whole = text;
  let fraction = "";

  const lastDot = text.lastIndexOf(".");
  const lastComma = text.lastIndexOf(",");
  const lastSeparator = Math.max(lastDot, lastComma);
  if (lastSeparator >= 0) {
    const separator = text[lastSeparator];
    const tail = text.slice(lastSeparator + 1);
    // "1,200" is a thousands separator; with a dot present ("1,200.50") the comma is too.
    const isThousands = separator === "," && tail.length === 3 && lastDot < 0;
    if (!isThousands) {
      whole = text.slice(0, lastSeparator);
      fraction = tail;
    }
  }

  whole = whole.replace(/[.,\s]/g, "");
  if (!/^\d{1,9}$/.test(whole) || !/^\d{0,2}$/.test(fraction)) return null;
  return Number(whole) * 100 + Number(fraction.padEnd(2, "0"));
}

/** 1250 → "12.50" (for form inputs, never for display — use `formatMoney`). */
export function centsToInput(cents: number | null): string {
  if (cents === null) return "";
  return (cents / 100).toFixed(2);
}

const numberFormatter = new Intl.NumberFormat("en-US", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

/**
 * Display formatting. USD is written "US$12.50" so it is never confused
 * with a local-dollar symbol; every other currency shows its ISO code.
 */
export function formatMoney(cents: number, currency: string): string {
  const amount = numberFormatter.format(cents / 100);
  if (currency === "USD") return `US$${amount}`;
  return `${currency} ${amount}`;
}

/** Currency prefix alone, e.g. for a symbol in front of an input. */
export function currencyPrefix(currency: string): string {
  return currency === "USD" ? "US$" : `${currency} `;
}

export function formatPriceRange(minCents: number, maxCents: number, currency: string): string {
  return `${formatMoney(minCents, currency)} – ${formatMoney(maxCents, currency)}`;
}
