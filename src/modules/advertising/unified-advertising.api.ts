import { storeApi } from "@/shared/lib/store-api";
import type {
  UnifiedAdvertisingOverview,
  UnifiedDataQuality,
  UnifiedDecisionList,
  UnifiedEntityList,
  UnifiedListQuery,
  UnifiedProductAdsDetail,
  UnifiedProductAdsList,
  UnifiedRangeQuery,
} from "./unified-advertising.types";

function query(path: string, input: UnifiedRangeQuery | UnifiedListQuery = {}) {
  const params = new URLSearchParams();
  if (input.provider) params.set("provider", input.provider);
  if (input.accountId) params.set("accountId", input.accountId);
  if (input.currency) params.set("currency", input.currency);
  if (input.from && input.to) {
    params.set("from", input.from);
    params.set("to", input.to);
  } else if (input.days) {
    params.set("days", String(input.days));
  }
  if ("page" in input && input.page) params.set("page", String(input.page));
  if ("limit" in input && input.limit) params.set("limit", String(input.limit));
  const search = params.toString();
  return search ? `${path}?${search}` : path;
}

const analytics = "/analytics";

export function getUnifiedAdvertising(storeId: string, input: UnifiedRangeQuery = {}) {
  return storeApi<UnifiedAdvertisingOverview>(storeId, query(`${analytics}/advertising/unified`, input));
}

export function getUnifiedHome(storeId: string, input: UnifiedRangeQuery = {}) {
  return storeApi<UnifiedAdvertisingOverview>(storeId, query(`${analytics}/unified/home`, input));
}

export function getUnifiedCampaigns(storeId: string, input: UnifiedListQuery = {}) {
  return storeApi<UnifiedEntityList>(storeId, query(`${analytics}/advertising/unified/campaigns`, input));
}

export function getUnifiedGroups(storeId: string, input: UnifiedListQuery = {}) {
  return storeApi<UnifiedEntityList>(storeId, query(`${analytics}/advertising/unified/groups`, input));
}

export function getUnifiedAds(storeId: string, input: UnifiedListQuery = {}) {
  return storeApi<UnifiedEntityList>(storeId, query(`${analytics}/advertising/unified/ads`, input));
}

export function getUnifiedCreatives(storeId: string, input: UnifiedListQuery = {}) {
  return storeApi<UnifiedEntityList>(storeId, query(`${analytics}/advertising/unified/creatives`, input));
}

export function getUnifiedProductAds(storeId: string, input: UnifiedListQuery = {}) {
  return storeApi<UnifiedProductAdsList>(storeId, query(`${analytics}/product-ads/unified`, input));
}

export function getUnifiedProductAdsDetail(storeId: string, productId: string, input: UnifiedRangeQuery = {}) {
  return storeApi<UnifiedProductAdsDetail>(storeId, query(`${analytics}/product-ads/unified/${encodeURIComponent(productId)}`, input));
}

export function getUnifiedDecisions(storeId: string, input: UnifiedRangeQuery = {}) {
  return storeApi<UnifiedDecisionList>(storeId, query(`${analytics}/unified/decisions`, input));
}

export function getUnifiedDataQuality(storeId: string, input: UnifiedRangeQuery = {}) {
  return storeApi<UnifiedDataQuality>(storeId, query(`${analytics}/unified/data-quality`, input));
}
