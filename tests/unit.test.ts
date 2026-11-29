import assert from "node:assert/strict";
import { test } from "node:test";
import { parsePriceInput, formatMoney, centsToInput } from "../src/lib/money";
import { slugify, findAvailableSlug, isSlug } from "../src/lib/slug";
import { ulid } from "../src/lib/id";
import { buildSearchTsQueryExpression } from "../src/lib/server/catalogue-queries";
import { parseOptionsSyntax, formatOptionsSyntax } from "../src/lib/server/catalogue-admin";
import { parseCartCookieUnsafe } from "./helpers";
import {
  buildProductEnquiryMessage,
  buildCartOrderMessage,
  buildDesignEnquiryMessage,
  whatsappUrl,
} from "../src/lib/whatsapp";
import { rateLimit, resetRateLimits } from "../src/lib/rate-limit";

/* ── Price parsing ───────────────────────────────────────────── */

test("parsePriceInput handles common typed amounts", () => {
  assert.equal(parsePriceInput("12"), 1200);
  assert.equal(parsePriceInput("12.5"), 1250);
  assert.equal(parsePriceInput("12.50"), 1250);
  assert.equal(parsePriceInput("1 200"), 120000);
  assert.equal(parsePriceInput("1,200"), 120000);
  assert.equal(parsePriceInput("1,200.50"), 120050);
  assert.equal(parsePriceInput("1200,50"), 120050);
  assert.equal(parsePriceInput("US$12"), 1200);
  assert.equal(parsePriceInput("ZAR 200"), 20000);
  assert.equal(parsePriceInput("0"), 0);
});

test("parsePriceInput fails closed on ambiguous or invalid input", () => {
  assert.equal(parsePriceInput("1.200"), null); // ambiguous: 1.20 or 1200?
  assert.equal(parsePriceInput("abc"), null);
  assert.equal(parsePriceInput(""), null);
  assert.equal(parsePriceInput("-5"), null);
  assert.equal(parsePriceInput(".50"), null);
  assert.equal(parsePriceInput("9999999999"), null); // too large
});

/* ── Money formatting ────────────────────────────────────────── */

test("formatMoney renders USD with a distinct prefix", () => {
  assert.equal(formatMoney(1250, "USD"), "US$12.50");
  assert.equal(formatMoney(125000, "ZWG"), "ZWG 1,250.00");
});

test("centsToInput round-trips with parsePriceInput", () => {
  for (const cents of [0, 5, 1250, 120050]) {
    assert.equal(parsePriceInput(centsToInput(cents)), cents);
  }
});

/* ── Slugs ───────────────────────────────────────────────────── */

test("slugify produces url-safe slugs", () => {
  assert.equal(slugify("Amity Noir Eau de Parfum 50ml"), "amity-noir-eau-de-parfum-50ml");
  assert.equal(slugify("  SHEIN  Kitchen--Ware  "), "shein-kitchen-ware");
  assert.equal(slugify("Café & Crème"), "cafe-creme");
  assert.equal(slugify("!!!"), "");
});

test("findAvailableSlug avoids taken slugs", async () => {
  const taken = new Set(["perfume", "perfume-2"]);
  assert.equal(await findAvailableSlug("perfume", async (slug) => taken.has(slug)), "perfume-3");
  assert.equal(await findAvailableSlug("fresh", async (slug) => taken.has(slug)), "fresh");
  assert.equal(await findAvailableSlug("", async () => false), "item");
});

test("isSlug accepts only well-formed slugs", () => {
  assert.equal(isSlug("valid-slug-9"), true);
  assert.equal(isSlug("Invalid Slug"), false);
  assert.equal(isSlug("-leading"), false);
  assert.equal(isSlug("trailing-"), false);
});

/* ── ULID ────────────────────────────────────────────────────── */

test("ulid produces 26-char time-ordered ids", () => {
  const a = ulid(new Date(1000));
  const b = ulid(new Date(2000));
  assert.equal(a.length, 26);
  assert.ok(b > a, "later timestamps must sort higher");
  assert.match(ulid(), /^[0-9A-HJKMNP-TV-Z]{26}$/);
});

/* ── Search tsquery expression ────────────────────────────────── */

test("buildSearchTsQueryExpression sanitises and prefixes terms", () => {
  assert.equal(buildSearchTsQueryExpression("lavender perfume"), "lavender:* & perfume:*");
  assert.equal(buildSearchTsQueryExpression('  "quoted" OR stuff '), "quoted:* & OR:* & stuff:*");
  assert.equal(buildSearchTsQueryExpression("!!! ???"), null);
  assert.equal(buildSearchTsQueryExpression("   "), null);
  // Single-character terms are dropped — they add noise, not recall.
  assert.equal(buildSearchTsQueryExpression("a lavender"), "lavender:*");
});

/* ── Option syntax ───────────────────────────────────────────── */

test("parseOptionsSyntax reads options, values and price deltas", () => {
  const { options, errors } = parseOptionsSyntax("Size: 50ml | 100ml (+2.50) | 250ml\nScent: Lavender");
  assert.deepEqual(errors, []);
  assert.equal(options.length, 2);
  assert.equal(options[0]?.name, "Size");
  assert.equal(options[0]?.values.length, 3);
  assert.equal(options[0]?.values[1]?.priceDeltaCents, 250);
  assert.equal(options[1]?.values[0]?.value, "Lavender");
});

test("parseOptionsSyntax reports clear line errors", () => {
  const { errors } = parseOptionsSyntax("no colon here\nSize:\nSize: small | small");
  assert.ok(errors.length >= 2);
  assert.ok(errors.some((message) => message.includes("Line 1")));
});

