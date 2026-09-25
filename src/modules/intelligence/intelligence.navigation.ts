import type { IntelligenceRecommendation } from "./intelligence.types";

export type RecommendationNavigationScope = {
  provider?: "ALL" | "META" | "TIKTOK" | "GOOGLE_ADS";
  accountId?: string;
  currency?: string;
  days?: number;
  from?: string;
  to?: string;
};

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

export function recommendationHref(recommendation: IntelligenceRecommendation, scope?: RecommendationNavigationScope) {
  const provider = recommendationProvider(recommendation);
  if (!recommendation.entityId) {
    if (recommendation.entityType === "STORE" || recommendation.entityType === "LANDING_PAGE") return withDateScope("/app/behavior", scope);
    return null;
  }

  if (recommendation.entityType === "PRODUCT") return withPaidScope(`/app/intelligence/product-ads/${recommendation.entityId}`, scope, provider ?? scope?.provider);
  if (recommendation.entityType === "CAMPAIGN") return withPaidScope(metaSpecific(recommendation, provider) ? `/app/ads/campaigns/${recommendation.entityId}` : "/app/ads/campaigns", scope, provider ?? scope?.provider);
  if (recommendation.entityType === "GROUP") return withPaidScope(provider === "META" ? `/app/ads/ad-sets/${recommendation.entityId}` : "/app/ads/groups", scope, provider ?? scope?.provider);
  if (recommendation.entityType === "AD_SET") return withPaidScope(`/app/ads/ad-sets/${recommendation.entityId}`, scope, provider ?? "META");
  if (recommendation.entityType === "AD") return withPaidScope(metaSpecific(recommendation, provider) ? `/app/ads/ads/${recommendation.entityId}` : "/app/ads/ads", scope, provider ?? scope?.provider);
  if (recommendation.entityType === "AD_ACCOUNT") return withPaidScope("/app/ads", scope, provider ?? scope?.provider, recommendation.entityId);
  if (recommendation.entityType === "CREATIVE") return withPaidScope(metaSpecific(recommendation, provider) ? `/app/ads/creatives/${recommendation.entityId}` : "/app/ads/creatives", scope, provider ?? scope?.provider);
  if (recommendation.entityType === "COLLECTION") return withDateScope(`/app/collections/${recommendation.entityId}`, scope);
  if (recommendation.entityType === "STORE" || recommendation.entityType === "LANDING_PAGE") return withDateScope("/app/behavior", scope);
  return null;
}

function recommendationProvider(recommendation: IntelligenceRecommendation) {
  const provider = recommendation.evidence?.provider;
  return provider === "META" || provider === "TIKTOK" || provider === "GOOGLE_ADS" ? provider : null;
}

function metaSpecific(recommendation: IntelligenceRecommendation, provider: string | null) {
  return recommendation.attributionPrecision === "META_PROVIDER" || provider === "META";
}

function withPaidScope(path: string, scope: RecommendationNavigationScope | undefined, provider?: string, accountIdOverride?: string) {
  const params = dateScopeParams(scope);
  const resolvedProvider = provider ?? scope?.provider;
  if (resolvedProvider) params.set("provider", resolvedProvider);
  const resolvedAccountId = accountIdOverride ?? scope?.accountId;
  if (resolvedAccountId) params.set("accountId", resolvedAccountId);
  if (scope?.currency) params.set("currency", scope.currency);
  return appendQuery(path, params);
}

function withDateScope(path: string, scope?: RecommendationNavigationScope) {
  return appendQuery(path, dateScopeParams(scope));
}

function dateScopeParams(scope?: RecommendationNavigationScope) {
  const params = new URLSearchParams();
  if (scope?.from && scope.to) {
    params.set("from", scope.from);
    params.set("to", scope.to);
    if (scope.days) params.set("days", String(scope.days));
  } else if (scope?.days) {
    params.set("days", String(scope.days));
  }
  return params;
}

function appendQuery(path: string, params: URLSearchParams) {
  const query = params.toString();
  return query ? `${path}?${query}` : path;
}
