import { alternativePages } from "@/modules/marketing-site/content";
import { MarketingHub } from "@/modules/marketing-site/MarketingHub";
import { buildPublicMetadata } from "@/modules/marketing-site/seo";

export const metadata = buildPublicMetadata({
  title: "Ecommerce Analytics Alternatives for Shopify Brands",
  description: "Evaluate focused alternatives when the main requirement is Shopify × paid-media, Product × Ads, creative, campaign, inventory, and recommendation intelligence.",
  path: "/alternatives",
  keywords: ["ecommerce analytics alternatives", "Triple Whale alternatives", "Polar Analytics alternatives", "Northbeam alternatives", "Shopify analytics alternatives"],
});

export default function AlternativesPage() {
  return (
    <MarketingHub
      eyebrow="Alternatives"
      title="Choose an alternative because the job changed—not because the feature list got longer."
      intro="Replacement searches work best when you define the mismatch first. These pages explain where Metrico's Shopify × paid-media operating model differs without claiming that one platform is universally better. Verify current competitor features and pricing with the vendor."
      items={alternativePages.map((page) => ({ ...page, href: `/alternatives/${page.slug}` }))}
    />
  );
}
