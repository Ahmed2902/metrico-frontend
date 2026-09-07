import { storeApi } from "@/shared/lib/store-api";
import type {
  IntelligenceSettings,
  IntelligenceSnapshot,
  InventoryIntelligenceMode,
} from "./intelligence.types";

export function getIntelligenceSnapshot(storeId: string, options: { fresh?: boolean } = {}) {
  const query = options.fresh ? "?fresh=true" : "";
  return storeApi<IntelligenceSnapshot>(storeId, `/intelligence/snapshot${query}`);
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
