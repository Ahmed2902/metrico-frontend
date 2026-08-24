import { LandingNav } from "@/modules/landing/components/LandingNav";
import { LandingHero } from "@/modules/landing/components/LandingHero";
import { PlatformProofBar } from "@/modules/landing/components/PlatformProofBar";
import { AIIntelligenceSection } from "@/modules/landing/components/AIIntelligenceSection";
import { ValueProps } from "@/modules/landing/components/ValueProps";
import { CampaignIntelligence } from "@/modules/landing/components/CampaignIntelligence";
import { ForecastStory } from "@/modules/landing/components/ForecastStory";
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
  name: "Northstar",
  applicationCategory: "BusinessApplication",
  operatingSystem: "Web",
  description: "AI commerce intelligence for Shopify brands that understands store, inventory, campaign, and creative data together and recommends what to scale, protect, reduce, refresh, or test.",
  featureList: [
    "AI analysis across Shopify, Meta Ads, and TikTok Ads",
    "Shopify catalog, order, refund, inventory, and location synchronization",
    "Campaign, ad, and creative intelligence",
    "Inventory runway and demand forecasting",
    "Cross-product budget allocation recommendations",
    "Explainable SCALE, HOLD, REDUCE, PAUSE, TEST, and MORE DATA outcomes",
    "Read-only recommendations by default",
  ],
  offers: [
    { "@type": "Offer", name: "Starter", price: "49", priceCurrency: "USD" },
    { "@type": "Offer", name: "Growth", price: "149", priceCurrency: "USD" },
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
      <AIIntelligenceSection />
      <ValueProps />
      <CampaignIntelligence />
      <ForecastStory />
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
