import { analyticsListPath } from "@/modules/analytics/analytics.query";
import type { AnalyticsListQuery } from "@/modules/analytics/analytics.types";
import { storeApi } from "@/shared/lib/store-api";
import type {
  PixelAttributionList,
  PixelAttributionPaths,
  PixelMappingEvidence,
  PixelMappingEvidenceTargetType,
} from "./pixel-attribution.types";

const base = "/pixel/attribution";

export function getPixelAttributionSources(storeId: string, query: AnalyticsListQuery = {}) {
  return storeApi<PixelAttributionList>(storeId, analyticsListPath(`${base}/sources`, query));
}

export function getPixelAttributionMetaAds(storeId: string, query: AnalyticsListQuery = {}) {
  return storeApi<PixelAttributionList>(storeId, analyticsListPath(`${base}/meta-ads`, query));
}

export function getPixelAttributionPaths(storeId: string, query: AnalyticsListQuery = {}) {
  return storeApi<PixelAttributionPaths>(storeId, analyticsListPath(`${base}/paths`, query));
}

export function getPixelMappingEvidence(
  storeId: string,
  targetType: PixelMappingEvidenceTargetType,
  query: AnalyticsListQuery = {},
) {
  const path = analyticsListPath(`${base}/mapping-evidence`, query);
  const separator = path.includes("?") ? "&" : "?";
  return storeApi<PixelMappingEvidence>(
    storeId,
    `${path}${separator}targetType=${encodeURIComponent(targetType)}`,
  );
}
