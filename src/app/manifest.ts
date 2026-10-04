import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Metrico",
    short_name: "Metrico",
    description: "Shopify commerce and advertising intelligence for products, campaigns, creatives, and merchant-controlled recommendations.",
    start_url: "/",
    display: "standalone",
    background_color: "#f7f6f2",
    theme_color: "#24282d",
    icons: [
      { src: "/icon.png", sizes: "1200x1200", type: "image/png" },
    ],
  };
}
