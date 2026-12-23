import type { MetadataRoute } from "next";
import { getSiteUrl } from "@/modules/marketing-site/seo";

// The public site is one page with anchored sections, its Arabic version, the free calculator in two languages, and the legal and trust
// pages. Section anchors are not separate URLs, so they are not listed.
const routes = [
  "", "/ar", "/profit-calculator", "/ar/profit-calculator",
  "/privacy", "/terms", "/cookies", "/refund-policy", "/security", "/responsible-disclosure", "/accessibility",
  "/data-processing", "/subprocessors", "/data-deletion", "/contact",
] as const;

export default function sitemap(): MetadataRoute.Sitemap {
  const base = getSiteUrl();
  return routes.map((path) => ({
    url: `${base}${path}`,
    changeFrequency: path === "" ? "weekly" : "monthly",
    priority: path === "" ? 1 : path === "/ar" || path.includes("calculator") ? 0.8 : 0.5,
  }));
}
