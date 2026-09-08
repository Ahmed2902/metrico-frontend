import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Stride",
    short_name: "Stride",
    description: "Historical commerce and advertising decision intelligence for Shopify brands.",
    start_url: "/",
    display: "standalone",
    background_color: "#0b0b0c",
    theme_color: "#0F3D36",
    icons: [
      { src: "/icon", sizes: "64x64", type: "image/png" },
    ],
  };
}
