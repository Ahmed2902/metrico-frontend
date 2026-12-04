import { activeAdChannels as launchFeatures } from "@/shared/config/ad-channels";
import {
  assertLaunchProviderQuery,
  launchAdvertisingResponse,
  readLaunchScopedReport,
  isLaunchProviderVisible,
} from "./launch-advertising-policy";
import { storeApi } from "@/shared/lib/store-api";
import { withQuery } from "@/shared/lib/query";
import {
  analyticsListPath,
  analyticsRangePath,
  type AnalyticsReadOptions,
} from "./analytics.query";
import type { CollectionPerformanceDetail } from "./collection-performance.types";
import type { PerformanceAnalytics } from "./performance.types";
import type { ProductInventoryHistory } from "./product-inventory-history.types";
import type {
  AnalyticsListQuery,
  AnalyticsRange,
  CollectionAnalyticsList,
  CustomerAnalytics,
  InventoryAnalyticsList,
  OverviewAnalytics,
  ProductAdsDetail,
  ProductAdsList,
  ProductAnalyticsDetail,
  ProductAnalyticsList,
} from "./analytics.types";
import type {
  UnifiedAnalyticsListQuery,
  UnifiedAnalyticsRange,
  UnifiedDataQualityResponse,
  UnifiedDecisionResponse,
  UnifiedOverview,
  UnifiedPaidEntityList,
  UnifiedProductAdsDetail,
  UnifiedProductAdsList,
} from "./unified-analytics.types";

const base = "/analytics";

function unifiedRangePath(
  path: string,
  query: UnifiedAnalyticsRange = {},
  options: AnalyticsReadOptions = {},
) {
  return withQuery(path, {
    provider: query.provider,
    accountId: query.accountId,
    currency: query.currency,
    days: query.days,
    from: query.from,
    to: query.to,
    fresh: options.fresh ? "true" : undefined,
  });
}

function unifiedListPath(
  path: string,
  query: UnifiedAnalyticsListQuery = {},
  options: AnalyticsReadOptions = {},
) {
  return withQuery(path, {
    provider: query.provider,
    accountId: query.accountId,
    currency: query.currency,
    days: query.days,
    from: query.from,
    to: query.to,
    page: query.page,
    limit: query.limit,
    entityId: query.entityId,
    campaignId: query.campaignId,
    groupId: query.groupId,
    search: query.search,
    linkState: query.linkState,
    fresh: options.fresh ? "true" : undefined,
  });
}

export function unifiedRangeKey(query: UnifiedAnalyticsRange = {}) {
  return `${query.provider ?? "ALL"}:${query.accountId ?? "all-accounts"}:${query.currency ?? "all-currencies"}:${query.from ?? "auto"}:${query.to ?? "auto"}:${query.days ?? 30}`;
}

export function unifiedListKey(query: UnifiedAnalyticsListQuery = {}) {
  return `${unifiedRangeKey(query)}:${query.page ?? 1}:${query.limit ?? 50}:${query.campaignId ?? ""}:${query.groupId ?? ""}:${query.search ?? ""}:${query.linkState ?? ""}:${query.entityId ?? ""}`;
}

export function getOverviewAnalytics(
  storeId: string,
  query: AnalyticsRange = {},
  options: AnalyticsReadOptions = {},
) {
  return storeApi<OverviewAnalytics>(
    storeId,
    analyticsRangePath(`${base}/overview`, query, options),
  );
}

export function getPerformanceAnalytics(
  storeId: string,
  query: AnalyticsRange = {},
) {
  return storeApi<PerformanceAnalytics>(
    storeId,
    analyticsRangePath(`${base}/performance`, query),
  );
}

export function getProductAnalytics(
  storeId: string,
  query: AnalyticsListQuery = {},
) {
  return storeApi<ProductAnalyticsList>(
    storeId,
    analyticsListPath(`${base}/products`, query),
  );
}

export function getProductAnalyticsDetail(
  storeId: string,
  productId: string,
  query: AnalyticsRange = {},
) {
  return storeApi<ProductAnalyticsDetail>(
    storeId,
    analyticsRangePath(
      `${base}/products/${encodeURIComponent(productId)}`,
      query,
    ),
  );
}

export function getProductInventoryHistory(
  storeId: string,
  productId: string,
  query: AnalyticsRange = {},
) {
  return storeApi<ProductInventoryHistory>(
    storeId,
    analyticsRangePath(
      `${base}/products/${encodeURIComponent(productId)}/inventory-history`,
      query,
    ),
  );
}

export function getCollectionAnalytics(
  storeId: string,
  query: AnalyticsListQuery = {},
) {
  return storeApi<CollectionAnalyticsList>(
    storeId,
    analyticsListPath(`${base}/collections`, query),
  );
}

export function getCollectionPerformance(
  storeId: string,
  collectionId: string,
  query: AnalyticsRange = {},
) {
  return storeApi<CollectionPerformanceDetail>(
    storeId,
    analyticsRangePath(
      `${base}/collections/${encodeURIComponent(collectionId)}/performance`,
      query,
    ),
  );
}

export function getCustomerAnalytics(
  storeId: string,
  query: AnalyticsRange = {},
) {
  return storeApi<CustomerAnalytics>(
    storeId,
    analyticsRangePath(`${base}/customers`, query),
  );
}

export function getInventoryAnalytics(
  storeId: string,
  query: AnalyticsListQuery = {},
) {
  return storeApi<InventoryAnalyticsList>(
    storeId,
    analyticsListPath(`${base}/inventory`, query),
  );
}

export function getProductAdsAnalytics(
  storeId: string,
  query: AnalyticsListQuery = {},
) {
  return storeApi<ProductAdsList>(
    storeId,
    analyticsListPath(`${base}/product-ads`, query),
  );
}

