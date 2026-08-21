import { LandingNav } from "@/modules/landing/components/LandingNav";
import { LandingHero } from "@/modules/landing/components/LandingHero";
import { DecisionFlow } from "@/modules/landing/components/DecisionFlow";
import { ForecastStory } from "@/modules/landing/components/ForecastStory";
import { ProductShowcase } from "@/modules/landing/components/ProductShowcase";
import { LandingFooter } from "@/modules/landing/components/LandingFooter";
import "@/modules/landing/landing-editorial.css";
import "@/modules/landing/landing-gold-system.css";

export default function HomePage() {
  return (
    <main className="landing-shell">
      <LandingNav />
      <LandingHero />
      <DecisionFlow />
      <ForecastStory />
      <ProductShowcase />
      <LandingFooter />
    </main>
  );
}
