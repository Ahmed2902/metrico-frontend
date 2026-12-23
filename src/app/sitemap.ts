import type { MetadataRoute } from "next";
import { SEARCH_SLUGS } from "@/modules/marketing-site/search-pages.copy";
import { getSiteUrl } from "@/modules/marketing-site/seo";

// The public site is one page with anchored sections, its Arabic version, the free calculator in two languages, and the legal and trust
// pages. Section anchors are not separate URLs, so they are not listed.
const routes = [
  "", "/ar", "/profit-calculator", "/ar/profit-calculator",
  "/privacy", "/terms", "/cookies", "/refund-policy", "/security", "/responsible-disclosure", "/accessibility",
  "/data-processing", "/subprocessors", "/data-deletion", "/contact",
  // Free calculators and guides, each in English and Arabic.
  ...SEARCH_SLUGS.flatMap((slug) => [`/${slug}`, `/ar/${slug}`]),
];
const isTool = (path: string) => path === "/ar" || path.endsWith("/profit-calculator") || SEARCH_SLUGS.some((slug) => path.endsWith(`/${slug}`));

export default function sitemap(): MetadataRoute.Sitemap {
  const base = getSiteUrl();
  return routes.map((path) => ({
    url: `${base}${path}`,
    changeFrequency: path === "" ? "weekly" : "monthly",
    priority: path === "" ? 1 : isTool(path) ? 0.8 : 0.5,
  }));
}