export function getProductAdsAnalyticsDetail(
  storeId: string,
  productId: string,
  query: AnalyticsRange = {},
) {
  return storeApi<ProductAdsDetail>(
    storeId,
    analyticsRangePath(
      `${base}/product-ads/${encodeURIComponent(productId)}`,
      query,
    ),
  );
}

export function getUnifiedAdvertisingOverview(
  storeId: string,
  query: UnifiedAnalyticsRange = {},
  options: AnalyticsReadOptions = {},
) {
  if (
    !launchFeatures.meta &&
    !launchFeatures.googleAds &&
    (!query.provider || query.provider === "ALL")
  )
    query = { ...query, provider: "TIKTOK" };
  assertLaunchProviderQuery(query.provider, launchFeatures);
  return storeApi<UnifiedOverview>(
    storeId,
    unifiedRangePath(`${base}/advertising/unified`, query, options),
  ).then((value) => launchAdvertisingResponse(value, launchFeatures));
}

export function getUnifiedPaidEntities(
  storeId: string,
  kind: "campaigns" | "groups" | "ads" | "creatives",
  query: UnifiedAnalyticsListQuery = {},
  options: AnalyticsReadOptions = {},
) {
  if (
    !launchFeatures.meta &&
    !launchFeatures.googleAds &&
    (!query.provider || query.provider === "ALL")
  )
    query = { ...query, provider: "TIKTOK" };
  return getLaunchScopedAdvertisingRead<UnifiedPaidEntityList>(
    storeId,
    unifiedListPath(`${base}/advertising/unified/${kind}`, query, options),
    query,
    options,
  );
}

export function getUnifiedProductAds(
  storeId: string,
  query: UnifiedAnalyticsListQuery = {},
  options: AnalyticsReadOptions = {},
) {
  if (
    !launchFeatures.meta &&
    !launchFeatures.googleAds &&
    (!query.provider || query.provider === "ALL")
  )
    query = { ...query, provider: "TIKTOK" };
  return getLaunchScopedAdvertisingRead<UnifiedProductAdsList>(
    storeId,
    unifiedListPath(`${base}/product-ads/unified`, query, options),
    query,
    options,
  );
}

export function getUnifiedProductAdsDetail(
  storeId: string,
  productId: string,
  query: UnifiedAnalyticsRange = {},
  options: AnalyticsReadOptions = {},
) {
  if (
    !launchFeatures.meta &&
    !launchFeatures.googleAds &&
    (!query.provider || query.provider === "ALL")
  )
    query = { ...query, provider: "TIKTOK" };
  return getLaunchScopedAdvertisingRead<UnifiedProductAdsDetail>(
    storeId,
    unifiedRangePath(
      `${base}/product-ads/unified/${encodeURIComponent(productId)}`,
      query,
      options,
    ),
    query,
    options,
  );
}

export function getUnifiedHome(
  storeId: string,
  query: UnifiedAnalyticsRange = {},
  options: AnalyticsReadOptions = {},
) {
  if (
    !launchFeatures.meta &&
    !launchFeatures.googleAds &&
    (!query.provider || query.provider === "ALL")
  )
    query = { ...query, provider: "TIKTOK" };
  assertLaunchProviderQuery(query.provider, launchFeatures);
  return storeApi<UnifiedOverview>(
    storeId,
    unifiedRangePath(`${base}/unified/home`, query, options),
  ).then((value) => launchAdvertisingResponse(value, launchFeatures));
}

export function getUnifiedDecisions(
  storeId: string,
  query: UnifiedAnalyticsRange = {},
  options: AnalyticsReadOptions = {},
) {
  if (
    !launchFeatures.meta &&
    !launchFeatures.googleAds &&
    (!query.provider || query.provider === "ALL")
  )
    query = { ...query, provider: "TIKTOK" };
  return getLaunchScopedAdvertisingRead<UnifiedDecisionResponse>(
    storeId,
    unifiedRangePath(`${base}/unified/decisions`, query, options),
    query,
    options,
  );
}

export function getUnifiedDataQuality(
  storeId: string,
  query: UnifiedAnalyticsRange = {},
  options: AnalyticsReadOptions = {},
) {
  if (
    !launchFeatures.meta &&
    !launchFeatures.googleAds &&
    (!query.provider || query.provider === "ALL")
  )
    query = { ...query, provider: "TIKTOK" };
  return getLaunchScopedAdvertisingRead<UnifiedDataQualityResponse>(
    storeId,
    unifiedRangePath(`${base}/unified/data-quality`, query, options),
    query,
    options,
    (value) => ({
      ...value,
      items: value.items.filter(
        (item) =>
          !item.provider ||
          isLaunchProviderVisible(item.provider, launchFeatures),
      ),
    }),
  );
}

// Verify ALL against the full selected-account scope before returning derived
// reports. Explicit enabled-channel reads keep the backend's exact accounting.
export function getLaunchScopedAdvertisingRead<T>(
  storeId: string,
  path: string,
  query: UnifiedAnalyticsRange = {},
  options: AnalyticsReadOptions = {},
  mapResponse: (value: T) => T = (value) => value,
): Promise<T> {
  assertLaunchProviderQuery(query.provider, launchFeatures);
  const readReport = () => storeApi<T>(storeId, path).then(mapResponse);
  if (
    (!query.provider || query.provider === "ALL") &&
    (!launchFeatures.googleAds || !launchFeatures.tiktok)
  ) {
    return readLaunchScopedReport(
      () => getUnifiedAdvertisingOverview(storeId, query, options),
      readReport,
      launchFeatures,
    );
  }
  return readReport().then((value) =>
    launchAdvertisingResponse(value, launchFeatures),
  );
}
