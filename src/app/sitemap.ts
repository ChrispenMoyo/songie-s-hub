import type { MetadataRoute } from "next";
import { getEnv } from "@/lib/env";
import { listActiveProductCategories } from "@/lib/server/catalogue-queries";
import { listActiveServices } from "@/lib/server/services";
import { getDb } from "@/lib/db";
import { products } from "@/lib/db/schema";
import { eq } from "drizzle-orm";

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const { appUrl } = getEnv();
  const now = new Date();

  const staticPages: MetadataRoute.Sitemap = [
    { url: `${appUrl}/`, lastModified: now, changeFrequency: "daily", priority: 1 },
    { url: `${appUrl}/shop`, lastModified: now, changeFrequency: "daily", priority: 0.9 },
    { url: `${appUrl}/design-services`, lastModified: now, changeFrequency: "weekly", priority: 0.8 },
    { url: `${appUrl}/about`, lastModified: now, changeFrequency: "monthly", priority: 0.4 },
    { url: `${appUrl}/contact`, lastModified: now, changeFrequency: "monthly", priority: 0.5 },
    { url: `${appUrl}/faq`, lastModified: now, changeFrequency: "monthly", priority: 0.4 },
    { url: `${appUrl}/privacy`, lastModified: now, changeFrequency: "yearly", priority: 0.2 },
    { url: `${appUrl}/terms`, lastModified: now, changeFrequency: "yearly", priority: 0.2 },
  ];

  const categoryPages: MetadataRoute.Sitemap = (await listActiveProductCategories()).map((category) => ({
    url: `${appUrl}/categories/${category.slug}`,
    lastModified: now,
    changeFrequency: "daily",
    priority: 0.8,
  }));

  const productPages: MetadataRoute.Sitemap = (
    await getDb()
      .select({ slug: products.slug, updatedAt: products.updatedAt })
      .from(products)
      .where(eq(products.isActive, true))
    ).map((row) => ({
      url: `${appUrl}/products/${row.slug}`,
      lastModified: row.updatedAt,
      changeFrequency: "weekly" as const,
      priority: 0.7,
    }));

  const servicePages: MetadataRoute.Sitemap = (await listActiveServices()).map((service) => ({
    url: `${appUrl}/design-services/${service.slug}`,
    lastModified: now,
    changeFrequency: "monthly",
    priority: 0.6,
  }));

  return [...staticPages, ...categoryPages, ...productPages, ...servicePages];
}
