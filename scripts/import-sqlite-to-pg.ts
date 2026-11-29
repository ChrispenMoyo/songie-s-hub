/**
 * One-way migration: copies all business records from the authoritative
 * SQLite database (pre-migration backup or the live local file) into the
 * PostgreSQL database, preserving ids, foreign keys, prices, timestamps
 * and JSON documents.
 *
 * Safety:
 *  - Refuses to run when the PostgreSQL target already holds rows (unless
 *    --replace is passed explicitly), so reruns can never create duplicates.
 *  - Runs inside a single transaction: a failure rolls everything back.
 *  - Logs aggregate counts only — never record contents.
 *
 *   pnpm db:import:sqlite -- --sqlite data/backups/<dir>/songies-hub.db
 *   pnpm db:import:sqlite -- --sqlite data/songies-hub.db --replace
 */
import { existsSync } from "node:fs";
import path from "node:path";
import BetterSqlite3 from "better-sqlite3";
import { sql } from "drizzle-orm";
import { closeDb, getMigrationDb } from "../src/lib/db";
import {
  adminSessions,
  adminUsers,
  categories,
  designServices,
  enquiries,
  media,
  productImages,
  productOptionValues,
  productOptions,
  products,
  serviceImages,
  slugRedirects,
  storeSettings,
  subcategories,
} from "../src/lib/db/schema";

/* ── args ─────────────────────────────────────────────────────── */

interface Args {
  sqlitePath: string;
  replace: boolean;
}

function parseArgs(argv: string[]): Args {
  const args: Args = { sqlitePath: "./data/songies-hub.db", replace: false };
  for (let i = 0; i < argv.length; i += 1) {
    if (argv[i] === "--sqlite") args.sqlitePath = argv[++i] ?? args.sqlitePath;
    else if (argv[i] === "--replace") args.replace = true;
    else {
      console.error(`Unknown argument: ${argv[i]}`);
      process.exit(2);
    }
  }
  return args;
}

/* ── row conversion ───────────────────────────────────────────── */

type SqliteRow = Record<string, unknown>;

/** SQLite integer-epoch milliseconds (or null) → Date for timestamptz columns. */
const date = (value: unknown): Date | null =>
  typeof value === "number" ? new Date(value) : null;

const bool = (value: unknown): boolean => value === 1 || value === true;

/** SQLite stores the enquiry JSON snapshots as text; PostgreSQL wants jsonb. */
const json = <T>(value: unknown): T | null => {
  if (value === null || value === undefined) return null;
  if (typeof value === "string") return JSON.parse(value) as T;
  return value as T;
};

const BUSINESS_TABLES = [
  "media",
  "categories",
  "subcategories",
  "design_services",
  "service_images",
  "products",
  "product_options",
  "product_option_values",
  "product_images",
  "admin_users",
  "admin_sessions",
  "enquiries",
  "store_settings",
  "slug_redirects",
] as const;

