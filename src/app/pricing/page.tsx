import { LandingFooter } from "@/modules/landing/components/LandingFooter";
import { LandingNav } from "@/modules/landing/components/LandingNav";
import { PricingSection } from "@/modules/landing/components/PricingSection";
import { buildPublicMetadata } from "@/modules/marketing-site/seo";

export const metadata = buildPublicMetadata({
  title: "Stride Pricing",
  description: "Stride pricing for Shopify commerce and advertising intelligence, including the current Essentials and Pro plans and 14-day Pro trial.",
  path: "/pricing",
  keywords: ["Stride pricing", "Shopify analytics pricing", "advertising intelligence pricing"],
});

export default function PricingPage() {
  return <main className="min-h-screen bg-[#09090b] text-white"><LandingNav /><section className="mx-auto max-w-[1180px] px-6 pt-20 md:pt-28 lg:px-9"><span className="text-xs font-semibold uppercase tracking-[0.14em] text-zinc-500">Pricing</span><h1 className="mt-5 max-w-5xl text-5xl font-bold tracking-[-0.055em] sm:text-6xl md:text-7xl">Start with the full workspace. Choose the depth you need after.</h1><p className="mt-6 max-w-3xl text-lg leading-8 text-zinc-400">Use the existing launch plans and trial structure with a dedicated indexable pricing URL for search, sharing, and comparison traffic.</p></section><PricingSection /><LandingFooter /></main>;
}
