import { LandingNav } from "@/modules/landing/components/LandingNav";
import { LandingHero } from "@/modules/landing/components/LandingHero";
import { DecisionFlow } from "@/modules/landing/components/DecisionFlow";
import { ForecastStory } from "@/modules/landing/components/ForecastStory";
import { MerchantValue } from "@/modules/landing/components/MerchantValue";
import { ProductShowcase } from "@/modules/landing/components/ProductShowcase";
import { LandingFooter } from "@/modules/landing/components/LandingFooter";

export default function HomePage() {
  return (
    <main className="landing-shell">
      <LandingNav />
      <LandingHero />
      <DecisionFlow />
      <ForecastStory />
      <MerchantValue />
      <ProductShowcase />
      <LandingFooter />
    </main>
  );
}
