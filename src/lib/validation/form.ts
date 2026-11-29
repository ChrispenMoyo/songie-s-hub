import { parsePriceInput } from "../money";

export type FieldErrors = Record<string, string>;

/**
 * Reads HTML form values with their real types. Anything that cannot be
 * parsed is recorded in `errors` under the field name (first problem
 * wins) and yields the field's "empty" value, so the rest of the form
 * is still validated and the user sees every problem at once.
 */
export class FormReader {
  readonly errors: FieldErrors = {};
  private readonly form: FormData;

  constructor(form: FormData) {
    this.form = form;
  }

  text(name: string): string {
    const value = this.form.get(name);
    return typeof value === "string" ? value : "";
  }

  /** Trimmed text, or null when blank. */
  optionalText(name: string): string | null {
    const value = this.text(name).trim();
    return value === "" ? null : value;
  }

  /** Money typed by a person → minor units. Null when blank. */
  price(name: string): number | null {
    const raw = this.text(name).trim();
    if (raw === "") return null;
    const cents = parsePriceInput(raw);
    if (cents === null) {
      this.errors[name] ??= "Enter a valid amount, for example 12.50";
      return null;
    }
    return cents;
  }

  /** Whole number. Null when blank. */
  int(name: string, min = 0, max = Number.MAX_SAFE_INTEGER): number | null {
    const raw = this.text(name).trim();
    if (raw === "") return null;
    if (!/^-?\d+$/.test(raw)) {
      this.errors[name] ??= "Enter a whole number";
      return null;
    }
    const value = Number(raw);
    if (value < min || value > max) {
      this.errors[name] ??= `Enter a number from ${min} to ${max}`;
      return null;
    }
    return value;
  }

  /** A checkbox: checked when the field is present with any truthy value. */
  bool(name: string): boolean {
    const value = this.form.get(name);
    return value === "on" || value === "true" || value === "1";
  }

  /** Every value submitted under a repeated name. */
  list(name: string): string[] {
    return this.form.getAll(name).filter((v): v is string => typeof v === "string");
  }

  /** A JSON-encoded field (complex editors post their state this way). Null when blank. */
  json<T = unknown>(name: string): T | null {
    const raw = this.text(name).trim();
    if (raw === "") return null;
    try {
      return JSON.parse(raw) as T;
    } catch {
      this.errors[name] ??= "This section contains invalid data";
      return null;
    }
  }
}
