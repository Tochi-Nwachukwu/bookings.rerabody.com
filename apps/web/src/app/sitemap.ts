import type { MetadataRoute } from "next";
import { api } from "@/lib/api";
import { SITE_URL } from "@/lib/site";

// Rebuilt hourly so new or hidden services show up without a redeploy.
export const revalidate = 3600;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const pages: MetadataRoute.Sitemap = [
    { url: `${SITE_URL}/`, changeFrequency: "weekly", priority: 1 },
    { url: `${SITE_URL}/policies`, changeFrequency: "yearly", priority: 0.3 },
  ];
  try {
    const services = await api.services();
    for (const s of services) {
      pages.push({ url: `${SITE_URL}/book/${s.id}`, changeFrequency: "weekly", priority: 0.8 });
    }
  } catch {
    // API unreachable: still serve the static pages.
  }
  return pages;
}
