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

function readSetting<T>(key: string, schema: { parse: (value: unknown) => T }, fallback: T): T {
  const row = getDb()
    .select({ value: storeSettings.value })
    .from(storeSettings)
    .where(eq(storeSettings.key, key))
    .get();
  if (!row) return fallback;
  try {
    return schema.parse(JSON.parse(row.value));
  } catch {
    // A corrupt document falls back to defaults rather than breaking the site.
    return fallback;
  }
}

export function getStoreSettings(): StoreSettings {
  return readSetting(STORE_SETTINGS_KEY, StoreSettingsSchema, DEFAULT_STORE_SETTINGS);
}

export function getHomepageSettings(): HomepageSettings {
  return readSetting(HOMEPAGE_SETTINGS_KEY, HomepageSettingsSchema, DEFAULT_HOMEPAGE_SETTINGS);
}

export function saveStoreSettings(raw: unknown): StoreSettings {
  const parsed = StoreSettingsSchema.safeParse(raw);
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues) {
      fieldErrors[issue.path.join(".")] ??= issue.message;
    }
    throw new AppError("Please correct the highlighted fields.", { fieldErrors });
  }
  getDb()
    .insert(storeSettings)
    .values({ key: STORE_SETTINGS_KEY, value: JSON.stringify(parsed.data), updatedAt: new Date() })
    .onConflictDoUpdate({
      target: storeSettings.key,
      set: { value: JSON.stringify(parsed.data), updatedAt: new Date() },
    })
    .run();
  return parsed.data;
}

export function saveHomepageSettings(raw: unknown): HomepageSettings {
  const parsed = HomepageSettingsSchema.safeParse(raw);
  if (!parsed.success) {
    throw new AppError("Homepage section order is invalid.");
  }
  getDb()
    .insert(storeSettings)
    .values({
      key: HOMEPAGE_SETTINGS_KEY,
      value: JSON.stringify(parsed.data),
      updatedAt: new Date(),
    })
    .onConflictDoUpdate({
      target: storeSettings.key,
      set: { value: JSON.stringify(parsed.data), updatedAt: new Date() },
    })
    .run();
  return parsed.data;
}