test("formatOptionsSyntax round-trips through the parser", () => {
  const roundTrip = formatOptionsSyntax([
    { name: "Size", values: [{ value: "50ml", priceDeltaCents: 0 }, { value: "100ml", priceDeltaCents: 250 }] },
  ]);
  const parsed = parseOptionsSyntax(roundTrip);
  assert.deepEqual(parsed.errors, []);
  assert.equal(parsed.options[0]?.values[1]?.priceDeltaCents, 250);
});

/* ── Cart cookie parsing ─────────────────────────────────────── */

test("cart cookie parsing rejects malformed data", () => {
  assert.deepEqual(parseCartCookieUnsafe("not json"), []);
  assert.deepEqual(parseCartCookieUnsafe('[{"p":1,"o":[],"q":0}]'), []); // q below minimum
  assert.deepEqual(parseCartCookieUnsafe("[]"), []);
});

/* ── WhatsApp messages ───────────────────────────────────────── */

test("whatsappUrl strips formatting from the number and encodes the message", () => {
  const url = whatsappUrl("+263 77 245 5824", "Hello!\nLine two");
  assert.ok(url.startsWith("https://wa.me/263772455824?text="));
  assert.ok(!url.includes(" "), "message must be percent-encoded");
  assert.ok(url.includes(encodeURIComponent("Line two")));
});

test("product enquiry message includes product, options and quantity", () => {
  const message = buildProductEnquiryMessage({
    name: "Amity Noir 50ml",
    options: [{ option: "Size", value: "50ml" }],
    quantity: 2,
    lineTotalText: "US$25.00",
  });
  assert.ok(message.startsWith("Hello Songie's Hub! I'm interested in:"));
  assert.ok(message.includes("Product: Amity Noir 50ml"));
  assert.ok(message.includes("Option: Size: 50ml"));
  assert.ok(message.includes("Quantity: 2"));
  assert.ok(message.includes("Subtotal: US$25.00"));
});

test("cart order message numbers lines and only totals known prices", () => {
  const message = buildCartOrderMessage({
    lines: [
      { name: "Dishwashing liquid", quantity: 2, lineTotalText: "US$6.00" },
      { name: "Custom poster", options: [{ option: "Size", value: "A2" }], quantity: 1, lineTotalText: null },
    ],
    totalTexts: [],
    customerName: "Tariro",
    deliveryArea: "Harare CBD",
  });
  assert.ok(message.includes("1. Dishwashing liquid — Qty 2 — US$6.00"));
  assert.ok(message.includes("2. Custom poster — Size: A2 — Qty 1 — To confirm"));
  assert.ok(message.includes("Total: to be confirmed"));
  assert.ok(message.includes("Name: Tariro"));
  assert.ok(message.includes("Delivery area: Harare CBD"));

  const fullyPriced = buildCartOrderMessage({
    lines: [{ name: "Soap", quantity: 1, lineTotalText: "US$2.00" }],
    totalTexts: ["US$2.00"],
  });
  assert.ok(fullyPriced.includes("Total: US$2.00"));
});

test("design enquiry message carries the brief fields", () => {
  const message = buildDesignEnquiryMessage({
    serviceName: "Wedding card",
    details: [
      { label: "Details", value: "Gold and navy, 120 cards" },
      { label: "Deadline", value: "" }, // empty values are dropped
      { label: "Deadline", value: "12 December" },
    ],
  });
  assert.ok(message.includes("Service: Wedding card"));
  assert.ok(message.includes("Details: Gold and navy, 120 cards"));
  assert.ok(message.includes("Deadline: 12 December"));
  assert.ok(!message.includes("Deadline: \n"), "empty brief values must be dropped");
  assert.ok(message.includes("Please let me know the next steps and quote."));
});

/* ── Rate limiting ───────────────────────────────────────────── */

test("rateLimit allows up to the limit then blocks", () => {
  resetRateLimits();
  const key = "test-bucket";
  for (let i = 0; i < 3; i += 1) {
    assert.equal(rateLimit(key, 3, 60_000).ok, true);
  }
  const blocked = rateLimit(key, 3, 60_000);
  assert.equal(blocked.ok, false);
  assert.ok(blocked.retryAfterSec >= 1);
});

/* ── Homepage showcase marquee ordering ──────────────────────── */

test("interleaveShowcaseImages rotates categories and uses every image once", async () => {
  const { interleaveShowcaseImages } = await import("../src/lib/server/catalogue-queries");
  const entry = (tag: string) => ({ href: `/${tag}`, url: `/media/${tag}.webp`, alt: tag });
  const buckets = new Map<string, { href: string; url: string; alt: string }[]>([
    ["amity", [entry("amity-1"), entry("amity-2"), entry("amity-3")]],
    ["sparkle", [entry("sparkle-1"), entry("sparkle-2"), entry("sparkle-3")]],
    ["shein-kitchenware", [entry("shein-1"), entry("shein-2"), entry("shein-3")]],
    ["design-services", [entry("service-1"), entry("service-2")]],
  ]);

  const order = interleaveShowcaseImages(buckets).map((entry) => entry.alt);
  // Required mixing sequence: A, S, K, D, repeat — buckets empty one by one.
  assert.deepEqual(order, [
    "amity-1",
    "sparkle-1",
    "shein-1",
    "service-1",
    "amity-2",
    "sparkle-2",
    "shein-2",
    "service-2",
    "amity-3",
    "sparkle-3",
    "shein-3",
  ]);

  // No duplicates and nothing dropped.
  assert.equal(new Set(order).size, order.length);
});
