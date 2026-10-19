import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { IntelligenceScenarioScreen } from "@/modules/intelligence/components/IntelligenceScenarioScreen";

export const metadata: Metadata = {
  title: "Intelligence Scenario Lab",
  robots: { index: false, follow: false },
};

export default function IntelligenceScenarioPage() {
  const enabled =
    process.env.NODE_ENV !== "production" ||
    process.env.VERCEL_ENV === "preview" ||
    process.env.ENABLE_INTELLIGENCE_SCENARIO_UI === "true";

  if (!enabled) notFound();

  return <IntelligenceScenarioScreen />;
}
