import type { IntelligenceRecommendation } from "./intelligence.types";

export function recommendationEntityLabel(recommendation: IntelligenceRecommendation) {
  if (recommendation.entityName?.trim()) return recommendation.entityName.trim();
  if (recommendation.entityType === "STORE") return "Store-wide finding";
  if (recommendation.entityType === "AD_ACCOUNT") return "Advertising account";
  if (recommendation.entityType === "LANDING_PAGE") {
    const landing = recommendation.evidence?.landingPage;
    if (typeof landing === "string" && landing.trim()) return landing;
  }
  if (recommendation.externalEntityId) return recommendation.externalEntityId;
  return recommendation.entityType.replaceAll("_", " ").toLowerCase();
}

export function recommendationHref(recommendation: IntelligenceRecommendation) {
  if (!recommendation.entityId) {
    if (recommendation.entityType === "STORE" || recommendation.entityType === "LANDING_PAGE") {
      return "/app/behavior";
    }
    return null;
  }

  if (recommendation.entityType === "PRODUCT") return `/app/intelligence/product-ads/${recommendation.entityId}`;
  if (recommendation.entityType === "CAMPAIGN") return `/app/ads/campaigns`;
  if (recommendation.entityType === "GROUP") return `/app/ads/groups`;
  if (recommendation.entityType === "AD_SET") return `/app/ads/ad-sets/${recommendation.entityId}`;
  if (recommendation.entityType === "AD") return `/app/ads/ads`;
  if (recommendation.entityType === "AD_ACCOUNT") return "/app/ads";
  if (recommendation.entityType === "CREATIVE") return `/app/ads/creatives/${recommendation.entityId}`;
  if (recommendation.entityType === "COLLECTION") return `/app/collections/${recommendation.entityId}`;
  if (recommendation.entityType === "STORE" || recommendation.entityType === "LANDING_PAGE") return "/app/behavior";
  return null;
}
