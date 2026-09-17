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

const softwareApplicationSchema = {
  "@context": "https://schema.org",
  "@type": "SoftwareApplication",
  name: "Stride",
  applicationCategory: "BusinessApplication",
  operatingSystem: "Web",
  description: "Historical commerce and advertising decision intelligence for Shopify brands: Shopify business truth, Meta paid-media evidence, explainable recommendations, and optional inventory-aware analysis.",
  featureList: [
    "Shopify commerce history and business-truth analytics",
    "Meta campaign, ad-set, ad, and creative intelligence",
    "Product-to-ad mapping with explicit confidence",
    "Deterministic opportunities, risks, and recommendations",
    "Optional trusted inventory intelligence",
    "Data-quality, freshness, and provenance controls",
    "Read-only recommendations by default",
  ],
  offers: [
    { "@type": "Offer", name: "Essentials", price: "49", priceCurrency: "USD" },
    { "@type": "Offer", name: "Pro", price: "99", priceCurrency: "USD" },
  ],
};

export default function HomePage() {
  return (
    <main className="landing-shell nl-landing">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(softwareApplicationSchema).replace(/</g, "\\u003c") }} />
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
