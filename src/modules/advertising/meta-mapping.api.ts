import { providerStoreApi } from "./advertising.api";
import type {
  MetaConfirmMappingResult,
  MetaManualProductMappingInput,
  MetaMappingAd,
  MetaMappingList,
  MetaMappingSuggestions,
  MetaMappingSummary,
} from "./meta-mapping.types";

export function getMetaMappingSummary(storeId: string) {
  return providerStoreApi<MetaMappingSummary>(storeId, "meta", "/mappings/summary");
}

export function getMetaAdMappings(storeId: string, page = 1, limit = 50) {
  const params = new URLSearchParams({ page: String(page), limit: String(limit) });
  return providerStoreApi<MetaMappingList>(storeId, "meta", `/mappings/ads?${params.toString()}`);
}

export function getMetaAdMapping(storeId: string, adId: string) {
  return providerStoreApi<MetaMappingAd>(
    storeId,
    "meta",
    `/mappings/ads/${encodeURIComponent(adId)}`,
  );
}

export function getMetaAdMappingSuggestions(storeId: string, adId: string) {
  return providerStoreApi<MetaMappingSuggestions>(
    storeId,
    "meta",
    `/mappings/ads/${encodeURIComponent(adId)}/suggestions`,
  );
}

export function confirmMetaAdMapping(storeId: string, adId: string) {
  return providerStoreApi<MetaConfirmMappingResult>(
    storeId,
    "meta",
    `/mappings/ads/${encodeURIComponent(adId)}/confirm`,
    { method: "POST" },
  );
}

export function replaceMetaAdProductMappings(
  storeId: string,
  adId: string,
  mappings: MetaManualProductMappingInput[],
) {
  return providerStoreApi<{ metaAdId: string; scope: string; mappings: MetaManualProductMappingInput[] }>(
    storeId,
    "meta",
    `/mappings/ads/${encodeURIComponent(adId)}`,
    {
      method: "PUT",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ mappings }),
    },
  );
}

export function replaceMetaAdCollectionMappings(
  storeId: string,
  adId: string,
  collectionIds: string[],
) {
  return providerStoreApi<{ metaAdId: string; scope: string; collectionIds: string[] }>(
    storeId,
    "meta",
    `/mappings/ads/${encodeURIComponent(adId)}`,
    {
      method: "PUT",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ collectionIds }),
    },
  );
}
