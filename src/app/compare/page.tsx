import { MarketingHub } from "@/modules/marketing-site/MarketingHub";
import { comparisonPages, alternativePages } from "@/modules/marketing-site/content";
import { buildPublicMetadata } from "@/modules/marketing-site/seo";

export const metadata = buildPublicMetadata({ title: "Compare Metrico", description: "Compare Metrico's Shopify commerce and paid-media decision model with other ecommerce analytics platforms.", path: "/compare", keywords: ["Shopify analytics comparison", "Triple Whale alternative", "Polar Analytics alternative"] });
export default function ComparePage() {
  const items = [...comparisonPages.map((page) => ({ ...page, href: `/compare/${page.slug}` })), ...alternativePages.map((page) => ({ ...page, href: `/alternatives/${page.slug}` }))];
  return <MarketingHub eyebrow="Compare" title="Compare the decision model, not just the feature checklist." intro="Metrico's comparison pages focus on what Metrico actually does and avoid inventing claims about competitors. Current competitor capabilities and pricing should always be verified on their official sites." items={items} />;
}
