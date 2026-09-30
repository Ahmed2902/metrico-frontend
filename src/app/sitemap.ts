import type { MetadataRoute } from "next";
import { allCommercialPages } from "@/modules/marketing-site/content";
import { guidePages, glossaryPages } from "@/modules/marketing-site/knowledge";
import { getSiteUrl } from "@/modules/marketing-site/seo";

const staticRoutes = [
  "", "/features", "/integrations", "/use-cases", "/compare", "/guides", "/glossary",
  "/privacy", "/terms", "/cookies", "/security", "/responsible-disclosure",
  "/data-processing", "/subprocessors", "/data-deletion", "/contact",
] as const;

export default function sitemap(): MetadataRoute.Sitemap {
  const base = getSiteUrl();
  const commercial = allCommercialPages.map(({ path }) => path);
  const guides = guidePages.map(({ slug }) => `/guides/${slug}`);
  const glossary = glossaryPages.map(({ slug }) => `/glossary/${slug}`);
  const routes = [...staticRoutes, ...commercial, ...guides, ...glossary];
  return routes.map((path) => ({
    url: `${base}${path}`,
    lastModified: new Date(),
    changeFrequency: path === "" ? "weekly" : path.startsWith("/guides/") ? "monthly" : path.startsWith("/glossary/") ? "monthly" : "monthly",
    priority: path === "" ? 1 : path === "/features" || path === "/integrations" || path === "/use-cases" || path === "/guides" ? 0.9 : path.startsWith("/product/") || path.startsWith("/use-cases/") ? 0.8 : path.startsWith("/guides/") ? 0.75 : path.startsWith("/compare/") || path.startsWith("/alternatives/") ? 0.7 : path.startsWith("/glossary/") ? 0.6 : 0.5,
  }));
}
