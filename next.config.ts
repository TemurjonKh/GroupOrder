import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // A separate build folder lets tests run while npm run dev:local is open.
  distDir: process.env.NEXT_DIST_DIR || ".next",
  images: {
    // Vercel's free plan resizes a limited number of images a month. IMAGES_UNOPTIMIZED=1 serves
    // the brands' originals instead, if that limit is reached.
    unoptimized: process.env.IMAGES_UNOPTIMIZED === "1",
    // Brand photos are large, so they are resized on demand. Add a host here for each new brand.
    remotePatterns: [
      { protocol: "https", hostname: "static.bbqorder.co.kr" },
      { protocol: "https", hostname: "mob-prd.burgerking.co.kr" },
      { protocol: "https", hostname: "www.subway.co.kr" },
      { protocol: "https", hostname: "image.istarbucks.co.kr" },
      { protocol: "https", hostname: "img.mega-mgccoffee.com" },
      { protocol: "https", hostname: "paikdabang.com" },
      { protocol: "https", hostname: "www.baskinrobbins.co.kr" },
      { protocol: "https", hostname: "sulbing.com" },
      { protocol: "https", hostname: "www.kyochon.com" },
      { protocol: "https", hostname: "www.theventi.co.kr" },
      { protocol: "https", hostname: "mmthcoffee.com" },
      { protocol: "https", hostname: "www.puradakchicken.com" },
      { protocol: "https", hostname: "storage.googleapis.com", pathname: "/popeyes-homepage.firebasestorage.app/**" },
      { protocol: "https", hostname: "lh3.googleusercontent.com" },
      { protocol: "https", hostname: "momstouch.co.kr" },
      { protocol: "https", hostname: "composecoffee.com" },
      { protocol: "https", hostname: "www.mcdonalds.co.kr" },
      { protocol: "https", hostname: "www.twozzim.com", pathname: "/data/file/menu/**" },
      { protocol: "https", hostname: "udon0410.com", pathname: "/wp-content/uploads/**" },
      // 핵밥's site is hosted on imweb; only its 2026-02-09 menu upload.
      { protocol: "https", hostname: "cdn.imweb.me", pathname: "/thumbnail/20260209/**" },
      // Food-type stickers that no brand photo fits; credited in the README.
    ],
  },
  // npm run share serves through a Cloudflare tunnel; allow its address for form submissions.
  ...(process.env.NEXT_PUBLIC_SHARED === "1" && {
    experimental: { serverActions: { allowedOrigins: ["*.trycloudflare.com"] } },
  }),
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
