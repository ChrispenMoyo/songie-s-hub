import type { FieldErrors } from "./validation/form";

/**
 * An expected, user-presentable failure (validation that only the
 * database can answer, a rule the UI could not express, …). Server
 * actions turn these into inline form messages instead of a 500.
 */
export class AppError extends Error {
  readonly fieldErrors: FieldErrors | undefined;

  constructor(message: string, options?: { fieldErrors?: FieldErrors; cause?: unknown }) {
    super(message, options?.cause !== undefined ? { cause: options.cause } : undefined);
    this.name = "AppError";
    this.fieldErrors = options?.fieldErrors;
  }
}

/**
 * `redirect()` / `notFound()` work by throwing. A generic catch block
 * must let these through, otherwise navigation silently breaks.
 */
export function isNextNavigationError(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "digest" in error &&
    typeof error.digest === "string" &&
    error.digest.startsWith("NEXT_")
  );
}

/** Safe, non-leaky message for displaying an error to a user. */
export function errorMessage(error: unknown, fallback = "Something went wrong. Please try again."): string {
  if (error instanceof AppError) return error.message;
  return fallback;
}
