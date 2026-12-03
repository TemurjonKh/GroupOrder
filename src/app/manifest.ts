import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Bapgo",
    short_name: "Bapgo",
    description: "Pick lunch together.",
    start_url: "/",
    display: "standalone",
    background_color: "#f5f4ee",
    theme_color: "#1747a6",
    icons: [{ src: "/icon.svg", sizes: "any", type: "image/svg+xml", purpose: "any" }],
  };
}
