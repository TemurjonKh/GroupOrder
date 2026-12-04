// The site's public address, for the sitemap, robots.txt and link previews. Set SITE_URL in Vercel
// once a custom domain (like bapgo.com) is bought and working; until then it is bapgo.vercel.app.
// Vercel's own "production URL" is not used: it picks any domain added to the project, even one
// that does not resolve yet.
export const SITE_URL = (process.env.SITE_URL
  ?? (process.env.VERCEL ? "https://bapgo.vercel.app" : "http://localhost:3000")).replace(/\/$/, "");
