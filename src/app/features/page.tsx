import { MarketingHub } from "@/modules/marketing-site/MarketingHub";
import { productPages, useCasePages } from "@/modules/marketing-site/content";
import { buildPublicMetadata } from "@/modules/marketing-site/seo";

export const metadata = buildPublicMetadata({
  title: "Shopify Advertising Intelligence Features",
  description: "Explore Metrico product intelligence for campaigns, creatives, products, inventory-aware advertising, and Shopify paid-growth decisions.",
  path: "/features",
  keywords: ["Shopify analytics", "ad intelligence", "product analytics", "creative intelligence"],
});

export default function FeaturesPage() {
  const items = [
    ...productPages.map((page) => ({ ...page, href: `/product/${page.slug}` })),
    ...useCasePages.slice(0, 4).map((page) => ({ ...page, href: `/use-cases/${page.slug}` })),
  ];
  return <MarketingHub eyebrow="Product" title="Intelligence built around Shopify decisions." intro="Metrico connects store truth with paid-media evidence so merchants can investigate products, campaigns, creatives, inventory pressure, and growth decisions without flattening every source into one number." items={items} />;
}
