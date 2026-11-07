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
    "TikTok Ads reporting with authorized advertisers",
    "Campaign and supported creative analysis",
    "Product-to-ad performance review",
    "Inventory-aware promotion review where supported",
    "Metrico Pixel storefront behavior analysis",
    "Automatic sales-change, availability, refund and discount analysis",
    "Basket associations and weekly business briefs",
    "Eligible TikTok Purchase events through the Events API after setup and consent",
    "Merchant-controlled recommendations",
    "Read-only MCP advisor access",
    "Shopify product-readiness checks and identifiable AI referral reporting",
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
