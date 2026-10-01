import { STRIDE_PRICING } from "@/shared/config/pricing";
import { LandingNav } from "@/modules/landing/components/LandingNav";
import { LandingFooter } from "@/modules/landing/components/LandingFooter";
import { PricingSection } from "@/modules/landing/components/PricingSection";
import { buildPublicMetadata } from "@/modules/marketing-site/seo";

export const metadata = buildPublicMetadata({
  title: `Stride Pricing — ${STRIDE_PRICING.essentials} Essentials · ${STRIDE_PRICING.pro} Pro`,
  description: `Stride pricing for Shopify commerce and advertising intelligence: Essentials at ${STRIDE_PRICING.essentials}/month, Pro at ${STRIDE_PRICING.pro}/month, and a ${STRIDE_PRICING.trialDays}-day Pro trial.`,
  path: "/pricing",
  keywords: ["Stride pricing", "Shopify analytics pricing", "ecommerce advertising analytics pricing"],
});

export default function PricingPage() {
  return <main className="min-h-screen bg-[#fafaf8] text-[#202124]"><LandingNav /><PricingSection /><LandingFooter /></main>;
}
