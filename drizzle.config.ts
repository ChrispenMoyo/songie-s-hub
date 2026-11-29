import { defineConfig } from "drizzle-kit";

export default defineConfig({
  dialect: "sqlite",
  schema: "./src/lib/db/schema.ts",
  out: "./drizzle",
  dbCredentials: {
    // Only used by `drizzle-kit studio` / `migrate` wrappers. Our own
    // `pnpm db:migrate` script applies the SQL files in ./drizzle.
    url: process.env.DATABASE_PATH ?? "./data/songies-hub.db",
  },
});
