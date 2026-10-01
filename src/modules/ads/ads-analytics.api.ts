import {
  analyticsListPath,
  analyticsRangePath,
  type AnalyticsReadOptions,
} from "@/modules/analytics/analytics.query";
import type { AnalyticsListQuery, AnalyticsRange } from "@/modules/analytics/analytics.types";
import { storeApi } from "@/shared/lib/store-api";
import type {
  AdAnalyticsDetail,
  AdAnalyticsList,
  AdExposureDetail,
  AdExposureList,
  AdSetAnalyticsDetail,
  AdSetAnalyticsList,
  AdvertisingAnalyticsOverview,
  CampaignAnalyticsDetail,
  CampaignAnalyticsList,
  CreativeAnalyticsDetail,
  CreativeAnalyticsList,
} from "./ads-analytics.types";

const base = "/analytics";

export type AdvertisingAnalyticsRange = AnalyticsRange & { accountId?: string; canonicalAccountId?: string; currency?: string };
export type AdvertisingAnalyticsListQuery = AnalyticsListQuery & { accountId?: string };

export function getAdvertisingAnalytics(
  storeId: string,
  query: AdvertisingAnalyticsRange = {},
  options: AnalyticsReadOptions = {},
) {
  return storeApi<AdvertisingAnalyticsOverview>(
    storeId,
    analyticsRangePath(`${base}/advertising`, query, options),
  );
}

export function getCampaignAnalytics(storeId: string, query: AdvertisingAnalyticsListQuery = {}) {
  return storeApi<CampaignAnalyticsList>(storeId, analyticsListPath(`${base}/campaigns`, query));
}

export function getCampaignAnalyticsDetail(storeId: string, id: string, query: AdvertisingAnalyticsRange = {}) {
  return storeApi<CampaignAnalyticsDetail>(storeId, analyticsRangePath(`${base}/campaigns/${encodeURIComponent(id)}`, query));
}

export function getAdSetAnalytics(storeId: string, query: AdvertisingAnalyticsListQuery = {}) {
  return storeApi<AdSetAnalyticsList>(storeId, analyticsListPath(`${base}/adsets`, query));
}

export function getAdSetAnalyticsDetail(storeId: string, id: string, query: AdvertisingAnalyticsRange = {}) {
  return storeApi<AdSetAnalyticsDetail>(storeId, analyticsRangePath(`${base}/adsets/${encodeURIComponent(id)}`, query));
}

export function getAdAnalytics(storeId: string, query: AdvertisingAnalyticsListQuery = {}) {
  return storeApi<AdAnalyticsList>(storeId, analyticsListPath(`${base}/ads`, query));
}

export function getAdAnalyticsDetail(storeId: string, id: string, query: AdvertisingAnalyticsRange = {}) {
  return storeApi<AdAnalyticsDetail>(storeId, analyticsRangePath(`${base}/ads/${encodeURIComponent(id)}`, query));
}

export function getAdExposureAnalytics(storeId: string, query: AdvertisingAnalyticsListQuery = {}) {
  return storeApi<AdExposureList>(storeId, analyticsListPath(`${base}/ad-exposure`, query));
}

export function getAdExposureAnalyticsDetail(storeId: string, id: string, query: AdvertisingAnalyticsRange = {}) {
  return storeApi<AdExposureDetail>(
    storeId,
    analyticsRangePath(`${base}/ad-exposure/${encodeURIComponent(id)}`, query),
  );
}

export function getCreativeAnalytics(storeId: string, query: AdvertisingAnalyticsListQuery = {}) {
  return storeApi<CreativeAnalyticsList>(storeId, analyticsListPath(`${base}/creatives`, query));
}

export function getCreativeAnalyticsDetail(storeId: string, id: string, query: AdvertisingAnalyticsRange = {}) {
  return storeApi<CreativeAnalyticsDetail>(storeId, analyticsRangePath(`${base}/creatives/${encodeURIComponent(id)}`, query));
}
