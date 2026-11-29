import { eq } from "drizzle-orm";
import { getDb } from "../db";
import { storeSettings } from "../db/schema";
import { AppError } from "../errors";
import {
  DEFAULT_HOMEPAGE_SETTINGS,
  DEFAULT_STORE_SETTINGS,
  HOMEPAGE_SETTINGS_KEY,
  HomepageSettingsSchema,
  STORE_SETTINGS_KEY,
  StoreSettingsSchema,
  type HomepageSettings,
  type StoreSettings,
} from "../settings/schemas";

async function readSetting<T>(key: string, schema: { parse: (value: unknown) => T }, fallback: T): Promise<T> {
  const rows = await getDb()
    .select({ value: storeSettings.value })
    .from(storeSettings)
    .where(eq(storeSettings.key, key));
  const row = rows[0];
  if (!row) return fallback;
  try {
    return schema.parse(JSON.parse(row.value));
  } catch {
    // A corrupt document falls back to defaults rather than breaking the site.
    return fallback;
  }
}

export function getStoreSettings(): Promise<StoreSettings> {
  return readSetting(STORE_SETTINGS_KEY, StoreSettingsSchema, DEFAULT_STORE_SETTINGS);
}

export function getHomepageSettings(): Promise<HomepageSettings> {
  return readSetting(HOMEPAGE_SETTINGS_KEY, HomepageSettingsSchema, DEFAULT_HOMEPAGE_SETTINGS);
}

export async function saveStoreSettings(raw: unknown): Promise<StoreSettings> {
  const parsed = StoreSettingsSchema.safeParse(raw);
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues) {
      fieldErrors[issue.path.join(".")] ??= issue.message;
    }
    throw new AppError("Please correct the highlighted fields.", { fieldErrors });
  }
  await getDb()
    .insert(storeSettings)
    .values({ key: STORE_SETTINGS_KEY, value: JSON.stringify(parsed.data), updatedAt: new Date() })
    .onConflictDoUpdate({
      target: storeSettings.key,
      set: { value: JSON.stringify(parsed.data), updatedAt: new Date() },
    });
  return parsed.data;
}

export async function saveHomepageSettings(raw: unknown): Promise<HomepageSettings> {
  const parsed = HomepageSettingsSchema.safeParse(raw);
  if (!parsed.success) {
    throw new AppError("Homepage section order is invalid.");
  }
  await getDb()
    .insert(storeSettings)
    .values({
      key: HOMEPAGE_SETTINGS_KEY,
      value: JSON.stringify(parsed.data),
      updatedAt: new Date(),
    })
    .onConflictDoUpdate({
      target: storeSettings.key,
      set: { value: JSON.stringify(parsed.data), updatedAt: new Date() },
    });
  return parsed.data;
}
