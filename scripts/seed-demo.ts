/**
 * LOCAL DEVELOPMENT / QA ONLY — inserts clearly-labelled demo records so
 * the storefront and admin have something to render during testing.
 *
 * Never run this on a production database:
 *   pnpm db:seed:demo
 */
import { eq } from "drizzle-orm";
import { closeDb, getDb } from "../src/lib/db";
import { categories, designServices, productOptionValues, productOptions, products } from "../src/lib/db/schema";

interface DemoProduct {
  category: string;
  name: string;
  shortDescription: string;
  description: string;
  price: number | null;
  compareAt?: number;
  featured?: boolean;
  options?: { name: string; values: { value: string; delta?: number }[] }[];
}

const DEMO_PRODUCTS: DemoProduct[] = [
  // Amity
  { category: "amity", name: "Amity Noir Eau de Parfum (demo)", shortDescription: "Warm, evening fragrance — demo listing", description: "Demo listing used for local development and QA. Replace with a real Amity product from the admin.", price: 1850, compareAt: 2200, featured: true, options: [{ name: "Size", values: [{ value: "50ml" }, { value: "100ml", delta: 9 }] }] },
  { category: "amity", name: "Amity Rose Body Mist (demo)", shortDescription: "Light floral body mist — demo listing", description: "Demo listing for QA.", price: 850, featured: true },
  { category: "amity", name: "Amity Hair Food Jar (demo)", shortDescription: "Nourishing hair treatment — demo listing", description: "Demo listing for QA. Price to be confirmed with the owner.", price: null, featured: true, options: [{ name: "Volume", values: [{ value: "250g" }] }] },
  // Sparkle
  { category: "sparkle", name: "Sparkle Dishwashing Liquid (demo)", shortDescription: "Cuts grease fast — demo listing", description: "Demo listing for QA.", price: 250, featured: true, options: [{ name: "Bottle size", values: [{ value: "500ml" }, { value: "1L", delta: 1.50 }] }] },
  { category: "sparkle", name: "Sparkle Multi-Surface Cleaner (demo)", shortDescription: "One spray, every surface — demo listing", description: "Demo listing for QA.", price: 300, featured: true },
  { category: "sparkle", name: "Sparkle Gel Bleach (demo)", shortDescription: "Thick gel, no drips — demo listing", description: "Demo listing for QA.", price: 350 },
  // SHEIN kitchenware
  { category: "shein-kitchenware", name: "Non-stick Frying Pan 24cm (demo)", shortDescription: "SHEIN-sourced kitchenware — demo listing", description: "Demo listing for QA. Sourced through SHEIN; not affiliated with SHEIN.", price: 1200, featured: true },
  { category: "shein-kitchenware", name: "Stackable Food Containers, set of 3 (demo)", shortDescription: "Fridge and pantry organisation — demo listing", description: "Demo listing for QA.", price: 900, featured: true, options: [{ name: "Colour", values: [{ value: "White" }, { value: "Mint" }] }] },
  { category: "shein-kitchenware", name: "Silicone Utensil Set (demo)", shortDescription: "Five heat-safe pieces — demo listing", description: "Demo listing for QA.", price: 1100 },
];

function main(): void {
  const db = getDb();
  const demoMarker = "demo";
  const existing = db.select().from(products).all().filter((row) => row.name.toLowerCase().includes(demoMarker));
  if (existing.length > 0) {
    console.log(`demo data already present (${existing.length} rows) — skipped`);
    return;
  }

  let count = 0;
  for (const demo of DEMO_PRODUCTS) {
    const category = db.select().from(categories).where(eq(categories.slug, demo.category)).get();
    if (!category) {
      console.error(`category ${demo.category} missing — run pnpm db:seed first`);
      process.exit(1);
    }
    const slug = demo.name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "");
    const inserted = db
      .insert(products)
      .values({
        name: demo.name,
        slug,
        shortDescription: demo.shortDescription,
        description: demo.description,
        categoryId: category.id,
        priceCents: demo.price,
        compareAtPriceCents: demo.compareAt ?? null,
        availability: demo.price === null ? "enquire" : "in_stock",
        isFeatured: demo.featured ?? false,
        isActive: true,
      })
      .returning({ id: products.id })
      .get();
    if (demo.options) {
      demo.options.forEach((option, optionIndex) => {
        const optionRow = db
          .insert(productOptions)
          .values({ productId: inserted.id, name: option.name, sortOrder: optionIndex })
          .returning({ id: productOptions.id })
          .get();
        db.insert(productOptionValues)
          .values(
            option.values.map((value, valueIndex) => ({
              optionId: optionRow!.id,
              value: value.value,
              priceDeltaCents: Math.round((value.delta ?? 0) * 100),
              sortOrder: valueIndex,
            })),
          )
          .run();
      });
    }
    count += 1;
  }

  // One demo design service if none exist yet.
  const serviceCount = db.select({ id: designServices.id }).from(designServices).all().length;
  if (serviceCount === 0) {
    const service = db
      .insert(designServices)
      .values({
        name: "Poster Design (demo)",
        slug: "poster-design-demo",
        shortDescription: "Business and event posters — demo service",
        description: "Demo service for QA. Replace with the owner's real services from the admin.",
        startingPriceCents: 1000,
        currency: "USD",
        priceLabel: "From US$10",
        isActive: true,
        sortOrder: 0,
      })
      .returning({ id: designServices.id })
      .get();
    void service; // no images in the demo seed
    count += 1;
  }

  console.log(`demo seed complete: ${count} record(s). Not for production use.`);
}

try {
  main();
} catch (error) {
  console.error("demo seed failed:", error);
  process.exitCode = 1;
} finally {
  closeDb();
}
