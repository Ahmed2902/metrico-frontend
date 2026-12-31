import type { MetadataRoute } from "next";
import { SEARCH_SLUGS } from "@/modules/marketing-site/search-pages.copy";
import { getSiteUrl } from "@/modules/marketing-site/seo";

// The public site is one page with anchored sections, the free calculators and guides, and the legal and trust
// pages. Section anchors are not separate URLs, so they are not listed.
const routes = [
  "", "/profit-calculator", ...SEARCH_SLUGS.map((slug) => `/${slug}`),
  "/privacy", "/terms", "/cookies", "/refund-policy", "/security", "/responsible-disclosure", "/accessibility",
  "/data-processing", "/subprocessors", "/data-deletion", "/contact",
];
const isTool = (path: string) => path === "/profit-calculator" || SEARCH_SLUGS.some((slug) => path === `/${slug}`);

export default function sitemap(): MetadataRoute.Sitemap {
  const base = getSiteUrl();
  return routes.map((path) => ({
    url: `${base}${path}`,
    changeFrequency: path === "" ? "weekly" : "monthly",
    priority: path === "" ? 1 : isTool(path) ? 0.8 : 0.5,
  }));
}
