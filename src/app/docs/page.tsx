import { MarketingHub } from "@/modules/marketing-site/MarketingHub";
import { docsPages } from "@/modules/marketing-site/resources";
import { buildPublicMetadata } from "@/modules/marketing-site/seo";

export const metadata = buildPublicMetadata({ title: "Metrico Documentation", description: "Public documentation for connecting Shopify, Meta, TikTok, Product × Ads mapping, Metrico Pixel, attribution, recommendations, and data freshness.", path: "/docs", keywords: ["Metrico documentation", "Shopify ads analytics docs", "Metrico Pixel"] });

export default function DocsPage() {
  return <MarketingHub eyebrow="Documentation" title="Understand the source before you trust the conclusion." intro="Commerce analysis covers sales changes, missing variants, refund pressure, discount dependency, basket associations and weekly briefs automatically. Public documentation for Metrico's commerce, paid-media, Pixel, mapping, attribution, recommendation, and synchronization boundaries." items={docsPages.map((page) => ({ ...page, href: `/docs/${page.slug}` }))} />;
}
