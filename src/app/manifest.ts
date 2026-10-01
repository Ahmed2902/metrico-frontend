import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Stride",
    short_name: "Stride",
    description: "Shopify commerce and advertising intelligence for products, campaigns, creatives, and merchant-controlled recommendations.",
    start_url: "/",
    display: "standalone",
    background_color: "#fafaf8",
    theme_color: "#202124",
    icons: [
      { src: "/icon", sizes: "64x64", type: "image/png" },
    ],
  };
}
