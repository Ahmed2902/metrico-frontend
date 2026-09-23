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
  const provider = recommendationProvider(recommendation);
  if (!recommendation.entityId) {
    if (recommendation.entityType === "STORE" || recommendation.entityType === "LANDING_PAGE") return "/app/behavior";
    return null;
  }

  if (recommendation.entityType === "PRODUCT") return `/app/intelligence/product-ads/${recommendation.entityId}`;
  if (recommendation.entityType === "CAMPAIGN") return metaSpecific(recommendation, provider) ? `/app/ads/campaigns/${recommendation.entityId}` : hierarchyHref("campaigns", provider);
  if (recommendation.entityType === "GROUP") return provider === "META" ? `/app/ads/ad-sets/${recommendation.entityId}` : hierarchyHref("groups", provider);
  if (recommendation.entityType === "AD_SET") return `/app/ads/ad-sets/${recommendation.entityId}`;
  if (recommendation.entityType === "AD") return metaSpecific(recommendation, provider) ? `/app/ads/ads/${recommendation.entityId}` : hierarchyHref("ads", provider);
  if (recommendation.entityType === "AD_ACCOUNT") return provider ? `/app/ads?provider=${provider}&accountId=${encodeURIComponent(recommendation.entityId)}` : "/app/ads";
  if (recommendation.entityType === "CREATIVE") return metaSpecific(recommendation, provider) ? `/app/ads/creatives/${recommendation.entityId}` : hierarchyHref("creatives", provider);
  if (recommendation.entityType === "COLLECTION") return `/app/collections/${recommendation.entityId}`;
  if (recommendation.entityType === "STORE" || recommendation.entityType === "LANDING_PAGE") return "/app/behavior";
  return null;
}

function recommendationProvider(recommendation: IntelligenceRecommendation) {
  const provider = recommendation.evidence?.provider;
  return provider === "META" || provider === "TIKTOK" || provider === "GOOGLE_ADS" ? provider : null;
}

function metaSpecific(recommendation: IntelligenceRecommendation, provider: string | null) {
  return recommendation.attributionPrecision === "META_PROVIDER" || provider === "META";
}

function hierarchyHref(level: "campaigns" | "groups" | "ads" | "creatives", provider: string | null) {
  return provider ? `/app/ads/${level}?provider=${provider}` : `/app/ads/${level}`;
}
