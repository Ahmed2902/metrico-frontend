import { storeApi } from "@/shared/lib/store-api";

export type ProductMediaItem = {
  productId: string;
  imageUrl: string | null;
};

export function getProductMedia(storeId: string, productIds: string[]) {
  const params = new URLSearchParams({ ids: productIds.join(",") });
  return storeApi<{ items: ProductMediaItem[] }>(storeId, `/analytics/products/images?${params.toString()}`);
}
