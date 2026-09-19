import { storeApi } from "@/shared/lib/store-api";
import type {
  CollectionAnalyticsDetail,
  ShopifyCollectionCreateResponse,
} from "./collection-detail.types";

export function getCollectionAnalyticsDetail(
  storeId: string,
  collectionId: string,
  page = 1,
  limit = 50,
) {
  const query = new URLSearchParams({ page: String(page), limit: String(limit) });
  return storeApi<CollectionAnalyticsDetail>(
    storeId,
    `/analytics/collections/${encodeURIComponent(collectionId)}?${query.toString()}`,
  );
}

export function createShopifyCollection(
  storeId: string,
  title: string,
  productIds: string[] = [],
) {
  return storeApi<ShopifyCollectionCreateResponse>(
    storeId,
    "/shopify/collections",
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title, productIds }),
    },
  );
}
