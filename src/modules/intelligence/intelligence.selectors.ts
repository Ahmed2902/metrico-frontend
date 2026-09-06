import type {
  DataQualityStatus,
  IntelligenceRecommendation,
  RecommendationCategory,
} from "./intelligence.types";

export type IntelligenceView = "all" | "opportunities" | "risks";

const opportunityCategories = new Set<RecommendationCategory>([
  "UNDEREXPOSED_PRODUCT",
]);

export function recommendationKind(recommendation: IntelligenceRecommendation) {
  return opportunityCategories.has(recommendation.category) ? "OPPORTUNITY" : "RISK";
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
