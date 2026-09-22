import { storeApi } from "@/shared/lib/store-api";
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

const base = "/analytics";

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
