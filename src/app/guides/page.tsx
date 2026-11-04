import { GuidesHub } from "@/modules/marketing-site/GuidesHub";
import { buildPublicMetadata } from "@/modules/marketing-site/seo";

export const metadata = buildPublicMetadata({
  title: "Shopify Advertising & Commerce Intelligence Guides",
  description: "Practical guides to Shopify ad analytics, ROAS, MER, paid-media reporting, product profitability, creative analysis, TikTok attribution, AI commerce discovery, and inventory-aware advertising.",
  path: "/guides",
  keywords: ["Shopify analytics guides", "Shopify advertising guides", "ecommerce analytics", "ROAS", "MER"],
});

export default function GuidesPage() {
  return <GuidesHub />;
}
