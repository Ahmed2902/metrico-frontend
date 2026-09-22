import { analyticsListPath, analyticsRangePath } from "@/modules/analytics/analytics.query";
import type { AnalyticsListQuery, AnalyticsRange } from "@/modules/analytics/analytics.types";
import { storeApi } from "@/shared/lib/store-api";
import type {
  PixelBehaviorBatch,
  PixelBehaviorDetail,
  PixelBehaviorList,
  PixelBehaviorOverview,
  PixelInstallResult,
  PixelStatus,
} from "./pixel.types";

const base = "/pixel";

export function getPixelStatus(storeId: string) {
  return storeApi<PixelStatus>(storeId, `${base}/status`);
}

export function installPixel(storeId: string) {
  return storeApi<PixelInstallResult>(storeId, `${base}/install`, { method: "POST" });
}

export function getPixelBehaviorOverview(storeId: string, query: AnalyticsRange = {}) {
  return storeApi<PixelBehaviorOverview>(
    storeId,
    analyticsRangePath(`${base}/analytics/overview`, query),
  );
}

export function getPixelBehaviorProducts(storeId: string, query: AnalyticsListQuery = {}) {
  return storeApi<PixelBehaviorList>(
    storeId,
    analyticsListPath(`${base}/analytics/products`, query),
  );
}

export function getPixelBehaviorProductsBatch(storeId: string, productIds: string[], query: AnalyticsRange = {}) {
  return storeApi<PixelBehaviorBatch>(
    storeId,
    withIds(analyticsRangePath(`${base}/analytics/products/batch`, query), productIds),
  );
}

export function getPixelBehaviorProduct(storeId: string, productId: string, query: AnalyticsRange = {}) {
  return storeApi<PixelBehaviorDetail>(
    storeId,
    analyticsRangePath(`${base}/analytics/products/${encodeURIComponent(productId)}`, query),
  );
}

export function getPixelBehaviorCollections(storeId: string, query: AnalyticsListQuery = {}) {
  return storeApi<PixelBehaviorList>(
    storeId,
    analyticsListPath(`${base}/analytics/collections`, query),
  );
}

export function getPixelBehaviorCollectionsBatch(storeId: string, collectionIds: string[], query: AnalyticsRange = {}) {
  return storeApi<PixelBehaviorBatch>(
    storeId,
    withIds(analyticsRangePath(`${base}/analytics/collections/batch`, query), collectionIds),
  );
}

export function getPixelBehaviorCollection(storeId: string, collectionId: string, query: AnalyticsRange = {}) {
  return storeApi<PixelBehaviorDetail>(
    storeId,
    analyticsRangePath(`${base}/analytics/collections/${encodeURIComponent(collectionId)}`, query),
  );
}

export function getPixelBehaviorLandingPages(storeId: string, query: AnalyticsListQuery = {}) {
  return storeApi<PixelBehaviorList>(
    storeId,
    analyticsListPath(`${base}/analytics/landing-pages`, query),
  );
}

function withIds(path: string, ids: string[]) {
  const separator = path.includes("?") ? "&" : "?";
  return `${path}${separator}ids=${encodeURIComponent(ids.join(","))}`;
}
