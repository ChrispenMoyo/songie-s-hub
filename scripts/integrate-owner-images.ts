/**
 * One-off integration CLI for the 11 owner-supplied product photos
 * (development batch 2).
 *
 * Each file is matched to its product/service record by filename — never
 * by directory ordering — and pushed through the normal upload pipeline
 * (sharp → WebP, capped edge) so the storefront serves the same optimised
 * derivatives the admin uploader would have produced. The original PNGs in
 * `data/media/uploads/2026/11` are preserved untouched; only the WebP
 * derivatives are stored and referenced.
 *
 * Images are recorded with `approval_status = "approved"`: this batch is
 * the owner's approved photography.
 *
 * Idempotent: a product/service that already carries images is skipped.
 *
 * Usage: node --env-file-if-exists=.env --import tsx scripts/integrate-owner-images.ts
 */
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { and, eq } from "drizzle-orm";
import { closeDb, getDb } from "../src/lib/db";
import { designServices, productImages, products, serviceImages } from "../src/lib/db/schema";
import { ingestImage } from "../src/lib/server/media";

const SOURCE_DIR = path.resolve("data/media/uploads/2026/11");

type Target = { kind: "product" | "service"; slug: string; sortOrder?: number };

/** Filename → record mapping, verified against the catalogue before running. */
const ASSIGNMENTS: { fileName: string; altText: string; target: Target }[] = [
  {
    fileName: "Amity Noir Luxury Perfume Bottle.png",
    altText: "Amity Noir luxury perfume bottle",
    target: { kind: "product", slug: "amity-noir-eau-de-parfum" }
  },
  {
    fileName: "Amity Rose Body Mist Bottle.png",
    altText: "Amity Rose body mist bottle",
    target: { kind: "product", slug: "amity-rose-body-mist" }
  },
  {
    fileName: "Amity Nourishing Hair Food Jar.png",
    altText: "Amity nourishing hair food jar",
    target: { kind: "product", slug: "amity-hair-food-jar" }
  },
  {
    fileName: "Sparkle Gel Bleach Jug Product Shot.png",
    altText: "Sparkle gel bleach jug",
    target: { kind: "product", slug: "sparkle-gel-bleach" }
  },
  {
    fileName: "Sparkle Lemon Fresh Dishwashing Liquid.png",
    altText: "Sparkle Lemon Fresh dishwashing liquid",
    target: { kind: "product", slug: "sparkle-dishwashing-liquid" }
  },
  {
    fileName: "Sparkle Multi-Surface Cleaner Bottle.png",
    altText: "Sparkle multi-surface cleaner bottle",
    target: { kind: "product", slug: "sparkle-multi-surface-cleaner" }
  },
  {
    fileName: "Premium Speckled Non-Stick Frying Pan.png",
    altText: "Premium speckled non-stick frying pan",
    target: { kind: "product", slug: "non-stick-frying-pan-24cm" }
  },
  {
    fileName: "Stackable Fresh Food Containers Set.png",
    altText: "Stackable fresh food containers set",
    target: { kind: "product", slug: "stackable-food-containers-set-of-3" }
  },
  {
    fileName: "Modern Dark Gray Silicone Utensil Set.png",
    altText: "Modern dark gray silicone utensil set",
    target: { kind: "product", slug: "silicone-utensil-set" }
  },
  {
    fileName: "Invitation & Poster Design Showcase.png",
    altText: "Invitation and poster design showcase",
    target: { kind: "service", slug: "poster-design", sortOrder: 0 },
  },
  {
    fileName: "Modern Flyer Design Showcase.png",
    altText: "Modern flyer design showcase",
    target: { kind: "service", slug: "poster-design", sortOrder: 1 },
  },
];

async function main() {
  const available = new Set(readdirSync(SOURCE_DIR));
  const missing = ASSIGNMENTS.filter((a) => !available.has(a.fileName));
  if (missing.length > 0) {
    throw new Error(`Missing source files: ${missing.map((a) => a.fileName).join(", ")}`);
  }
  // WebP derivatives are pipeline output from earlier runs — only owner
  // supplied sources must all have an assignment.
  const unmatched = [...available].filter(
    (name) => !name.endsWith(".webp") && !ASSIGNMENTS.some((a) => a.fileName === name),
  );
  if (unmatched.length > 0) {
    throw new Error(`Files in the source directory have no assignment: ${unmatched.join(", ")}`);
  }

  const db = getDb();
  let stored = 0;
  let skipped = 0;

  for (const assignment of ASSIGNMENTS) {
    const { target } = assignment;

    if (target.kind === "product") {
      const product = db
        .select({ id: products.id, name: products.name })
        .from(products)
        .where(eq(products.slug, target.slug))
        .get();
      if (!product) throw new Error(`Product not found for slug: ${target.slug}`);

      const existing = db
        .select({ id: productImages.id })
        .from(productImages)
        .where(eq(productImages.productId, product.id))
        .all();
      if (existing.length > 0) {
        console.log(`skip  ${assignment.fileName} — ${product.name} already has images`);
        skipped += 1;
        continue;
      }

      const image = await ingestImage(readFileSync(path.join(SOURCE_DIR, assignment.fileName)), {
        originalFileName: assignment.fileName,
        altText: assignment.altText,
      });
      db.insert(productImages)
        .values({
          productId: product.id,
          mediaId: image.id,
          sortOrder: 0,
          approvalStatus: "approved",
        })
        .run();
      console.log(`ok    ${assignment.fileName} → product "${product.name}" (${image.width}×${image.height})`);
      stored += 1;
    } else {
      const service = db
        .select({ id: designServices.id, name: designServices.name })
        .from(designServices)
        .where(eq(designServices.slug, target.slug))
        .get();
      if (!service) throw new Error(`Service not found for slug: ${target.slug}`);

      // Guard per gallery slot, not per service: one service can carry
      // several images from this batch (each at its own sort order).
      const sortOrder = target.sortOrder ?? 0;
      const slotTaken = db
        .select({ id: serviceImages.id })
        .from(serviceImages)
        .where(and(eq(serviceImages.serviceId, service.id), eq(serviceImages.sortOrder, sortOrder)))
        .get();
      if (slotTaken) {
        console.log(`skip  ${assignment.fileName} — service "${service.name}" slot ${sortOrder} already filled`);
        skipped += 1;
        continue;
      }

      const image = await ingestImage(readFileSync(path.join(SOURCE_DIR, assignment.fileName)), {
        originalFileName: assignment.fileName,
        altText: assignment.altText,
      });
      db.insert(serviceImages)
        .values({
          serviceId: service.id,
          mediaId: image.id,
          sortOrder: target.sortOrder ?? 0,
        })
        .run();
      console.log(`ok    ${assignment.fileName} → service "${service.name}" (${image.width}×${image.height})`);
      stored += 1;
    }
  }

  console.log(`\nDone: ${stored} stored, ${skipped} skipped (already had images).`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => closeDb());
