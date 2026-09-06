import { storeApi } from "@/shared/lib/store-api";
import type {
  IntelligenceSettings,
  IntelligenceSnapshot,
  InventoryIntelligenceMode,
} from "./intelligence.types";

export function getIntelligenceSnapshot(storeId: string) {
  return storeApi<IntelligenceSnapshot>(storeId, "/intelligence/snapshot");
}

export function getIntelligenceSettings(storeId: string) {
  return storeApi<IntelligenceSettings>(storeId, "/intelligence/settings");
}

export function updateInventoryIntelligenceMode(
  storeId: string,
  mode: InventoryIntelligenceMode,
) {
  return storeApi<IntelligenceSettings>(storeId, "/intelligence/settings/inventory", {
    method: "PATCH",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ mode }),
  });
}
