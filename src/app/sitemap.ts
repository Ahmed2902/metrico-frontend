import type { MetadataRoute } from "next";
import { allCommercialPages } from "@/modules/marketing-site/content";
import { getSiteUrl } from "@/modules/marketing-site/seo";

const staticRoutes = [
  "", "/features", "/integrations", "/use-cases", "/compare",
  "/privacy", "/terms", "/cookies", "/security", "/responsible-disclosure",
  "/data-processing", "/subprocessors", "/data-deletion", "/contact",
] as const;

export default function sitemap(): MetadataRoute.Sitemap {
  const base = getSiteUrl();
  const commercial = allCommercialPages.map(({ path }) => path);
  const routes = [...staticRoutes, ...commercial];
  return routes.map((path) => ({
    url: `${base}${path}`,
    lastModified: new Date(),
    changeFrequency: path === "" ? "weekly" : path.startsWith("/product/") || path.startsWith("/integrations/") || path.startsWith("/use-cases/") || path.startsWith("/compare/") || path.startsWith("/alternatives/") ? "monthly" : "monthly",
    priority: path === "" ? 1 : path === "/features" || path === "/integrations" || path === "/use-cases" ? 0.9 : path.startsWith("/product/") || path.startsWith("/use-cases/") ? 0.8 : path.startsWith("/compare/") || path.startsWith("/alternatives/") ? 0.7 : 0.5,
  }));
}
