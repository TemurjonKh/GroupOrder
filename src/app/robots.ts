import type { MetadataRoute } from "next";

const SITE = process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : "http://localhost:3000";

/** Search engines may read the public pages; everything behind the login is private anyway. */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: "*", allow: ["/$", "/login", "/signup"], disallow: ["/g/", "/api/", "/account", "/groups/"] },
    sitemap: `${SITE}/sitemap.xml`,
  };
}
