import type { MetadataRoute } from "next";
import { allCommercialPages } from "@/modules/marketing-site/content";
import { guides } from "@/modules/marketing-site/guides";
import { getSiteUrl } from "@/modules/marketing-site/seo";

const staticRoutes = [
  "", "/features", "/integrations", "/use-cases", "/compare", "/guides",
  "/privacy", "/terms", "/cookies", "/security", "/responsible-disclosure",
  "/data-processing", "/subprocessors", "/data-deletion", "/contact",
] as const;

export default function sitemap(): MetadataRoute.Sitemap {
  const base = getSiteUrl();
  const commercial = allCommercialPages.map(({ path }) => path);
  const guideRoutes = guides.map((guide) => `/guides/${guide.slug}`);
  const routes = [...staticRoutes, ...commercial, ...guideRoutes];

  return routes.map((path) => ({
    url: `${base}${path}`,
    lastModified: new Date("2026-09-30T00:00:00.000Z"),
    changeFrequency: path === "" ? "weekly" : path.startsWith("/guides/") ? "monthly" : "monthly",
    priority: path === "" ? 1 : ["/features", "/integrations", "/use-cases", "/guides"].includes(path) ? 0.9 : path.startsWith("/product/") || path.startsWith("/use-cases/") || path.startsWith("/guides/") ? 0.8 : path.startsWith("/compare/") || path.startsWith("/alternatives/") ? 0.7 : 0.5,
  }));
}
