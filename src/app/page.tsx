import { STRIDE_PRICING } from "@/shared/config/pricing";
import type { Metadata } from "next";
import { LandingNav } from "@/modules/landing/components/LandingNav";
import { LandingHero } from "@/modules/landing/components/LandingHero";
import { PlatformProofBar } from "@/modules/landing/components/PlatformProofBar";
import { InteractiveProductDemo } from "@/modules/landing/components/InteractiveProductDemo";
import { AIIntelligenceSection } from "@/modules/landing/components/AIIntelligenceSection";
import { ValueProps } from "@/modules/landing/components/ValueProps";
import { CampaignIntelligence } from "@/modules/landing/components/CampaignIntelligence";
import { CreativeIntelligence } from "@/modules/landing/components/CreativeIntelligence";
import { ProductShowcase } from "@/modules/landing/components/ProductShowcase";
import { IntegrationsSection } from "@/modules/landing/components/IntegrationsSection";
import { UseCases } from "@/modules/landing/components/UseCases";
import { PricingSection } from "@/modules/landing/components/PricingSection";
import { TrustSection } from "@/modules/landing/components/TrustSection";
import { FAQSection } from "@/modules/landing/components/FAQSection";
import { LandingFooter } from "@/modules/landing/components/LandingFooter";
import { LandingAnalytics } from "@/modules/landing/components/LandingAnalytics";
import { absoluteUrl, buildPublicMetadata, DEFAULT_DESCRIPTION, safeJsonLd } from "@/modules/marketing-site/seo";

export const metadata: Metadata = buildPublicMetadata({
  title: "Shopify Commerce & Advertising Intelligence",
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
  name: "Stride",
  url: absoluteUrl("/"),
  applicationCategory: "BusinessApplication",
  operatingSystem: "Web",
  description: DEFAULT_DESCRIPTION,
  featureList: [
    "Shopify commerce, product, inventory, and customer analytics",
    "Meta, TikTok, and Google Ads performance analysis when enabled and connected",
    "Product-to-ad performance and mapping analysis",
    "Campaign and supported creative intelligence",
    "Inventory-aware paid-media analysis",
    "Stride Pixel first-party session and funnel analysis",
    "Advanced visitor journeys and attribution paths on Pro",
    "Shopify-backed server-side purchase conversion delivery to configured supported providers",
    "Read-only MCP advisor access",
    "Merchant-controlled deterministic recommendations",
  ],
  offers: [
    { "@type": "Offer", name: "Essentials", price: STRIDE_PRICING.essentials.slice(1), priceCurrency: "USD", url: absoluteUrl("/pricing") },
    { "@type": "Offer", name: "Pro", price: STRIDE_PRICING.pro.slice(1), priceCurrency: "USD", url: absoluteUrl("/pricing") },
  ],
};

const organizationSchema = {
  "@context": "https://schema.org",
  "@type": "Organization",
  name: "Stride",
  url: absoluteUrl("/"),
  description: DEFAULT_DESCRIPTION,
};

export default function HomePage() {
  return (
    <main className="landing-shell nl-landing">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: safeJsonLd(softwareApplicationSchema) }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: safeJsonLd(organizationSchema) }} />
      <LandingAnalytics />
      <LandingNav />
      <LandingHero />
      <PlatformProofBar />
      <InteractiveProductDemo />
      <AIIntelligenceSection />
      <ValueProps />
      <CampaignIntelligence />
      <CreativeIntelligence />
      <ProductShowcase />
      <IntegrationsSection />
      <UseCases />
      <PricingSection />
      <TrustSection />
      <FAQSection />
      <LandingFooter />
    </main>
  );
}
