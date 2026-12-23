import type { MetadataRoute } from "next";

import { getSiteBaseUrl } from "@/lib/site-url";

// Generated per request so newly approved products/sellers appear
// without a redeploy (the API fetch below is the only dynamic part).
export const dynamic = "force-dynamic";

const STATIC_ROUTES = [
  "/",
  "/explore",
  "/become-seller",
  "/login",
  "/register",
  "/cart",
  "/about",
  "/contact",
  "/privacy",
  "/terms",
];

interface SitemapProduct {
  id: string;
  updatedAt?: string;
  seller?: { id: string } | null;
}

/**
 * Sitemap (B11): public static routes plus approved products and their
 * sellers from the S12 public catalog (first 100 by the default recent
 * sort — a deliberate v1 cap; raise only with pagination walks if the
 * catalog grows). API failure degrades to static routes only.
 */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = getSiteBaseUrl();
  const now = new Date();
  const entries: MetadataRoute.Sitemap = STATIC_ROUTES.map((route) => ({
    url: `${base}${route}`,
    lastModified: now,
  }));

  const api = process.env.NEXT_PUBLIC_API_URL?.replace(/\/+$/, "");
  if (api) {
    try {
      const res = await fetch(`${api}/api/products?page=1&pageSize=100`, {
        signal: AbortSignal.timeout(5000),
        cache: "no-store",
      });
      if (res.ok) {
        const json = (await res.json()) as {
          data?: { data?: SitemapProduct[] };
        };
        const products = json.data?.data ?? [];
        const sellerIds = new Set<string>();
        for (const product of products) {
          entries.push({
            url: `${base}/products/${product.id}`,
            lastModified: product.updatedAt
              ? new Date(product.updatedAt)
              : now,
          });
          if (product.seller?.id) sellerIds.add(product.seller.id);
        }
        for (const sellerId of sellerIds) {
          entries.push({ url: `${base}/sellers/${sellerId}`, lastModified: now });
        }
      }
    } catch {
      // API unreachable: serve the static routes only.
    }
  }

  return entries;
}
