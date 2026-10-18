import { STRIDE_PRICING } from "@/shared/config/pricing";
import { LandingNav } from "@/modules/landing/components/LandingNav";
import { LandingFooter } from "@/modules/landing/components/LandingFooter";
import { PricingSection } from "@/modules/landing/components/PricingSection";
import { buildPublicMetadata } from "@/modules/marketing-site/seo";

export const metadata = buildPublicMetadata({
  title: `Metrico Pricing — ${STRIDE_PRICING.essentials} Essentials · ${STRIDE_PRICING.pro} Pro`,
  description: `Metrico pricing for Shopify automatic Shopify commerce intelligence: Essentials at ${STRIDE_PRICING.essentials} per 30-day billing period, Pro at ${STRIDE_PRICING.pro} per 30-day billing period, and an eligible  ${STRIDE_PRICING.trialDays}-day trial confirmed through Shopify.`,
  path: "/pricing",
  keywords: [
    "Metrico pricing",
    "Shopify analytics pricing",
    "Shopify commerce analytics pricing",
  ],
});

export default function PricingPage() {
  return (
    <main className="min-h-screen bg-[#f7f6f2] text-[#24282d]">
      <LandingNav />
      <PricingSection standalone />
      <LandingFooter />
    </main>
  );
}
