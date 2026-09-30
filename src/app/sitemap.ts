import type { MetadataRoute } from "next";
import { allCommercialPages } from "@/modules/marketing-site/content";
import { validateMarketingContent } from "@/modules/marketing-site/content-integrity";
import { glossaryEntries } from "@/modules/marketing-site/glossary";
import { guides } from "@/modules/marketing-site/guides";
import { getSiteUrl } from "@/modules/marketing-site/seo";

validateMarketingContent();

const staticRoutes = [
  "", "/features", "/integrations", "/use-cases", "/compare", "/alternatives", "/pricing", "/faq", "/about", "/guides", "/glossary",
  "/privacy", "/terms", "/cookies", "/refund-policy", "/security", "/responsible-disclosure", "/accessibility",
  "/data-processing", "/subprocessors", "/data-deletion", "/contact",
] as const;

export default function sitemap(): MetadataRoute.Sitemap {
  const base = getSiteUrl();
  const commercial = allCommercialPages.map(({ path }) => path);
  const guideRoutes = guides.map((guide) => `/guides/${guide.slug}`);
  const glossaryRoutes = glossaryEntries.map((entry) => `/glossary/${entry.slug}`);
  const routes = [...new Set([...staticRoutes, ...commercial, ...guideRoutes, ...glossaryRoutes])];

  return routes.map((path) => ({
    url: `${base}${path}`,
    lastModified: new Date("2026-09-30T00:00:00.000Z"),
    changeFrequency: path === "" ? "weekly" : "monthly",
    priority: path === "" ? 1 : ["/features", "/integrations", "/use-cases", "/guides", "/glossary", "/pricing"].includes(path) ? 0.9 : path.startsWith("/product/") || path.startsWith("/use-cases/") || path.startsWith("/guides/") ? 0.8 : path.startsWith("/glossary/") || path.startsWith("/compare/") || path.startsWith("/alternatives/") ? 0.7 : 0.5,
  }));
}
