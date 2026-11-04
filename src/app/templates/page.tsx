import { MarketingHub } from "@/modules/marketing-site/MarketingHub";
import { templatePages } from "@/modules/marketing-site/resources";
import { buildPublicMetadata } from "@/modules/marketing-site/seo";

export const metadata = buildPublicMetadata({ title: "Free Ecommerce Templates", description: "Free Shopify paid-growth templates for ad audits, reporting, creative testing, product profitability, and product-level budget decisions.", path: "/templates", keywords: ["Shopify templates", "TikTok Ads audit template", "ecommerce reporting template"] });

export default function TemplatesPage() {
  return <MarketingHub eyebrow="Free templates" title="Reusable frameworks for better paid-growth decisions." intro="Use these templates to structure audits, reports, creative tests, profitability reviews, and product-level budget conversations before connecting live evidence in Metrico." items={templatePages.map((page) => ({ ...page, href: `/templates/${page.slug}` }))} />;
}
