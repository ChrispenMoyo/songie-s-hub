import { drizzle, type PostgresJsDatabase } from "drizzle-orm/postgres-js";
import type { PgTransaction } from "drizzle-orm/pg-core";
import type { PostgresJsQueryResultHKT } from "drizzle-orm/postgres-js";
import type { ExtractTablesWithRelations } from "drizzle-orm";
import postgres from "postgres";
import { getEnv } from "../env";
import * as schema from "./schema";

export type Db = PostgresJsDatabase<typeof schema>;
/** What a `db.transaction(async (tx) => …)` callback receives. */
export type DbTx = PgTransaction<PostgresJsQueryResultHKT, typeof schema, ExtractTablesWithRelations<typeof schema>>;
/** Any query executor: the database or a transaction handle. */
export type DbExecutor = Db | DbTx;

/**
 * Stored on `globalThis` so Next's dev-server hot reloading reuses one
 * connection pool instead of opening a new one on every recompile.
 */
interface DbStore {
  __songiesHubDb?: Db;
  __songiesHubSql?: postgres.Sql;
}
const globalStore = globalThis as unknown as DbStore;

function createClient(url: string): postgres.Sql {
  return postgres(url, {
    // Required behind transaction-mode poolers (Neon's pooled endpoint /
    // PgBouncer): named prepared statements are per-session.
    prepare: false,
    // Small per-instance ceiling; serverless instances each hold their own
    // pool, so the total is instances × max.
    max: 5,
    idle_timeout: 20,
    max_lifetime: 60 * 15,
    connect_timeout: 10,
    onnotice: () => {},
  });
}

export function getDb(): Db {
  if (globalStore.__songiesHubDb) return globalStore.__songiesHubDb;

  const { databaseUrl } = getEnv();
  const sql = createClient(databaseUrl);

  globalStore.__songiesHubDb = drizzle(sql, { schema });
  globalStore.__songiesHubSql = sql;
  return globalStore.__songiesHubDb;
}

/** The direct (unpooled) URL for migrations, falling back to the pooled one. */
export function getMigrationDb(): Db {
  const { databaseUrlUnpooled, databaseUrl } = getEnv();
  const sql = createClient(databaseUrlUnpooled ?? databaseUrl);
  return drizzle(sql, { schema });
}

/** Closes the connection pool. Only used by CLI scripts and tests. */
export async function closeDb(): Promise<void> {
  const sql = globalStore.__songiesHubSql;
  if (!sql) return;
  delete globalStore.__songiesHubDb;
  delete globalStore.__songiesHubSql;
  await sql.end({ timeout: 5 });
}
