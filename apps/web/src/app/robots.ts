import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/site";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      // Private or per-customer pages.
      disallow: ["/admin", "/manage/", "/booking/", "/book/*/details"],
    },
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}
