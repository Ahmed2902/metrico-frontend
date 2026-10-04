import type { MetadataRoute } from "next";
import { calculators } from "@/modules/marketing-site/calculators";
import { allCommercialPages } from "@/modules/marketing-site/content";
import { validateMarketingContent } from "@/modules/marketing-site/content-integrity";
import { glossaryEntries } from "@/modules/marketing-site/glossary";
import { guides } from "@/modules/marketing-site/guides";
import { audiencePages, checklistPages, docsPages, templatePages } from "@/modules/marketing-site/resources";
import { getSiteUrl } from "@/modules/marketing-site/seo";

validateMarketingContent();

const staticRoutes = [
  "", "/demo", "/install", "/features", "/integrations", "/use-cases", "/compare", "/alternatives", "/pricing", "/faq", "/about", "/guides", "/glossary",
  "/tools", "/templates", "/checklists", "/docs", "/for", "/changelog",
  "/privacy", "/terms", "/cookies", "/refund-policy", "/security", "/responsible-disclosure", "/accessibility",
  "/data-processing", "/subprocessors", "/data-deletion", "/contact",
] as const;

export default function sitemap(): MetadataRoute.Sitemap {
  const base = getSiteUrl();
  const commercial = allCommercialPages.map(({ path }) => path);
  const guideRoutes = guides.map((guide) => `/guides/${guide.slug}`);
  const glossaryRoutes = glossaryEntries.map((entry) => `/glossary/${entry.slug}`);
  const toolRoutes = calculators.map((item) => `/tools/${item.slug}`);
  const templateRoutes = templatePages.map((item) => `/templates/${item.slug}`);
  const checklistRoutes = checklistPages.map((item) => `/checklists/${item.slug}`);
  const docsRoutes = docsPages.map((item) => `/docs/${item.slug}`);
  const audienceRoutes = audiencePages.map((item) => `/for/${item.slug}`);
  const routes = [...new Set([...staticRoutes, ...commercial, ...guideRoutes, ...glossaryRoutes, ...toolRoutes, ...templateRoutes, ...checklistRoutes, ...docsRoutes, ...audienceRoutes])];

  return routes.map((path) => ({
    url: `${base}${path}`,
    lastModified: new Date("2026-09-30T00:00:00.000Z"),
    changeFrequency: path === "" || path === "/changelog" ? "weekly" : "monthly",
    priority: path === "" ? 1 : ["/demo", "/features", "/integrations", "/use-cases", "/guides", "/glossary", "/pricing", "/tools"].includes(path) ? 0.9 : path.startsWith("/product/") || path.startsWith("/use-cases/") || path.startsWith("/guides/") || path.startsWith("/tools/") ? 0.8 : path.startsWith("/glossary/") || path.startsWith("/compare/") || path.startsWith("/alternatives/") || path.startsWith("/templates/") || path.startsWith("/checklists/") || path.startsWith("/docs/") || path.startsWith("/for/") ? 0.7 : 0.5,
  }));
}
