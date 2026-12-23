import type { MetadataRoute } from "next";

import { getSiteBaseUrl } from "@/lib/site-url";

/** Robots (B11): index the public marketplace, keep private/admin and
 * API surface out of search indexes. */
export default function robots(): MetadataRoute.Robots {
  const base = getSiteBaseUrl();
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: ["/api/", "/dashboard/", "/checkout"],
    },
    sitemap: `${base}/sitemap.xml`,
    host: base,
  };
}
