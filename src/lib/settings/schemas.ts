import { z } from "zod";
import { DEFAULT_CURRENCY, DEFAULT_WHATSAPP_NUMBER, STORE_NAME } from "../constants";
import { isCurrencyCode } from "../money";

const whatsappNumber = z
  .string()
  .trim()
  .regex(/^\+?[0-9]{8,15}$/, "Use the full international number, e.g. +263772455824")
  .transform((value) => (value.startsWith("+") ? value : `+${value}`));

const optionalUrl = z
  .union([z.literal(""), z.url()])
  .nullish()
  .transform((value) => (value ? value : null));

/** The `store` document. One row in store_settings keyed "store". */
export const StoreSettingsSchema = z.object({
  storeName: z.string().trim().min(1).max(60).default(STORE_NAME),
  tagline: z.string().trim().max(120).default(""),
  shortDescription: z.string().trim().max(300).default(""),
  whatsappNumber: whatsappNumber.default(DEFAULT_WHATSAPP_NUMBER),
  currency: z
    .string()
    .trim()
    .toUpperCase()
    .refine(isCurrencyCode, "Use a 3-letter currency code, e.g. USD")
    .default(DEFAULT_CURRENCY),
  announcement: z
    .object({
      enabled: z.boolean().default(false),
      text: z.string().trim().max(160).default(""),
    })
    .default({ enabled: false, text: "" }),
  contactEmail: z.union([z.literal(""), z.email()]).nullish().transform((v) => v || null),
  facebookUrl: optionalUrl,
  instagramUrl: optionalUrl,
  seo: z
    .object({
      defaultTitle: z.string().trim().max(70).default("Songie's Hub — Shop everyday essentials & custom designs"),
      defaultDescription: z
        .string()
        .trim()
        .max(200)
        .default(
          "Perfumes and beauty products, household cleaning supplies, SHEIN-sourced kitchenware and custom design services — order easily on WhatsApp.",
        ),
    })
    .default({
      defaultTitle: "Songie's Hub — Shop everyday essentials & custom designs",
      defaultDescription:
        "Perfumes and beauty products, household cleaning supplies, SHEIN-sourced kitchenware and custom design services — order easily on WhatsApp.",
    }),
  logoMediaId: z.number().int().positive().nullish().transform((v) => v ?? null),
  faviconMediaId: z.number().int().positive().nullish().transform((v) => v ?? null),
});

export type StoreSettings = z.infer<typeof StoreSettingsSchema>;

export const STORE_SETTINGS_KEY = "store";

export const DEFAULT_STORE_SETTINGS: StoreSettings = StoreSettingsSchema.parse({});

/** The `homepage` document: which sections appear and in what order. */
export const HOMEPAGE_SECTIONS = [
  "hero",
  "category_rail",
  "category_tiles",
  "featured_amity",
  "featured_sparkle",
  "featured_shein",
  "design_services",
  "why_us",
  "how_ordering_works",
  "contact_cta",
] as const;

export const HomepageSettingsSchema = z.object({
  sections: z
    .array(z.enum(HOMEPAGE_SECTIONS))
    .nonempty()
    .default([...HOMEPAGE_SECTIONS]),
  featuredPerCategory: z.number().int().min(2).max(3).default(3),
});

export type HomepageSettings = z.infer<typeof HomepageSettingsSchema>;

export const HOMEPAGE_SETTINGS_KEY = "homepage";

export const DEFAULT_HOMEPAGE_SETTINGS: HomepageSettings = HomepageSettingsSchema.parse({});
