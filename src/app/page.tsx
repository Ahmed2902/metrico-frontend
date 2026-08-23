import { LandingNav } from "@/modules/landing/components/LandingNav";
import { LandingHero } from "@/modules/landing/components/LandingHero";
import { DecisionFlow } from "@/modules/landing/components/DecisionFlow";
import { ForecastStory } from "@/modules/landing/components/ForecastStory";
import { ProductShowcase } from "@/modules/landing/components/ProductShowcase";
import { MerchantValue } from "@/modules/landing/components/MerchantValue";
import { LandingFooter } from "@/modules/landing/components/LandingFooter";
import { LandingAnalytics } from "@/modules/landing/components/LandingAnalytics";

const softwareApplicationSchema = {
  "@context": "https://schema.org",
  "@type": "SoftwareApplication",
  name: "Northstar",
  applicationCategory: "BusinessApplication",
  operatingSystem: "Web",
  description: "Shopify-first commerce workspace for synchronized catalog, inventory, order, refund, and demand-history visibility.",
  featureList: [
    "Shopify catalog and inventory synchronization",
    "Variant and location inventory visibility",
    "Order and refund operating history",
    "Product demand-history visibility",
    "Provider synchronization health",
  ],
};

export default function HomePage() {
  return (
    <main className="landing-shell">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(softwareApplicationSchema).replace(/</g, "\\u003c") }} />
      <LandingAnalytics />
      <LandingNav />
      <LandingHero />
      <DecisionFlow />
      <ForecastStory />
      <ProductShowcase />
      <MerchantValue />
      <LandingFooter />
    </main>
  );
}
