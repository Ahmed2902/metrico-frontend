import type { MetadataRoute } from "next";
import { commercialPages } from "@/modules/marketing-site/content";
import { getSiteUrl } from "@/modules/marketing-site/seo";

const legalRoutes = [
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

function priorityFor(path: string) {
  if (path === "") return 1;
  if (["/features", "/pricing", "/integrations", "/use-cases"].includes(path)) return 0.9;
  if (path.startsWith("/product/") || path.startsWith("/integrations/") || path.startsWith("/use-cases/")) return 0.8;
  if (path.startsWith("/compare/") || path.startsWith("/alternatives/")) return 0.7;
  if (["/compare", "/alternatives", "/faq", "/about"].includes(path)) return 0.7;
  return 0.4;
}

export default function sitemap(): MetadataRoute.Sitemap {
  const base = getSiteUrl();
  const commercialRoutes = commercialPages.map((page) => `/${page.path}`);
  const routes = [...legalRoutes, ...commercialRoutes];

  return routes.map((path) => ({
    url: `${base}${path}`,
    lastModified: new Date("2026-09-30T00:00:00.000Z"),
    changeFrequency: path === "" ? "weekly" : path.startsWith("/compare/") || path.startsWith("/alternatives/") ? "monthly" : "weekly",
    priority: priorityFor(path),
  }));
}
