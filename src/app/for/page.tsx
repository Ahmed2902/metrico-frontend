import { MarketingHub } from "@/modules/marketing-site/MarketingHub";
import { audiencePages } from "@/modules/marketing-site/resources";
import { buildPublicMetadata } from "@/modules/marketing-site/seo";

export const metadata = buildPublicMetadata({ title: "Who Metrico Is For", description: "Metrico for Shopify brands, ecommerce founders, performance marketers, and small teams that need product-aware paid-growth intelligence.", path: "/for", keywords: ["Shopify analytics for founders", "ecommerce performance marketing analytics", "Shopify ads intelligence"] });

export default function AudienceHubPage() {
  return <MarketingHub eyebrow="Who Metrico is for" title="Built for teams making paid-growth decisions without a data department." intro="Metrico is designed around the same evidence model, but different roles use it for different questions: founders need focus, marketers need drill-down, and small teams need both without enterprise complexity." items={audiencePages.map((page) => ({ ...page, href: `/for/${page.slug}` }))} />;
}
