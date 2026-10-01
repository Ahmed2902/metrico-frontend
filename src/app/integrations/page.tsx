import { MarketingHub } from "@/modules/marketing-site/MarketingHub";
import { integrationPages } from "@/modules/marketing-site/content";
import { buildPublicMetadata } from "@/modules/marketing-site/seo";

export const metadata = buildPublicMetadata({ title: "Shopify Advertising Integrations", description: "Connect Shopify, Meta Ads, TikTok Ads, and Google Ads to Stride while keeping source, account, currency, and attribution boundaries explicit.", path: "/integrations", keywords: ["Shopify integrations", "Meta Ads Shopify", "TikTok Ads Shopify", "Google Ads Shopify"] });
export default function IntegrationsPage() { return <MarketingHub eyebrow="Integrations" title="Connect the systems behind paid growth." intro="Stride uses a provider-neutral model where evidence is compatible and preserves provider-specific differences where it is not." items={integrationPages.map((page) => ({ ...page, href: `/integrations/${page.slug}` }))} />; }
