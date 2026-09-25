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

function unifiedRangePath(path: string, query: UnifiedAnalyticsRange = {}, options: AnalyticsReadOptions = {}) {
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

function unifiedListPath(path: string, query: UnifiedAnalyticsListQuery = {}, options: AnalyticsReadOptions = {}) {
  return withQuery(path, {
    provider: query.provider,
    accountId: query.accountId,
    currency: query.currency,
    days: query.days,
    from: query.from,
    to: query.to,
    page: query.page,
    limit: query.limit,
    fresh: options.fresh ? "true" : undefined,
  });
}

export function unifiedRangeKey(query: UnifiedAnalyticsRange = {}) {
  return `${query.provider ?? "ALL"}:${query.accountId ?? "all-accounts"}:${query.currency ?? "all-currencies"}:${query.from ?? "auto"}:${query.to ?? "auto"}:${query.days ?? 30}`;
}

export function unifiedListKey(query: UnifiedAnalyticsListQuery = {}) {
  return `${unifiedRangeKey(query)}:${query.page ?? 1}:${query.limit ?? 50}`;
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

export function getPerformanceAnalytics(storeId: string, query: AnalyticsRange = {}) {
  return storeApi<PerformanceAnalytics>(storeId, analyticsRangePath(`${base}/performance`, query));
}

export function getProductAnalytics(storeId: string, query: AnalyticsListQuery = {}) {
  return storeApi<ProductAnalyticsList>(storeId, analyticsListPath(`${base}/products`, query));
}

export function getProductAnalyticsDetail(storeId: string, productId: string, query: AnalyticsRange = {}) {
  return storeApi<ProductAnalyticsDetail>(
    storeId,
    analyticsRangePath(`${base}/products/${encodeURIComponent(productId)}`, query),
  );
}

export function getProductInventoryHistory(storeId: string, productId: string, query: AnalyticsRange = {}) {
  return storeApi<ProductInventoryHistory>(
    storeId,
    analyticsRangePath(`${base}/products/${encodeURIComponent(productId)}/inventory-history`, query),
  );
}

export function getCollectionAnalytics(storeId: string, query: AnalyticsListQuery = {}) {
  return storeApi<CollectionAnalyticsList>(storeId, analyticsListPath(`${base}/collections`, query));
}

export function getCollectionPerformance(storeId: string, collectionId: string, query: AnalyticsRange = {}) {
  return storeApi<CollectionPerformanceDetail>(
    storeId,
    analyticsRangePath(`${base}/collections/${encodeURIComponent(collectionId)}/performance`, query),
  );
}

export function getCustomerAnalytics(storeId: string, query: AnalyticsRange = {}) {
  return storeApi<CustomerAnalytics>(storeId, analyticsRangePath(`${base}/customers`, query));
}

export function getInventoryAnalytics(storeId: string, query: AnalyticsListQuery = {}) {
  return storeApi<InventoryAnalyticsList>(storeId, analyticsListPath(`${base}/inventory`, query));
}

export function getProductAdsAnalytics(storeId: string, query: AnalyticsListQuery = {}) {
  return storeApi<ProductAdsList>(storeId, analyticsListPath(`${base}/product-ads`, query));
}

export function getProductAdsAnalyticsDetail(storeId: string, productId: string, query: AnalyticsRange = {}) {
  return storeApi<ProductAdsDetail>(
    storeId,
    analyticsRangePath(`${base}/product-ads/${encodeURIComponent(productId)}`, query),
  );
}

export function getUnifiedAdvertisingOverview(
  storeId: string,
  query: UnifiedAnalyticsRange = {},
  options: AnalyticsReadOptions = {},
) {
  return storeApi<UnifiedOverview>(
    storeId,
    unifiedRangePath(`${base}/advertising/unified`, query, options),
  );
}

export function getUnifiedPaidEntities(
  storeId: string,
  kind: "campaigns" | "groups" | "ads" | "creatives",
  query: UnifiedAnalyticsListQuery = {},
  options: AnalyticsReadOptions = {},
) {
  return storeApi<UnifiedPaidEntityList>(
    storeId,
    unifiedListPath(`${base}/advertising/unified/${kind}`, query, options),
  );
}

export function getUnifiedProductAds(
  storeId: string,
  query: UnifiedAnalyticsListQuery = {},
  options: AnalyticsReadOptions = {},
) {
  return storeApi<UnifiedProductAdsList>(
    storeId,
    unifiedListPath(`${base}/product-ads/unified`, query, options),
  );
}

export function getUnifiedProductAdsDetail(
  storeId: string,
  productId: string,
  query: UnifiedAnalyticsRange = {},
  options: AnalyticsReadOptions = {},
) {
  return storeApi<UnifiedProductAdsDetail>(
    storeId,
    unifiedRangePath(`${base}/product-ads/unified/${encodeURIComponent(productId)}`, query, options),
  );
}

export function getUnifiedHome(
  storeId: string,
  query: UnifiedAnalyticsRange = {},
  options: AnalyticsReadOptions = {},
) {
  return storeApi<UnifiedOverview>(storeId, unifiedRangePath(`${base}/unified/home`, query, options));
}

export function getUnifiedDecisions(
  storeId: string,
  query: UnifiedAnalyticsRange = {},
  options: AnalyticsReadOptions = {},
) {
  return storeApi<UnifiedDecisionResponse>(
    storeId,
    unifiedRangePath(`${base}/unified/decisions`, query, options),
  );
}

export function getUnifiedDataQuality(
  storeId: string,
  query: UnifiedAnalyticsRange = {},
  options: AnalyticsReadOptions = {},
) {
  return storeApi<UnifiedDataQualityResponse>(
    storeId,
    unifiedRangePath(`${base}/unified/data-quality`, query, options),
  );
}
