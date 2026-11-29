import type { MetadataRoute } from "next";
import { getEnv } from "@/lib/env";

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
