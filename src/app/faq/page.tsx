import { FAQSection } from "@/modules/landing/components/FAQSection";
import { LandingFooter } from "@/modules/landing/components/LandingFooter";
import { LandingNav } from "@/modules/landing/components/LandingNav";
import { buildPublicMetadata } from "@/modules/marketing-site/seo";

export const metadata = buildPublicMetadata({
  title: "Stride FAQ",
  description: "Answers about Stride data sources, provider attribution, Shopify truth, product mappings, inventory-aware recommendations, automation boundaries, and supported integrations.",
  path: "/faq",
  keywords: ["Stride FAQ", "Shopify analytics FAQ", "advertising intelligence FAQ"],
});

export default function FaqPage() {
  return <main className="min-h-screen bg-[#09090b] text-white"><LandingNav /><section className="mx-auto max-w-[1180px] px-6 pt-20 md:pt-28 lg:px-9"><span className="text-xs font-semibold uppercase tracking-[0.14em] text-zinc-500">FAQ</span><h1 className="mt-5 max-w-5xl text-5xl font-bold tracking-[-0.055em] sm:text-6xl md:text-7xl">What merchants should know before connecting data.</h1><p className="mt-6 max-w-3xl text-lg leading-8 text-zinc-400">Source boundaries, attribution semantics, product mappings, inventory evidence, provider support, and merchant control—answered directly.</p></section><FAQSection /><LandingFooter /></main>;
}
