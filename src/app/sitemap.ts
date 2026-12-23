import type { MetadataRoute } from "next";
import { connection } from "next/server";
import { getActiveProducts } from "@/lib/data/catalog";
import { absoluteUrl, sitemapEntries } from "@/lib/seo";
import { SITE_URL } from "@/lib/store";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  // Built per request from the (cached) catalogue, so the build needs no database
  // and new products appear without a deploy.
  await connection();
  const products = await getActiveProducts();
  return sitemapEntries(products).map((entry) => ({
    url: absoluteUrl(entry.path, SITE_URL),
    changeFrequency: entry.changeFrequency,
    priority: entry.priority,
  }));
}
