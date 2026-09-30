import type { MetadataRoute } from "next";
import { getSiteUrl } from "@/modules/marketing-site/seo";

const routes = [
  "",
  "/privacy",
  "/terms",
  "/cookies",
  "/security",
  "/responsible-disclosure",
  "/data-processing",
  "/subprocessors",
  "/data-deletion",
  "/contact",
] as const;

export default function sitemap(): MetadataRoute.Sitemap {
  const base = getSiteUrl();
  return routes.map((path) => ({
    url: `${base}${path}`,
    lastModified: new Date(),
    changeFrequency: path === "" ? "weekly" : "monthly",
    priority: path === "" ? 1 : path === "/security" || path === "/contact" ? 0.6 : 0.4,
  }));
}
