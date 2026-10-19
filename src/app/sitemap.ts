import type { MetadataRoute } from "next";
import { allCommercialPages } from "@/modules/marketing-site/content";
import { getSiteUrl } from "@/modules/marketing-site/seo";
export default function sitemap(): MetadataRoute.Sitemap {
  const routes = [
    "",
    "/features",
    "/integrations",
    "/use-cases",
    "/pricing",
    "/faq",
    "/docs",
    "/install",
    "/demo",
    "/privacy",
    "/terms",
    "/cookies",
    "/refund-policy",
    "/security",
    "/responsible-disclosure",
    "/accessibility",
    "/data-processing",
    "/subprocessors",
    "/data-deletion",
    "/contact",
    ...allCommercialPages.map((p) => p.path),
  ];
  return routes.map((path) => ({
    url: `${getSiteUrl()}${path}`,
    changeFrequency: "monthly",
    priority: path === "" ? 1 : 0.7,
  }));
}