async function main(): Promise<void> {
  const args = parseArgs(process.argv.slice(2));
  const sqliteFile = path.resolve(args.sqlitePath);
  if (!existsSync(sqliteFile)) {
    throw new Error(`SQLite database not found: ${sqliteFile}`);
  }

  const source = new BetterSqlite3(sqliteFile, { readonly: true, fileMustExist: true });
  const db = getMigrationDb();

  try {
    // 1. Refuse to import into a non-empty target.
    const existing: Record<string, number> = {};
    for (const table of BUSINESS_TABLES) {
      const result = await db.execute<{ n: number }>(sql`select count(*)::int as n from ${sql.identifier(table)}`);
      existing[table] = result[0]?.n ?? 0;
    }
    const totalExisting = Object.values(existing).reduce((sum, n) => sum + n, 0);
    if (totalExisting > 0 && !args.replace) {
      console.error("Target PostgreSQL database already holds records:");
      for (const [table, n] of Object.entries(existing)) console.error(`  ${table}: ${n}`);
      console.error("Refusing to import over existing data. Pass --replace only if you understand this wipes those tables first.");
      process.exitCode = 1;
      return;
    }

    // 2. Read every source table up-front so the transaction stays short.
    const src = <T extends SqliteRow>(table: string): T[] =>
      source.prepare(`select * from "${table}"`).all() as T[];

    const sourceCounts: Record<string, number> = {};
    const rows: Record<string, SqliteRow[]> = {};
    for (const table of BUSINESS_TABLES) {
      rows[table] = src(table);
      sourceCounts[table] = rows[table]!.length;
    }

    console.log(`source ${sqliteFile}`);
    console.log("source counts:", JSON.stringify(sourceCounts));

    // 3. Import in foreign-key-safe order, all-or-nothing.
    await db.transaction(async (tx) => {
      if (args.replace) {
        // Children first: cascades exist, but be explicit.
        for (const table of [...BUSINESS_TABLES].reverse()) {
          await tx.execute(sql`delete from ${sql.identifier(table)}`);
        }
      }

      for (const r of rows.media!) {
        await tx.insert(media).values({
          id: r.id as number,
          storageKey: r.storage_key as string,
          originalFileName: (r.original_file_name as string | null) ?? null,
          mimeType: r.mime_type as string,
          sizeBytes: r.size_bytes as number,
          width: r.width as number,
          height: r.height as number,
          altText: (r.alt_text as string) ?? "",
          createdAt: date(r.created_at) ?? new Date(),
        });
      }

      for (const r of rows.categories!) {
        await tx.insert(categories).values({
          id: r.id as number,
          name: r.name as string,
          slug: r.slug as string,
          kind: r.kind as "products" | "services",
          tagline: (r.tagline as string | null) ?? null,
          description: (r.description as string | null) ?? null,
          imageMediaId: (r.image_media_id as number | null) ?? null,
          sortOrder: r.sort_order as number,
          isActive: bool(r.is_active),
          isSystem: bool(r.is_system),
          createdAt: date(r.created_at) ?? new Date(),
          updatedAt: date(r.updated_at) ?? new Date(),
        });
      }

      for (const r of rows.subcategories!) {
        await tx.insert(subcategories).values({
          id: r.id as number,
          categoryId: r.category_id as number,
          name: r.name as string,
          slug: r.slug as string,
          sortOrder: r.sort_order as number,
          isActive: bool(r.is_active),
        });
      }

      for (const r of rows.design_services!) {
        await tx.insert(designServices).values({
          id: r.id as number,
          name: r.name as string,
          slug: r.slug as string,
          shortDescription: (r.short_description as string | null) ?? null,
          description: (r.description as string | null) ?? null,
          startingPriceCents: (r.starting_price_cents as number | null) ?? null,
          currency: r.currency as string,
          priceLabel: (r.price_label as string | null) ?? null,
          terms: (r.terms as string | null) ?? null,
          isActive: bool(r.is_active),
          sortOrder: r.sort_order as number,
          metaTitle: (r.meta_title as string | null) ?? null,
          metaDescription: (r.meta_description as string | null) ?? null,
          createdAt: date(r.created_at) ?? new Date(),
          updatedAt: date(r.updated_at) ?? new Date(),
        });
      }

      for (const r of rows.service_images!) {
        await tx.insert(serviceImages).values({
          id: r.id as number,
          serviceId: r.service_id as number,
          mediaId: r.media_id as number,
          altText: (r.alt_text as string | null) ?? null,
          sortOrder: r.sort_order as number,
        });
      }

      for (const r of rows.products!) {
        await tx.insert(products).values({
          id: r.id as number,
          name: r.name as string,
          slug: r.slug as string,
          sku: (r.sku as string | null) ?? null,
          shortDescription: (r.short_description as string | null) ?? null,
          description: (r.description as string | null) ?? null,
          categoryId: r.category_id as number,
          subcategoryId: (r.subcategory_id as number | null) ?? null,
          brand: (r.brand as string | null) ?? null,
          priceCents: (r.price_cents as number | null) ?? null,
          currency: r.currency as string,
          compareAtPriceCents: (r.compare_at_price_cents as number | null) ?? null,
          availability: r.availability as "in_stock",
          stockQuantity: (r.stock_quantity as number | null) ?? null,
          isFeatured: bool(r.is_featured),
          isActive: bool(r.is_active),
          sortOrder: r.sort_order as number,
          metaTitle: (r.meta_title as string | null) ?? null,
          metaDescription: (r.meta_description as string | null) ?? null,
          createdAt: date(r.created_at) ?? new Date(),
          updatedAt: date(r.updated_at) ?? new Date(),
        });
      }

      for (const r of rows.product_options!) {
        await tx.insert(productOptions).values({
          id: r.id as number,
          productId: r.product_id as number,
          name: r.name as string,
          sortOrder: r.sort_order as number,
        });
      }

      for (const r of rows.product_option_values!) {
        await tx.insert(productOptionValues).values({
          id: r.id as number,
          optionId: r.option_id as number,
          value: r.value as string,
          priceDeltaCents: r.price_delta_cents as number,
          sku: (r.sku as string | null) ?? null,
          sortOrder: r.sort_order as number,
        });
      }

      for (const r of rows.product_images!) {
        await tx.insert(productImages).values({
          id: r.id as number,
          productId: r.product_id as number,
          mediaId: r.media_id as number,
          altText: (r.alt_text as string | null) ?? null,
          sortOrder: r.sort_order as number,
          approvalStatus: r.approval_status as "approved",
        });
      }

      for (const r of rows.admin_users!) {
        await tx.insert(adminUsers).values({
          id: r.id as number,
          email: r.email as string,
          name: r.name as string,
          passwordHash: r.password_hash as string,
          role: r.role as "owner",
          isActive: bool(r.is_active),
          failedLoginAttempts: r.failed_login_attempts as number,
          lockedUntil: date(r.locked_until),
          lastLoginAt: date(r.last_login_at),
          createdAt: date(r.created_at) ?? new Date(),
          updatedAt: date(r.updated_at) ?? new Date(),
        });
      }

      for (const r of rows.admin_sessions!) {
        await tx.insert(adminSessions).values({
          id: r.id as string,
          userId: r.user_id as number,
          createdAt: date(r.created_at) ?? new Date(),
          expiresAt: date(r.expires_at) ?? new Date(),
          lastSeenAt: date(r.last_seen_at) ?? new Date(),
          userAgent: (r.user_agent as string | null) ?? null,
        });
      }

      for (const r of rows.enquiries!) {
        await tx.insert(enquiries).values({
          id: r.id as number,
          reference: r.reference as string,
          type: r.type as "order",
          status: r.status as "draft",
          serviceId: (r.service_id as number | null) ?? null,
          customerName: (r.customer_name as string | null) ?? null,
          deliveryArea: (r.delivery_area as string | null) ?? null,
          notes: (r.notes as string | null) ?? null,
          itemsJson: json(r.items_json),
          detailsJson: json(r.details_json),
          totalCents: (r.total_cents as number | null) ?? null,
          currency: (r.currency as string | null) ?? null,
          whatsappMessage: r.whatsapp_message as string,
          adminNote: (r.admin_note as string | null) ?? null,
          statusChangedAt: date(r.status_changed_at),
          createdAt: date(r.created_at) ?? new Date(),
          updatedAt: date(r.updated_at) ?? new Date(),
        });
      }

      for (const r of rows.store_settings!) {
        await tx.insert(storeSettings).values({
          key: r.key as string,
          value: r.value as string,
          updatedAt: date(r.updated_at) ?? new Date(),
        });
      }

      for (const r of rows.slug_redirects!) {
        await tx.insert(slugRedirects).values({
          id: r.id as number,
          entity: r.entity as "product",
          oldSlug: r.old_slug as string,
          entityId: r.entity_id as number,
          createdAt: date(r.created_at) ?? new Date(),
        });
      }

      // 4. Advance serial sequences past the imported ids.
      for (const table of BUSINESS_TABLES) {
        if (table === "admin_sessions" || table === "store_settings") continue; // no serial pk
        await tx.execute(sql`
          select setval(pg_get_serial_sequence(${table}, 'id'),
                        coalesce((select max(id) from ${sql.identifier(table)}), 0) + 1, false)
        `);
      }
    });

    // 5. Verify destination counts against the source.
    console.log("import committed. validating…");
    let mismatches = 0;
    for (const table of BUSINESS_TABLES) {
      const result = await db.execute<{ n: number }>(sql`select count(*)::int as n from ${sql.identifier(table)}`);
      const destination = result[0]?.n ?? 0;
      const match = destination === sourceCounts[table];
      if (!match) mismatches += 1;
      console.log(`  ${table}: source ${sourceCounts[table]} → destination ${destination} ${match ? "OK" : "MISMATCH"}`);
    }
    if (mismatches > 0) {
      console.error(`${mismatches} table(s) mismatched — investigate before deploying.`);
      process.exitCode = 1;
      return;
    }
    console.log("all tables match the source.");
  } finally {
    source.close();
  }
}

try {
  await main();
} catch (error) {
  console.error("import failed (transaction rolled back):", error);
  process.exitCode = 1;
} finally {
  await closeDb();
}
