import { MarketingHub } from "@/modules/marketing-site/MarketingHub";
import { checklistPages } from "@/modules/marketing-site/resources";
import { buildPublicMetadata } from "@/modules/marketing-site/seo";

export const metadata = buildPublicMetadata({ title: "Shopify Marketing Checklists", description: "Practical Shopify checklists for first-party pixel setup, TikTok Ads validation and eligible Purchase event setup.", path: "/checklists", keywords: ["Shopify checklist", "TikTok event tracking checklist", "TikTok Ads Shopify checklist"] });

export default function ChecklistsPage() {
  return <MarketingHub eyebrow="Checklists" title="Validate the evidence before trusting the dashboard." intro="Use these checklists to verify provider scope, first-party tracking, mappings, conversion semantics, and Shopify context before a metric becomes a decision." items={checklistPages.map((page) => ({ ...page, href: `/checklists/${page.slug}` }))} />;
}
