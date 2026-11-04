import { calculators } from "@/modules/marketing-site/calculators";
import { allCommercialPages } from "@/modules/marketing-site/content";
import { glossaryEntries } from "@/modules/marketing-site/glossary";
import { guides } from "@/modules/marketing-site/guides";
import { audiencePages, checklistPages, docsPages, templatePages } from "@/modules/marketing-site/resources";
import { getSiteUrl } from "@/modules/marketing-site/seo";

export function GET() {
  const base = getSiteUrl();
  const lines = [
    "# Metrico",
    "",
    "> Commerce and TikTok advertising intelligence for Shopify brands. Metrico connects Shopify commerce truth with TikTok paid-media evidence while preserving source, account, attribution, currency, product-mapping, and data-availability boundaries.",
    "",
    "This llms.txt file is an experimental discovery aid for systems that choose to read the emerging convention. It is not required for Google indexing and does not replace robots.txt, sitemap.xml, structured data, or normal crawlable HTML.",
    "",
    "## Core",
    `- [Home](${base})`,
    `- [Features](${base}/features)`,
    `- [Integrations](${base}/integrations)`,
    `- [Use cases](${base}/use-cases)`,
    `- [Pricing](${base}/pricing)`,
    `- [Free tools](${base}/tools)`,
    `- [Documentation](${base}/docs)`,
    `- [Guides](${base}/guides)`,
    `- [Glossary](${base}/glossary)`,
    `- [Compare](${base}/compare)`,
    `- [Changelog](${base}/changelog)`,
    `- [Security](${base}/security)`,
    `- [Privacy](${base}/privacy)`,
    "",
    "## Product and commercial pages",
    ...allCommercialPages.map((page) => `- [${page.title}](${base}${page.path}): ${page.description}`),
    "",
    "## Free calculators",
    ...calculators.map((item) => `- [${item.title}](${base}/tools/${item.slug}): ${item.description}`),
    "",
    "## Documentation",
    ...docsPages.map((page) => `- [${page.title}](${base}/docs/${page.slug}): ${page.description}`),
    "",
    "## Templates and checklists",
    ...templatePages.map((page) => `- [${page.title}](${base}/templates/${page.slug}): ${page.description}`),
    ...checklistPages.map((page) => `- [${page.title}](${base}/checklists/${page.slug}): ${page.description}`),
    "",
    "## Audiences",
    ...audiencePages.map((page) => `- [${page.title}](${base}/for/${page.slug}): ${page.description}`),
    "",
    "## Guides",
    ...guides.map((guide) => `- [${guide.title}](${base}/guides/${guide.slug}): ${guide.description}`),
    "",
    "## Glossary",
    ...glossaryEntries.map((entry) => `- [${entry.abbreviation ? `${entry.term} (${entry.abbreviation})` : entry.term}](${base}/glossary/${entry.slug}): ${entry.shortDefinition}`),
    "",
    "## AI commerce discovery",
    "- Metrico's AI Discovery report audits synchronized Shopify product information and counts identifiable AI referral sessions and linked Shopify orders.",
    "- It does not measure AI rankings, all mentions, AI search impressions, crawler accessibility or Shopify Catalog eligibility.",
    "- TikTok server-side Purchase delivery depends on merchant setup, eligible matching evidence, consent and provider acceptance.",
    "",
    "## Source semantics",
    "- Shopify data is treated as commerce-side evidence for store products, orders, revenue, refunds, inventory, and related store facts.",
    "- Advertising-platform outcomes remain provider-attributed unless a page explicitly defines another calculation.",
    "- First-party storefront observations remain distinct from provider attribution and are not presented as automatic causal proof.",
    "- Missing evidence is not intentionally coerced into factual zero.",
    "- Product-to-ad mappings preserve ambiguity when the evidence does not support a deterministic relationship.",
    "- Metrico V1 decision support is read-only with respect to campaign mutation; recommendations remain merchant-controlled.",
    "",
  ];

  return new Response(lines.join("\n"), {
    headers: {
      "content-type": "text/plain; charset=utf-8",
      "cache-control": "public, max-age=3600, s-maxage=86400",
    },
  });
}
