import type { MetadataRoute } from "next";
import { getSiteUrl } from "@/lib/brand";

export default function sitemap(): MetadataRoute.Sitemap {
  const url = getSiteUrl();
  return url ? [{ url: url.href, changeFrequency: "monthly", priority: 1 }] : [];
}
