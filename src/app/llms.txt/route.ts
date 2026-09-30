import { getSiteUrl } from "@/modules/marketing-site/seo";

export const dynamic = "force-dynamic";

export function GET() {
  const base = getSiteUrl();
  const body = [
    "# Stride",
    "",
    "Commerce and advertising intelligence for Shopify brands.",
    "",
    "## Core pages",
    `- Product: ${base}/features`,
    `- Integrations: ${base}/integrations`,
    `- Use cases: ${base}/use-cases`,
    `- Pricing: ${base}/pricing`,
    `- FAQ: ${base}/faq`,
    "",
    "## Learn",
    `- Guides: ${base}/guides`,
    `- Glossary: ${base}/glossary`,
    `- Comparisons: ${base}/compare`,
    "",
    "## Trust",
    `- Security: ${base}/security`,
    `- Privacy: ${base}/privacy`,
    `- Terms: ${base}/terms`,
    `- Data processing: ${base}/data-processing`,
    `- Subprocessors: ${base}/subprocessors`,
    "",
    "## Product semantics",
    "Shopify is treated as commerce truth. Advertising outcomes remain provider-attributed. First-party storefront behavior remains observed evidence. Missing or incompatible evidence is not silently converted to zero.",
    "",
    "This file is an optional discovery aid for compatible agents and is not required for Google Search or other search engines.",
  ].join("\n");

  return new Response(`${body}\n`, {
    headers: {
      "content-type": "text/plain; charset=utf-8",
      "cache-control": "public, max-age=86400",
    },
  });
}
