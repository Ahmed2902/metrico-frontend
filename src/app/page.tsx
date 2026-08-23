import { LandingNav } from "@/modules/landing/components/LandingNav";
import { LandingHero } from "@/modules/landing/components/LandingHero";
import { CommercialSections } from "@/modules/landing/components/CommercialSections";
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
  description: "Commerce intelligence for joining Shopify operating truth with paid-demand signals, campaign context, creative performance, forecasting, and inventory-aware investment decisions.",
  featureList: [
    "Shopify catalog and inventory synchronization",
    "Variant and location inventory visibility",
    "Order and refund operating history",
    "Inventory forecasting",
    "Meta and TikTok paid-demand intelligence",
    "Campaign and creative intelligence",
    "Explainable SCALE, HOLD, REDUCE, and PAUSE recommendations",
  ],
};

export default function HomePage() {
  return (
    <main className="landing-shell">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(softwareApplicationSchema).replace(/</g, "\\u003c") }} />
      <LandingAnalytics />
      <LandingNav />
      <LandingHero />
      <CommercialSections />
      <ForecastStory />
      <ProductShowcase />
      <MerchantValue />
      <LandingFooter />
    </main>
  );
}
