import { MarketingHub } from "@/modules/marketing-site/MarketingHub";
import { useCasePages } from "@/modules/marketing-site/content";
import { buildPublicMetadata } from "@/modules/marketing-site/seo";

export const metadata = buildPublicMetadata({ title: "Metrico Use Cases", description: "Explore Shopify paid-growth use cases for reducing waste, finding stronger products and creatives, inventory-aware spend, product profitability, and multi-channel analytics.", path: "/use-cases" });
export default function UseCasesPage() { return <MarketingHub eyebrow="Use cases" title="Start with the decision you need to make." intro="Each use case explains what evidence Metrico can bring together, what remains source-specific, and where missing data should stop a calculation rather than be guessed." items={useCasePages.map((page) => ({ ...page, href: `/use-cases/${page.slug}` }))} />; }
