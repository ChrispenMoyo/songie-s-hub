import type { MetadataRoute } from "next";
import { getEnv } from "@/lib/env";

// Rendered at runtime: the environment (APP_URL) is configured on the
// server, not at build time.
export const dynamic = "force-dynamic";

export default function robots(): MetadataRoute.Robots {
  const { appUrl } = getEnv();
  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        disallow: ["/admin", "/admin/", "/cart", "/search", "/media/"],
      },
    ],
    sitemap: `${appUrl}/sitemap.xml`,
  };
}
