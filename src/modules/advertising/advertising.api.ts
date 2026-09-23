import { api, type ApiOptions } from "@/shared/lib/api";
import { withQuery } from "@/shared/lib/query";
import type { MetaAssets, MetaStatus, TikTokAssets, TikTokStatus } from "./advertising.types";
import type {
  GoogleAdsCustomers,
  GoogleAdsStatus,
  GoogleAdsSyncMode,
  GoogleAdsSyncResult,
} from "./google-ads.types";
import type {
  UnifiedAdvertisingListQuery,
  UnifiedAdvertisingOverview,
  UnifiedAdvertisingQuery,
  UnifiedPaidEntityList,
} from "./unified-advertising.types";

export type AdvertisingProvider = "meta" | "tiktok";

export function providerStoreApi<T>(
  storeId: string,
  provider: AdvertisingProvider,
  path: string,
  init?: RequestInit,
  options?: ApiOptions,
) {
  return api<T>(`/v1/stores/${storeId}/integrations/${provider}${path}`, init, options);
}

export async function beginProviderInstall(storeId: string, provider: AdvertisingProvider) {
  return providerStoreApi<{ authorizationUrl: string }>(storeId, provider, "/install", { method: "POST" });
}

function googleAdsStoreApi<T>(storeId: string, path: string, init?: RequestInit, options?: ApiOptions) {
  return api<T>(`/v1/stores/${storeId}/integrations/google-ads${path}`, init, options);
}

export function beginGoogleAdsInstall(storeId: string) {
  return googleAdsStoreApi<{ authorizationUrl: string }>(storeId, "/install", { method: "POST" });
}

export function getGoogleAdsStatus(storeId: string) {
  return googleAdsStoreApi<GoogleAdsStatus>(storeId, "/status");
}

export function getGoogleAdsCustomers(storeId: string) {
  return googleAdsStoreApi<GoogleAdsCustomers>(storeId, "/customers");
}

export function configureGoogleAds(storeId: string, customerIds: string[]) {
  return googleAdsStoreApi<GoogleAdsStatus>(storeId, "/configure", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ customerIds }),
  });
}

export function syncGoogleAds(storeId: string, mode: GoogleAdsSyncMode) {
  return googleAdsStoreApi<GoogleAdsSyncResult>(storeId, "/sync", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ mode }),
  });
}

export function disconnectGoogleAds(storeId: string) {
  return googleAdsStoreApi<GoogleAdsStatus>(storeId, "/disconnect", { method: "POST" });
}

export function getMetaStatus(storeId: string) {
  return providerStoreApi<MetaStatus>(storeId, "meta", "/status");
}

export function getTikTokStatus(storeId: string) {
  return providerStoreApi<TikTokStatus>(storeId, "tiktok", "/status");
}

export function getMetaAssets(storeId: string) {
  return providerStoreApi<MetaAssets>(storeId, "meta", "/assets");
}

export function getTikTokAssets(storeId: string) {
  return providerStoreApi<TikTokAssets>(storeId, "tiktok", "/assets");
}

export function configureMeta(storeId: string, input: { metaBusinessId?: string | null; adAccountIds: string[] }) {
  return providerStoreApi(storeId, "meta", "/configure", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(input),
  });
}

export function configureMetaCatalogs(storeId: string, catalogIds: string[]) {
  return providerStoreApi(storeId, "meta", "/catalogs/configure", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ catalogIds }),
  });
}

export function configureTikTok(storeId: string, input: { businessCenterId?: string | null; advertiserIds: string[] }) {
  return providerStoreApi(storeId, "tiktok", "/configure", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(input),
  });
}

export function configureTikTokCatalogs(storeId: string, catalogIds: string[]) {
  return providerStoreApi(storeId, "tiktok", "/catalogs/configure", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ catalogIds }),
  });
}

export function syncProviderHierarchy(storeId: string, provider: AdvertisingProvider) {
  return providerStoreApi(storeId, provider, "/sync", { method: "POST" });
}

export function syncProviderInsights(storeId: string, provider: AdvertisingProvider, lookbackDays = 35) {
  return providerStoreApi(storeId, provider, "/insights/sync", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ lookbackDays }),
  });
}

export function syncProviderCatalogs(storeId: string, provider: AdvertisingProvider) {
  return providerStoreApi(storeId, provider, "/catalogs/sync", { method: "POST" });
}

export function resolveProviderMappings(storeId: string, provider: AdvertisingProvider) {
  return providerStoreApi(storeId, provider, "/mappings/resolve", { method: "POST" });
}

function unifiedQuery(query: UnifiedAdvertisingListQuery = {}) {
  return {
    provider: query.provider,
    accountId: query.accountId,
    currency: query.currency,
    days: query.days,
    from: query.from,
    to: query.to,
    page: query.page,
    limit: query.limit,
  };
}

function unifiedAnalyticsApi<T>(storeId: string, path: string, query: UnifiedAdvertisingListQuery = {}, options?: ApiOptions) {
  return api<T>(
    withQuery(`/v1/stores/${storeId}/analytics${path}`, unifiedQuery(query)),
    undefined,
    options,
  );
}

export function getUnifiedAdvertisingOverview(
  storeId: string,
  query: UnifiedAdvertisingQuery = {},
  options?: ApiOptions,
) {
  return unifiedAnalyticsApi<UnifiedAdvertisingOverview>(storeId, "/advertising/unified", query, options);
}

export function getUnifiedPaidEntities(
  storeId: string,
  level: "campaigns" | "groups" | "ads" | "creatives",
  query: UnifiedAdvertisingListQuery = {},
  options?: ApiOptions,
) {
  return unifiedAnalyticsApi<UnifiedPaidEntityList>(
    storeId,
    `/advertising/unified/${level}`,
    query,
    options,
  );
}
