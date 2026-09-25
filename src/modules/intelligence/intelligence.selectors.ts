import type {
  DataQualityStatus,
  IntelligenceRecommendation,
  RecommendationCategory,
} from "./intelligence.types";

export type IntelligenceView = "all" | "opportunities" | "risks";

const opportunityCategories = new Set<RecommendationCategory>([
  "UNDEREXPOSED_PRODUCT",
]);

const opportunityRules = new Set([
  "unified_profitable_product_low_paid_support",
]);

export function recommendationKind(recommendation: IntelligenceRecommendation) {
  if (opportunityCategories.has(recommendation.category)) return "OPPORTUNITY";
  if (opportunityRules.has(recommendation.ruleId)) return "OPPORTUNITY";
  if (recommendation.ruleId.includes("strong_provider_efficiency")) return "OPPORTUNITY";
  return "RISK";
}

export function recommendationsForView(
  recommendations: IntelligenceRecommendation[],
  view: IntelligenceView,
) {
  if (view === "all") return recommendations;
  const expected = view === "opportunities" ? "OPPORTUNITY" : "RISK";
  return recommendations.filter((recommendation) => recommendationKind(recommendation) === expected);
}

export function severityTone(severity: IntelligenceRecommendation["severity"]) {
  if (severity === "CRITICAL" || severity === "HIGH") return "danger" as const;
  if (severity === "MEDIUM") return "warn" as const;
  return "neutral" as const;
}

export function dataQualityTone(status: DataQualityStatus) {
  if (status === "HEALTHY") return "good" as const;
  if (status === "BLOCKED") return "danger" as const;
  return "warn" as const;
}
