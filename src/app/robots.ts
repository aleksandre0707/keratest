import type { MetadataRoute } from "next";
import { absoluteUrl, isIndexable, PRIVATE_PATHS } from "@/lib/seo";
import { SITE_URL } from "@/lib/store";

export default function robots(): MetadataRoute.Robots {
  // Previews, staging and local copies must not be indexed at all.
  if (!isIndexable(process.env)) return { rules: { userAgent: "*", disallow: "/" } };
  return {
    rules: { userAgent: "*", allow: "/", disallow: [...PRIVATE_PATHS] },
    sitemap: absoluteUrl("/sitemap.xml", SITE_URL),
    host: SITE_URL,
  };
}
