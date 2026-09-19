import { storeApi } from "@/shared/lib/store-api";
import type {
  IntelligenceSettings,
  IntelligenceSnapshot,
  InventoryIntelligenceMode,
  InventoryPlanningSettings,
  RecommendationLifecycleRecord,
  RecommendationLifecycleState,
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

export function getInventoryPlanningSettings(storeId: string) {
  return storeApi<InventoryPlanningSettings>(storeId, "/intelligence/settings/inventory-planning");
}

export function updateInventoryPlanningSettings(
  storeId: string,
  input: { restockLeadTimeDays: number; lowStockThreshold: number },
) {
  return storeApi<InventoryPlanningSettings>(storeId, "/intelligence/settings/inventory-planning", {
    method: "PATCH",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(input),
  });
}

export function updateRecommendationLifecycle(
  storeId: string,
  occurrenceKey: string,
  state: RecommendationLifecycleState,
) {
  return storeApi<RecommendationLifecycleRecord>(
    storeId,
    "/intelligence/recommendations/lifecycle",
    {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ occurrenceKey, state }),
    },
  );
}
