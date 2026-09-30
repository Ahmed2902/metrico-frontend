import { MarketingHub } from "@/modules/marketing-site/MarketingHub";
import { docsPages } from "@/modules/marketing-site/resources";
import { buildPublicMetadata } from "@/modules/marketing-site/seo";

export const metadata = buildPublicMetadata({ title: "Stride Documentation", description: "Public documentation for connecting Shopify, Meta, TikTok, Google Ads, Product × Ads mapping, Stride Pixel, attribution, recommendations, and data freshness.", path: "/docs", keywords: ["Stride documentation", "Shopify ads analytics docs", "Stride Pixel"] });

export default function DocsPage() {
  return <MarketingHub eyebrow="Documentation" title="Understand the source before you trust the conclusion." intro="Public documentation for Stride's commerce, paid-media, Pixel, mapping, attribution, recommendation, and synchronization boundaries." items={docsPages.map((page) => ({ ...page, href: `/docs/${page.slug}` }))} />;
}
