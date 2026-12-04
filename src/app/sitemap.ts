import type { MetadataRoute } from "next";

import { SITE_URL as SITE } from "@/lib/site";

/** The pages anyone can open without logging in. */
export default function sitemap(): MetadataRoute.Sitemap {
  return [
    { url: `${SITE}/`, changeFrequency: "weekly", priority: 1 },
    { url: `${SITE}/signup`, changeFrequency: "monthly", priority: 0.6 },
    { url: `${SITE}/login`, changeFrequency: "monthly", priority: 0.4 },
  ];
}
