import { api, type ApiOptions } from "@/shared/lib/api";
import type { UnifiedAdvertisingOverview, UnifiedDataQuality, UnifiedDecisions, UnifiedEntityList, UnifiedFilters, UnifiedProductAdsList, UnifiedProvider } from "./unified-advertising.types";

function queryString(filters: UnifiedFilters = {}) {
  const query = new URLSearchParams();
  if (filters.provider) query.set("provider", filters.provider);
  if (filters.accountId) query.set("accountId", filters.accountId);
  if (filters.currency) query.set("currency", filters.currency);
  if (filters.from) query.set("from", filters.from);
  if (filters.to) query.set("to", filters.to);
  if (!filters.from && filters.days) query.set("days", String(filters.days));
  if (filters.page) query.set("page", String(filters.page));
  if (filters.limit) query.set("limit", String(filters.limit));
  return query.toString();
}

function analyticsApi<T>(storeId: string, path: string, filters: UnifiedFilters = {}, options?: ApiOptions) {
  const query = queryString(filters);
  return api<T>(`/v1/stores/${storeId}/analytics${path}${query ? `?${query}` : ""}`, undefined, options);
}

export function getUnifiedAdvertising(storeId: string, filters: UnifiedFilters, options?: ApiOptions) {
  return analyticsApi<UnifiedAdvertisingOverview>(storeId, "/advertising/unified", filters, options);
}

export function getUnifiedHierarchy(storeId: string, level: "campaigns" | "groups" | "ads" | "creatives", filters: UnifiedFilters, options?: ApiOptions) {
  return analyticsApi<UnifiedEntityList>(storeId, `/advertising/unified/${level}`, filters, options);
}

export function getUnifiedProductAds(storeId: string, filters: UnifiedFilters, options?: ApiOptions) {
  return analyticsApi<UnifiedProductAdsList>(storeId, "/product-ads/unified", filters, options);
}

export function getUnifiedProductAdsDetail<T>(storeId: string, productId: string, filters: UnifiedFilters, options?: ApiOptions) {
  return analyticsApi<T>(storeId, `/product-ads/unified/${productId}`, filters, options);
}

export function getUnifiedHome(storeId: string, filters: UnifiedFilters, options?: ApiOptions) {
  return analyticsApi<UnifiedAdvertisingOverview>(storeId, "/unified/home", filters, options);
}

export function getUnifiedDecisions(storeId: string, filters: UnifiedFilters, options?: ApiOptions) {
  return analyticsApi<UnifiedDecisions>(storeId, "/unified/decisions", filters, options);
}

export function getUnifiedDataQuality(storeId: string, filters: UnifiedFilters, options?: ApiOptions) {
  return analyticsApi<UnifiedDataQuality>(storeId, "/unified/data-quality", filters, options);
}

export function providerLabel(provider: UnifiedProvider) {
  if (provider === "ALL") return "All providers";
  if (provider === "GOOGLE_ADS") return "Google Ads";
  return provider === "META" ? "Meta" : "TikTok";
}
