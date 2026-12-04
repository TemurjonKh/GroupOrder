import type { MetadataRoute } from "next";

import { SITE_URL as SITE } from "@/lib/site";

/** Search engines may read the public pages; everything behind the login is private anyway. */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: "*", allow: ["/$", "/login", "/signup"], disallow: ["/g/", "/api/", "/account", "/groups/"] },
    sitemap: `${SITE}/sitemap.xml`,
  };
}
