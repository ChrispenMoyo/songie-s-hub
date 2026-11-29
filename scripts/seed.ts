/**
 * Seeds the four launch categories and default store settings. Idempotent:
 * existing rows are left untouched, so it never overwrites owner edits.
 */
import { eq } from "drizzle-orm";
import { closeDb, getDb } from "../src/lib/db";
import { categories, storeSettings } from "../src/lib/db/schema";
import { DEFAULT_HOMEPAGE_SETTINGS, DEFAULT_STORE_SETTINGS, HOMEPAGE_SETTINGS_KEY, STORE_SETTINGS_KEY } from "../src/lib/settings/schemas";

const LAUNCH_CATEGORIES = [
  {
    name: "Amity Products",
    slug: "amity",
    kind: "products" as const,
    tagline: "Perfumes, fragrances, hair & beauty",
    description:
      "The Amity range: perfumes and fragrances, hair care, and beauty products for everyday self-care.",
    sortOrder: 1,
  },
  {
    name: "Sparkle Products",
    slug: "sparkle",
    kind: "products" as const,
    tagline: "Household cleaning that shines",
    description:
      "Sparkle household cleaning products: detergents, dishwashing liquid, window cleaner and other cleaning supplies.",
    sortOrder: 2,
  },
  {
    name: "SHEIN Kitchenware",
    slug: "shein-kitchenware",
    kind: "products" as const,
    tagline: "Kitchen finds sourced from SHEIN",
    description:
      "Kitchenware and kitchen accessories sourced from SHEIN — organisation, gadgets and everyday home-use items. SHEIN is a trademark of its respective owner; Songie's Hub is an independent reseller.",
    sortOrder: 3,
  },
  {
    name: "Designing Services",
    slug: "design-services",
    kind: "services" as const,
    tagline: "Posters, invitations & custom design",
    description:
      "Custom graphic design: posters, invitations, wedding cards, flyers and more. Request a design through a short enquiry.",
    sortOrder: 4,
  },
];

async function main(): Promise<void> {
  const db = getDb();

  for (const category of LAUNCH_CATEGORIES) {
    const existing = await db.select({ id: categories.id }).from(categories).where(eq(categories.slug, category.slug));
    if (existing.length > 0) {
      console.log(`category "${category.slug}" already exists — skipped`);
      continue;
    }
    await db.insert(categories).values({ ...category, isSystem: true });
    console.log(`created category "${category.name}"`);
  }

  for (const [key, value] of [
    [STORE_SETTINGS_KEY, DEFAULT_STORE_SETTINGS],
    [HOMEPAGE_SETTINGS_KEY, DEFAULT_HOMEPAGE_SETTINGS],
  ] as const) {
    const existing = await db.select({ key: storeSettings.key }).from(storeSettings).where(eq(storeSettings.key, key));
    if (existing.length > 0) {
      console.log(`settings "${key}" already exist — skipped`);
      continue;
    }
    await db.insert(storeSettings).values({ key, value: JSON.stringify(value) });
    console.log(`created settings "${key}"`);
  }

  console.log("seed complete.");
}

try {
  await main();
} catch (error) {
  console.error("seed failed:", error);
  process.exitCode = 1;
} finally {
  await closeDb();
}
