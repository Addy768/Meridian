import type { MetadataRoute } from "next";
import cities from "../../public/mock/cities.json";

const SITE = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";

/** Every page plus one entry per charted city (the atlas list is static between retrains). */
export default function sitemap(): MetadataRoute.Sitemap {
  const pages = ["", "/atlas", "/discover", "/compare", "/method"].map((path) => ({
    url: `${SITE}${path}`,
    changeFrequency: "weekly" as const,
    priority: path === "" ? 1 : 0.8,
  }));
  const cityPages = (cities as { slug: string }[]).map((c) => ({
    url: `${SITE}/city/${c.slug}`,
    changeFrequency: "daily" as const,
    priority: 0.6,
  }));
  return [...pages, ...cityPages];
}
