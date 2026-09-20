import { storeApi } from "@/shared/lib/store-api";
import type {
  CollectionAnalyticsDetail,
  ShopifyCollectionCreateResponse,
} from "./collection-detail.types";

const shopifyIntegrationBase = "/integrations/shopify";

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

export function createShopifyCollection(storeId: string, title: string) {
  return storeApi<ShopifyCollectionCreateResponse>(
    storeId,
    `${shopifyIntegrationBase}/collections`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title }),
    },
  );
}

export function addProductsToShopifyCollection(
  storeId: string,
  collectionId: string,
  productIds: string[],
) {
  return storeApi<{ added: number }>(
    storeId,
    `${shopifyIntegrationBase}/collections/${encodeURIComponent(collectionId)}/products`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ productIds }),
    },
  );
}
