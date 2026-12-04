import type { MetadataRoute } from "next";
import { getSiteUrl } from "@/lib/brand";

export default function robots(): MetadataRoute.Robots {
  const url = getSiteUrl();
  return {
    rules: { userAgent: "*", allow: "/$", disallow: "/" },
    ...(url ? { sitemap: new URL("/sitemap.xml", url).href } : {}),
  };
}
