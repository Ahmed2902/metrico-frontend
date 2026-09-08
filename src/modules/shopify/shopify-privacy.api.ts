import { shopifyStoreApi } from "./shopify.api";
import type {
  ShopifyPrivacyDataRequestDetail,
  ShopifyPrivacyDataRequestList,
} from "./shopify-privacy.types";

export function listShopifyPrivacyDataRequests(storeId: string) {
  return shopifyStoreApi<ShopifyPrivacyDataRequestList>(storeId, "/privacy/data-requests");
}

export function getShopifyPrivacyDataRequest(storeId: string, requestId: string) {
  return shopifyStoreApi<ShopifyPrivacyDataRequestDetail>(
    storeId,
    `/privacy/data-requests/${encodeURIComponent(requestId)}`,
  );
}
