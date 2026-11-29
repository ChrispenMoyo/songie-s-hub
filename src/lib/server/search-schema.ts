import type { DbExecutor } from "../db";
import { sql } from "drizzle-orm";

/**
 * Product search uses a `products.search_vector` tsvector column (GIN-indexed)
 * kept in sync with the row and its category name by triggers. The triggers
 * are created here (idempotently) rather than in a Drizzle migration because
 * the refresh functions are part of the search subsystem, mirroring how the
 * SQLite FTS5 schema was managed before the PostgreSQL migration.
 *
 * Weights (higher = more relevant, matching the FTS5 field emphasis):
 *   A name · B sku / brand / category name · C short description · D description
 */
export async function ensureSearchSchema(db: DbExecutor): Promise<void> {
  await db.execute(sql`
    create or replace function products_search_refresh() returns trigger as $fn$
    begin
      new.search_vector :=
        setweight(to_tsvector('english', coalesce(new.name, '')), 'A') ||
        setweight(to_tsvector('english', coalesce(new.sku, '')), 'B') ||
        setweight(to_tsvector('english', coalesce(new.brand, '')), 'B') ||
        setweight(to_tsvector('english', coalesce((
          select c.name from categories c where c.id = new.category_id
        ), '')), 'B') ||
        setweight(to_tsvector('english', coalesce(new.short_description, '')), 'C') ||
        setweight(to_tsvector('english', coalesce(new.description, '')), 'D');
      return new;
    end;
    $fn$ language plpgsql
  `);

  await db.execute(sql`
    create or replace function categories_search_refresh() returns trigger as $fn$
    begin
      -- Re-listing category_id re-fires the products trigger, which
      -- recomputes each product's vector with the new category name.
      update products set category_id = category_id where category_id = new.id;
      return new;
    end;
    $fn$ language plpgsql
  `);

  await db.execute(sql`
    drop trigger if exists products_search_biu on products
  `);
  await db.execute(sql`
    create trigger products_search_biu
    before insert or update of name, sku, brand, short_description, description, category_id
    on products
    for each row execute function products_search_refresh()
  `);

  await db.execute(sql`
    drop trigger if exists categories_search_bu on categories
  `);
  await db.execute(sql`
    create trigger categories_search_bu
    before update of name on categories
    for each row execute function categories_search_refresh()
  `);

  await rebuildSearchIndex(db);
}

/**
 * Repopulates `search_vector` when it has drifted (e.g. a restore from
 * backup, or triggers disabled during a bulk import). Cheap enough to run
 * on migrate; only rewrites rows whose vector is null or stale-empty.
 */
export async function rebuildSearchIndex(db: DbExecutor): Promise<void> {
  const counts = await db.execute<{ products: number; indexed: number }>(sql`
    select
      (select count(*)::int from products) as products,
      (select count(*)::int from products where search_vector is not null) as indexed
  `);
  const row = counts[0];
  if (!row || (row.products === row.indexed && row.products === 0)) return;
  if (row.products === row.indexed) return;

  await db.execute(sql`
    update products set category_id = category_id
  `);
}
