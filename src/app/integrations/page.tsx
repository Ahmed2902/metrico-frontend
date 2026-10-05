import { MarketingHub } from "@/modules/marketing-site/MarketingHub";
import { integrationPages } from "@/modules/marketing-site/content";
import { buildPublicMetadata } from "@/modules/marketing-site/seo";

export const metadata = buildPublicMetadata({
  title: "Shopify Advertising Integrations",
  description: "Connect Shopify with supported Meta Ads, TikTok Ads, and Google Ads capabilities in Metrico.",
  path: "/integrations",
  keywords: ["Shopify integrations", "Meta Ads Shopify", "TikTok Ads Shopify", "Google Ads Shopify"],
});

export default function IntegrationsPage() {
  return <MarketingHub eyebrow="Integrations" title="Connect Shopify with the ad channels you use." intro="Review supported Meta Ads, TikTok Ads, and Google Ads performance beside Shopify commerce context. Channel-specific capabilities stay clear when providers differ." items={integrationPages.map((page) => ({ ...page, href: `/integrations/${page.slug}` }))} />;
}
