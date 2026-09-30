import { allCommercialPages } from "@/modules/marketing-site/content";
import { glossaryEntries } from "@/modules/marketing-site/glossary";
import { guides } from "@/modules/marketing-site/guides";
import { getSiteUrl } from "@/modules/marketing-site/seo";

export function GET() {
  const base = getSiteUrl();
  const lines = [
    "# Stride",
    "",
    "> Commerce and advertising intelligence for Shopify brands. Stride connects Shopify commerce truth with supported paid-media evidence while preserving source, account, attribution, currency, product-mapping, and data-availability boundaries.",
    "",
    "This llms.txt file is an experimental discovery aid for systems that choose to read the emerging convention. It is not required for Google indexing and does not replace robots.txt, sitemap.xml, structured data, or normal crawlable HTML.",
    "",
    "## Core",
    `- [Home](${base})`,
    `- [Features](${base}/features)`,
    `- [Integrations](${base}/integrations)`,
    `- [Use cases](${base}/use-cases)`,
    `- [Guides](${base}/guides)`,
    `- [Glossary](${base}/glossary)`,
    `- [Compare](${base}/compare)`,
    `- [Security](${base}/security)`,
    `- [Privacy](${base}/privacy)`,
    "",
    "## Product and commercial pages",
    ...allCommercialPages.map((page) => `- [${page.title}](${base}${page.path}): ${page.description}`),
    "",
    "## Guides",
    ...guides.map((guide) => `- [${guide.title}](${base}/guides/${guide.slug}): ${guide.description}`),
    "",
    "## Glossary",
    ...glossaryEntries.map((entry) => `- [${entry.abbreviation ? `${entry.term} (${entry.abbreviation})` : entry.term}](${base}/glossary/${entry.slug}): ${entry.shortDefinition}`),
    "",
    "## Source semantics",
    "- Shopify data is treated as commerce-side evidence for store products, orders, revenue, refunds, inventory, and related store facts.",
    "- Advertising-platform outcomes remain provider-attributed unless a page explicitly defines another calculation.",
    "- First-party storefront observations remain distinct from provider attribution and are not presented as automatic causal proof.",
    "- Missing evidence is not intentionally coerced into factual zero.",
    "- Product-to-ad mappings preserve ambiguity when the evidence does not support a deterministic relationship.",
    "",
  ];

  return new Response(lines.join("\n"), {
    headers: {
      "content-type": "text/plain; charset=utf-8",
      "cache-control": "public, max-age=3600, s-maxage=86400",
    },
  });
}
