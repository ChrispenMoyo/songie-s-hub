/** Lower-case letters, digits and single hyphens; must start and end alphanumeric. */
export const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export const SLUG_MAX_LENGTH = 80;

/**
 * Turns free text into a URL-safe slug: "Amity Noir Eau de Parfum 50ml"
 * → "amity-noir-eau-de-parfum-50ml". Returns "" when nothing usable remains.
 */
export function slugify(input: string): string {
  return input
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, SLUG_MAX_LENGTH)
    .replace(/-+$/g, "");
}

/**
 * Appends `-2`, `-3`, … until `isTaken` says the slug is free. `isTaken`
 * should also report true for anything that must not be shadowed (other
 * entities, reserved routes).
 */
export async function findAvailableSlug(
  base: string,
  isTaken: (slug: string) => Promise<boolean>,
): Promise<string> {
  const root = base === "" ? "item" : base;
  if (!(await isTaken(root))) return root;
  for (let n = 2; n < 10_000; n += 1) {
    const candidate = `${root}-${n}`;
    if (!(await isTaken(candidate))) return candidate;
  }
  throw new Error(`Could not find a free slug for "${base}"`);
}

/** True when `value` is already a well-formed slug rather than free text. */
export function isSlug(value: string): boolean {
  return value.length <= SLUG_MAX_LENGTH && SLUG_PATTERN.test(value);
}
