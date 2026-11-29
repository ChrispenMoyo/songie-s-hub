import type { Db } from "../db";
import { sql } from "drizzle-orm";

/**
 * Product search uses a standalone FTS5 index kept in sync with the
 * `products` table by triggers. It is created here (idempotently) rather
 * than in a Drizzle migration because drizzle-kit cannot model FTS5.
 */
export function ensureSearchSchema(db: Db): void {
  db.run(sql`
    create virtual table if not exists products_fts using fts5(
      name,
      short_description,
      description,
      sku,
      category_name,
      brand,
      tokenize = 'porter unicode61'
    )
  `);

  db.run(sql`
    create trigger if not exists products_fts_insert after insert on products begin
      insert into products_fts(rowid, name, short_description, description, sku, category_name, brand)
      values (
        new.id, new.name, coalesce(new.short_description, ''), coalesce(new.description, ''),
        coalesce(new.sku, ''),
        (select coalesce(c.name, '') from categories c where c.id = new.category_id),
        coalesce(new.brand, '')
      );
    end
  `);

  db.run(sql`
    create trigger if not exists products_fts_update after update on products begin
      delete from products_fts where rowid = old.id;
      insert into products_fts(rowid, name, short_description, description, sku, category_name, brand)
      values (
        new.id, new.name, coalesce(new.short_description, ''), coalesce(new.description, ''),
        coalesce(new.sku, ''),
        (select coalesce(c.name, '') from categories c where c.id = new.category_id),
        coalesce(new.brand, '')
      );
    end
  `);

  db.run(sql`
    create trigger if not exists products_fts_delete after delete on products begin
      delete from products_fts where rowid = old.id;
    end
  `);

  rebuildSearchIndex(db);
}

/**
 * Rebuilds the index when it has drifted (e.g. a restore from backup, or
 * triggers disabled during a bulk import). Cheap enough to run on migrate.
 */
export function rebuildSearchIndex(db: Db): void {
  const counts = db.get<{ products: number; fts: number }>(sql`
    select
      (select count(*) from products) as products,
      (select count(*) from products_fts) as fts
  `);
  if (!counts || counts.products === counts.fts) return;

  db.run(sql`delete from products_fts`);
  db.run(sql`
    insert into products_fts(rowid, name, short_description, description, sku, category_name, brand)
    select
      p.id, p.name, coalesce(p.short_description, ''), coalesce(p.description, ''),
      coalesce(p.sku, ''),
      coalesce(c.name, ''),
      coalesce(p.brand, '')
    from products p
    left join categories c on c.id = p.category_id
  `);
}
