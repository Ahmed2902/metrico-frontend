import type { NextConfig } from "next";
import { withSentryConfig } from "@sentry/nextjs/config";
import { apiBaseUrl } from "./src/shared/lib/api-url";

// The public site is a single page with anchored sections. Every page that used
// to live elsewhere sends visitors (and old links) to the matching section.
// `/integrations/complete` is the OAuth return page and must keep working.
const permanent = true;
const publicRedirects = [
  { source: "/pricing", destination: "/#pricing" },
  { source: "/faq", destination: "/#faq" },
  { source: "/demo", destination: "/#demo" },
  { source: "/product/mcp-advisor", destination: "/#mcp" },
  { source: "/product/:path*", destination: "/#product" },
  { source: "/features", destination: "/#product" },
  { source: "/use-cases/:path*", destination: "/#product" },
  { source: "/compare/:path*", destination: "/#product" },
  { source: "/alternatives/:path*", destination: "/#product" },
  { source: "/guides/:path*", destination: "/#product" },
  { source: "/glossary/:path*", destination: "/#product" },
  { source: "/tools/:path*", destination: "/#product" },
  { source: "/for/:path*", destination: "/#product" },
  { source: "/docs/:path*", destination: "/#product" },
  { source: "/integrations", destination: "/#product" },
  { source: "/integrations/:slug((?!complete$)[^/]+)", destination: "/#product" },
  { source: "/about", destination: "/" },
  { source: "/changelog", destination: "/" },
  { source: "/templates/:path*", destination: "/" },
  { source: "/checklists/:path*", destination: "/" },
  { source: "/feed.xml", destination: "/" },
  // The site was also in Arabic for a while; each of those pages goes to the same one in English.
  { source: "/ar", destination: "/" },
  ...["profit-calculator", "break-even-roas-calculator", "refused-parcel-cost-calculator", "reorder-point-calculator", "roas-vs-shopify-sales", "cash-on-delivery-profit"].map((slug) => ({ source: `/ar/${slug}`, destination: `/${slug}` })),
  { source: "/ar/:path*", destination: "/" },
].map((rule) => ({ ...rule, permanent }));

const nextConfig: NextConfig = {
  output: "standalone",
  experimental: { proxyTimeout: 120_000 },
  async redirects() {
    return publicRedirects;
  },
  async rewrites() {
    // Keep authenticated app requests on the document's origin. The destination
    // comes only from deployment configuration, never from a client parameter.
    return [{
      source: "/api/backend/v1/:path*",
      destination: `${apiBaseUrl()}/v1/:path*`,
    }];
  },
};
export default withSentryConfig(nextConfig, {
  silent: true,
  sourcemaps: { disable: true },
  telemetry: false,
});
