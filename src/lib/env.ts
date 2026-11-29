import { z } from "zod";

const EnvSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  APP_URL: z
    .string()
    .default("http://localhost:3000")
    .refine((value) => /^https?:\/\//.test(value), "APP_URL must start with http:// or https://"),
  /** Pooled PostgreSQL URL (Neon `-pooler` host or equivalent) for runtime traffic. */
  DATABASE_URL: z.string().min(1),
  /** Optional direct URL for schema migrations and drizzle-kit studio. */
  DATABASE_URL_UNPOOLED: z.string().optional(),

  MEDIA_STORAGE: z.enum(["local", "s3"]).default("local"),
  MEDIA_LOCAL_DIR: z.string().min(1).default("./data/media"),

  S3_ENDPOINT: z.string().optional(),
  S3_REGION: z.string().optional(),
  S3_BUCKET: z.string().optional(),
  S3_ACCESS_KEY_ID: z.string().optional(),
  S3_SECRET_ACCESS_KEY: z.string().optional(),
  S3_PUBLIC_BASE_URL: z.string().optional(),
  S3_FORCE_PATH_STYLE: z
    .string()
    .optional()
    .transform((value) => value === "true" || value === "1"),
});

export type Env = {
  nodeEnv: "development" | "test" | "production";
  isProduction: boolean;
  /** Canonical site origin, no trailing slash. */
  appUrl: string;
  databaseUrl: string;
  databaseUrlUnpooled?: string;
  mediaStorage: "local" | "s3";
  mediaLocalDir: string;
  s3: {
    endpoint: string;
    region: string;
    bucket: string;
    accessKeyId: string;
    secretAccessKey: string;
    publicBaseUrl?: string;
    forcePathStyle: boolean;
  } | null;
};

let cached: Env | undefined;

/**
 * Reads and validates `process.env` on first use rather than at import
 * time, so merely importing the module (e.g. during `next build`) can
 * never throw. Secrets stay on the server: nothing here is prefixed
 * with NEXT_PUBLIC_ or passed to client components.
 */
export function getEnv(): Env {
  if (cached) return cached;

  const parsed = EnvSchema.safeParse(process.env);
  if (!parsed.success) {
    const details = parsed.error.issues
      .map((issue) => `${issue.path.join(".") || "env"}: ${issue.message}`)
      .join("; ");
    throw new Error(`Invalid environment configuration — ${details}`);
  }
  const env = parsed.data;

  let s3: Env["s3"] = null;
  if (env.MEDIA_STORAGE === "s3") {
    const required = [
      "S3_ENDPOINT",
      "S3_REGION",
      "S3_BUCKET",
      "S3_ACCESS_KEY_ID",
      "S3_SECRET_ACCESS_KEY",
    ] as const;
    const missing = required.filter((key) => !env[key]);
    if (missing.length > 0) {
      throw new Error(
        `MEDIA_STORAGE is "s3" but these variables are missing: ${missing.join(", ")}`,
      );
    }
    s3 = {
      endpoint: z.string().parse(env.S3_ENDPOINT).replace(/\/+$/, ""),
      region: z.string().parse(env.S3_REGION),
      bucket: z.string().parse(env.S3_BUCKET),
      accessKeyId: z.string().parse(env.S3_ACCESS_KEY_ID),
      secretAccessKey: z.string().parse(env.S3_SECRET_ACCESS_KEY),
      publicBaseUrl: env.S3_PUBLIC_BASE_URL?.replace(/\/+$/, ""),
      forcePathStyle: env.S3_FORCE_PATH_STYLE,
    };
  }

  cached = {
    nodeEnv: env.NODE_ENV,
    isProduction: env.NODE_ENV === "production",
    appUrl: env.APP_URL.replace(/\/+$/, ""),
    databaseUrl: env.DATABASE_URL,
    ...(env.DATABASE_URL_UNPOOLED ? { databaseUrlUnpooled: env.DATABASE_URL_UNPOOLED } : {}),
    mediaStorage: env.MEDIA_STORAGE,
    mediaLocalDir: env.MEDIA_LOCAL_DIR,
    s3,
  };
  return cached;
}

/** Test hook: forces the next `getEnv()` call to re-read `process.env`. */
export function resetEnvCache(): void {
  cached = undefined;
}
