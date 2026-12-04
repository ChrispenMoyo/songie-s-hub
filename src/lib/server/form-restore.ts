/**
 * Validation failures redirect back to a form with the submitted values
 * carried as `prev_*` query params (see redirectWithErrors in
 * app/admin/actions.ts). These helpers turn those params back into typed
 * form values so a failed save never discards the admin's typed work.
 *
 * Image fields (`img_*`) and file inputs are deliberately not restored —
 * the gallery section always reloads from the database.
 */
import { parsePriceInput } from "../money";

/** The `prev_*` map for a failed submission, or null on a fresh page load. */
export function prevStringValues(query: Record<string, string | string[] | undefined>): Record<string, string> | null {
  const out: Record<string, string> = {};
  for (const [key, value] of Object.entries(query)) {
    if (key.startsWith("prev_") && typeof value === "string") out[key.slice(5)] = value;
  }
  return Object.keys(out).length > 0 ? out : null;
}

export function prevString(raw: string | undefined, fallback: string): string {
  return raw === undefined ? fallback : raw;
}

export function prevOptionalString(raw: string | undefined, fallback: string | null): string | null {
  if (raw === undefined) return fallback;
  const trimmed = raw.trim();
  return trimmed === "" ? null : trimmed;
}

export function prevInt(raw: string | undefined, fallback: number | null, min: number, max: number): number | null {
  if (raw === undefined) return fallback;
  const n = Number(raw);
  return Number.isInteger(n) && n >= min && n <= max ? n : fallback;
}

export function prevPriceCents(raw: string | undefined, fallback: number | null): number | null {
  if (raw === undefined) return fallback;
  return parsePriceInput(raw);
}

/** Checkbox fields only post "on" when ticked, so absence means unchecked. */
export function prevBool(raw: string | undefined, fallback: boolean): boolean {
  if (raw === undefined) return fallback;
  return raw === "on";
}
