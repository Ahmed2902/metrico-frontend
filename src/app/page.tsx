import { LandingNav } from "@/modules/landing/components/LandingNav";
import { LandingHero } from "@/modules/landing/components/LandingHero";
import { DecisionFlow } from "@/modules/landing/components/DecisionFlow";
import { ForecastStory } from "@/modules/landing/components/ForecastStory";
import { ProductShowcase } from "@/modules/landing/components/ProductShowcase";
import { MerchantValue } from "@/modules/landing/components/MerchantValue";
import { LandingFooter } from "@/modules/landing/components/LandingFooter";
import { LandingAnalytics } from "@/modules/landing/components/LandingAnalytics";

export default function HomePage() {
  return (
    <main className="landing-shell">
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
