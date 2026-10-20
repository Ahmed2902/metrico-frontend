import { STRIDE_PRICING } from "@/shared/config/pricing";
import type { Metadata } from "next";
import { LandingNav } from "@/modules/landing/components/LandingNav";
import { LandingHero } from "@/modules/landing/components/LandingHero";
import { IntegrationsSection } from "@/modules/landing/components/IntegrationsSection";
import { ValueProps } from "@/modules/landing/components/ValueProps";
import { HowItWorks } from "@/modules/landing/components/HowItWorks";
import { PricingSection } from "@/modules/landing/components/PricingSection";
import { FAQSection } from "@/modules/landing/components/FAQSection";
import { LandingFooter } from "@/modules/landing/components/LandingFooter";
import { LandingAnalytics } from "@/modules/landing/components/LandingAnalytics";
import { absoluteUrl, buildPublicMetadata, DEFAULT_DESCRIPTION, safeJsonLd } from "@/modules/marketing-site/seo";

export const metadata: Metadata = buildPublicMetadata({
  title: "Metrico — Shopify Commerce & Advertising Intelligence",
  description: DEFAULT_DESCRIPTION,
  path: "/",
  keywords: [
    "Shopify advertising analytics",
    "Meta Conversions API",
    "Shopify server-side tracking",
    "Shopify ad intelligence",
    "product ad performance",
    "creative intelligence",
    "campaign intelligence",
    "inventory aware advertising",
  ],
});

const softwareApplicationSchema = {
  "@context": "https://schema.org",
  "@type": "SoftwareApplication",
  name: "Metrico",
  url: absoluteUrl("/"),
  applicationCategory: "BusinessApplication",
  operatingSystem: "Web",
  description: DEFAULT_DESCRIPTION,
  featureList: [
    "Shopify commerce, product, and inventory analysis",
    "Meta Ads and TikTok Ads analysis when supported and connected",
    "Campaign and supported creative analysis",
    "Product-to-ad performance review",
    "Inventory-aware promotion review where supported",
    "Metrico Pixel storefront behavior analysis",
    "Consented server-side shopping events for Meta CAPI and TikTok Events API",
    "Automatic sales-change, availability, refund and discount analysis",
    "Basket associations and weekly business briefs",
    "Saved Meta reporting and verified conversion delivery through Make",
    "Merchant-controlled recommendations",
    "Read-only MCP advisor access",
  ],
  offers: [
    { "@type": "Offer", name: "Essentials", price: STRIDE_PRICING.essentials.slice(1), priceCurrency: "USD", url: absoluteUrl("/pricing") },
    { "@type": "Offer", name: "Pro", price: STRIDE_PRICING.pro.slice(1), priceCurrency: "USD", url: absoluteUrl("/pricing") },
  ],
};

const organizationSchema = {
  "@context": "https://schema.org",
  "@type": "Organization",
  name: "Metrico",
  url: absoluteUrl("/"),
  description: DEFAULT_DESCRIPTION,
};

export default function HomePage() {
  return (
    <main className="public-site w-full max-w-full overflow-x-hidden bg-[#f7f7f5] text-[#111216]">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: safeJsonLd(softwareApplicationSchema) }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: safeJsonLd(organizationSchema) }} />
      <LandingAnalytics />
      <LandingNav />
      <LandingHero />
      <IntegrationsSection />
      <ValueProps />
      <HowItWorks />
      <PricingSection />
      <FAQSection />
      <LandingFooter />
    </main>
  );
}
