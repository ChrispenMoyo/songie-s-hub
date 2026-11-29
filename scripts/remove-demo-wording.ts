/**
 * One-off cleanup CLI for development batch 2: removes all customer-facing
 * "demo" wording from the catalogue while preserving every product, price,
 * relationship and the meaning of the remaining copy.
 *
 * - Names: "(demo)" suffixes are dropped.
 * - Slugs: the `-demo` suffix is dropped; every old slug gets a 301
 *   redirect record so existing links keep working.
 * - Short descriptions: the "— demo listing" tail is dropped.
 * - Long descriptions: the QA filler sentences are replaced with the
 *   product's own existing descriptive line — nothing new is invented.
 *
 * `scripts/seed-demo.ts` itself is untouched: it is legitimate development
 * tooling and never runs in production.
 *
 * Idempotent: rows that no longer contain "demo" are left alone.
 *
 * Usage: node --env-file-if-exists=.env --import tsx scripts/remove-demo-wording.ts
 */
import { eq } from "drizzle-orm";
import { closeDb, getDb } from "../src/lib/db";
import { designServices, products, slugRedirects } from "../src/lib/db/schema";

/** slug → customer-ready copy. Descriptions reuse each record's own text. */
const CLEANUP: Record<
  string,
  { name: string; slug: string; shortDescription: string; description: string }
> = {
  "amity-noir-eau-de-parfum-demo": {
    name: "Amity Noir Eau de Parfum",
    slug: "amity-noir-eau-de-parfum",
    shortDescription: "Warm, evening fragrance",
    description: "Warm, evening fragrance from the Amity range.",
  },
  "amity-rose-body-mist-demo": {
    name: "Amity Rose Body Mist",
    slug: "amity-rose-body-mist",
    shortDescription: "Light floral body mist",
    description: "Light floral body mist.",
  },
  "amity-hair-food-jar-demo": {
    name: "Amity Hair Food Jar",
    slug: "amity-hair-food-jar",
    shortDescription: "Nourishing hair treatment",
    description: "Nourishing hair treatment.",
  },
  "sparkle-dishwashing-liquid-demo": {
    name: "Sparkle Dishwashing Liquid",
    slug: "sparkle-dishwashing-liquid",
    shortDescription: "Cuts grease fast",
    description: "Cuts grease fast.",
  },
  "sparkle-multi-surface-cleaner-demo": {
    name: "Sparkle Multi-Surface Cleaner",
    slug: "sparkle-multi-surface-cleaner",
    shortDescription: "One spray, every surface",
    description: "One spray, every surface.",
  },
  "sparkle-gel-bleach-demo": {
    name: "Sparkle Gel Bleach",
    slug: "sparkle-gel-bleach",
    shortDescription: "Thick gel, no drips",
    description: "Thick gel, no drips.",
  },
  "non-stick-frying-pan-24cm-demo": {
    name: "Non-stick Frying Pan 24cm",
    slug: "non-stick-frying-pan-24cm",
    shortDescription: "SHEIN-sourced kitchenware",
    description: "Sourced through SHEIN; not affiliated with SHEIN.",
  },
  "stackable-food-containers-set-of-3-demo": {
    name: "Stackable Food Containers, set of 3",
    slug: "stackable-food-containers-set-of-3",
    shortDescription: "Fridge and pantry organisation",
    description: "Fridge and pantry organisation.",
  },
  "silicone-utensil-set-demo": {
    name: "Silicone Utensil Set",
    slug: "silicone-utensil-set",
    shortDescription: "Five heat-safe pieces",
    description: "Five heat-safe pieces.",
  },
};

const SERVICE_CLEANUP: Record<
  string,
  { name: string; slug: string; shortDescription: string; description: string }
> = {
  "poster-design-demo": {
    name: "Poster Design",
    slug: "poster-design",
    shortDescription: "Business and event posters",
    description: "Posters that get noticed — designed around your event or business.",
  },
};

function main() {
  const db = getDb();

  let renamed = 0;
  for (const [oldSlug, next] of Object.entries(CLEANUP)) {
    // Match the old or the already-renamed slug, so a partial earlier run
    // (e.g. one that missed a field) is completed by re-running.
    const product =
      db
        .select({ id: products.id, slug: products.slug })
        .from(products)
        .where(eq(products.slug, oldSlug))
        .get() ??
      db
        .select({ id: products.id, slug: products.slug })
        .from(products)
        .where(eq(products.slug, next.slug))
        .get();
    if (!product) continue; // Absent — nothing to do.

    const full = db.select().from(products).where(eq(products.id, product.id)).get()!;
    const stillHasDemo = [full.name, full.slug, full.shortDescription, full.description].some(
      (value) => value?.toLowerCase().includes("demo"),
    );
    if (!stillHasDemo) continue; // Already clean — never clobber owner edits.

    db.transaction((tx) => {
      tx.update(products)
        .set({
          name: next.name,
          slug: next.slug,
          shortDescription: next.shortDescription,
          description: next.description,
          updatedAt: new Date(),
        })
        .where(eq(products.id, product.id))
        .run();
      // Old links keep working via the standard 301 redirect mechanism.
      tx.insert(slugRedirects)
        .values({ entity: "product", oldSlug, entityId: product.id })
        .onConflictDoUpdate({
          target: [slugRedirects.entity, slugRedirects.oldSlug],
          set: { entityId: product.id },
        })
        .run();
    });
    console.log(`ok    product "${oldSlug}" → "${next.slug}"`);
    renamed += 1;
  }

  for (const [oldSlug, next] of Object.entries(SERVICE_CLEANUP)) {
    // Match the old or the already-renamed slug, so a partial earlier run
    // (e.g. one that missed a field) is completed by re-running.
    const service =
      db
        .select({ id: designServices.id })
        .from(designServices)
        .where(eq(designServices.slug, oldSlug))
        .get() ??
      db
        .select({ id: designServices.id })
        .from(designServices)
        .where(eq(designServices.slug, next.slug))
        .get();
    if (!service) continue;

    const fullService = db.select().from(designServices).where(eq(designServices.id, service.id)).get()!;
    const serviceStillHasDemo = [fullService.name, fullService.slug, fullService.shortDescription, fullService.description].some(
      (value) => value?.toLowerCase().includes("demo"),
    );
    if (!serviceStillHasDemo) continue; // Already clean — never clobber owner edits.

    db.transaction((tx) => {
      tx.update(designServices)
        .set({
          name: next.name,
          slug: next.slug,
          shortDescription: next.shortDescription,
          description: next.description,
          updatedAt: new Date(),
        })
        .where(eq(designServices.id, service.id))
        .run();
      tx.insert(slugRedirects)
        .values({ entity: "service", oldSlug, entityId: service.id })
        .onConflictDoUpdate({
          target: [slugRedirects.entity, slugRedirects.oldSlug],
          set: { entityId: service.id },
        })
        .run();
    });
    console.log(`ok    service "${oldSlug}" → "${next.slug}"`);
    renamed += 1;
  }

  console.log(`\nDone: ${renamed} records cleaned.`);
}

try {
  main();
} catch (error) {
  console.error(error);
  process.exitCode = 1;
} finally {
  closeDb();
}
