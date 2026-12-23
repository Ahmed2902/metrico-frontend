import { SEARCH_PAGES, SEARCH_SLUGS } from "@/modules/marketing-site/search-pages.copy";
import { getSiteUrl } from "@/modules/marketing-site/seo";
import { SHOPIFY_LISTING_URL } from "@/shared/config/shopify";

export function GET() {
  const base = getSiteUrl();
  const lines = [
    "# Metrico",
    "",
    "> Commerce and advertising intelligence for Shopify brands. Metrico connects Shopify commerce truth with Meta, TikTok and Google Ads evidence while preserving source, account, attribution, currency, product-mapping, and data-availability boundaries.",
    "",
    "This llms.txt file is an experimental discovery aid for systems that choose to read the emerging convention. It is not required for Google indexing and does not replace robots.txt, sitemap.xml, structured data, or normal crawlable HTML.",
    "",
    "## Core",
    `- [Home](${base}): product overview, MCP connection, sample-data demo, pricing and FAQ on one page`,
    `- [Product](${base}/#product)`,
    `- [Connect an AI agent over MCP](${base}/#mcp)`,
    `- [Demo with sample data](${base}/#demo)`,
    `- [Pricing](${base}/#pricing)`,
    `- [FAQ](${base}/#faq)`,
    `- [Arabic home page](${base}/ar): for merchants who sell with cash on delivery`,
    `- [Free profit and break-even ROAS calculator](${base}/profit-calculator), also in [Arabic](${base}/ar/profit-calculator)`,
    ...SEARCH_SLUGS.map((slug) => `- [${SEARCH_PAGES[slug].en.short}](${base}/${slug}), also in [Arabic](${base}/ar/${slug})`),
    `- [Install on the Shopify App Store](${SHOPIFY_LISTING_URL})`,
    `- [Security](${base}/security)`,
    `- [Privacy](${base}/privacy)`,
    "",
    "## Source semantics",
    "- Shopify data is treated as commerce-side evidence for store products, orders, revenue, refunds, inventory, and related store facts.",
    "- Advertising-platform outcomes remain provider-attributed unless a page explicitly defines another calculation.",
    "- Amounts reported by a courier or payment gateway are shown as reported.",
    "- First-party storefront observations remain distinct from provider attribution and are not presented as automatic causal proof.",
    "- Missing evidence is not intentionally coerced into factual zero.",
    "- Product-to-ad mappings preserve ambiguity when the evidence does not support a deterministic relationship.",
    "- Metrico decision support is read-only with respect to campaign mutation; recommendations remain merchant-controlled.",
    "",
  ];

  return new Response(lines.join("\n"), {
    headers: {
      "content-type": "text/plain; charset=utf-8",
      "cache-control": "public, max-age=3600, s-maxage=86400",
    },
  });
}
