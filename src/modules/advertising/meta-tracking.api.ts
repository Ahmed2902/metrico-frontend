import { providerStoreApi } from "./advertising.api";
import type { MetaTrackingApplyResult, MetaTrackingAudit, MetaTrackingManualConfiguration } from "./meta-tracking.types";

export function getMetaTrackingAudit(storeId: string) {
  return providerStoreApi<MetaTrackingAudit>(storeId, "meta", "/tracking");
}

export function getMetaTrackingManualConfiguration(storeId: string) {
  return providerStoreApi<MetaTrackingManualConfiguration>(storeId, "meta", "/tracking/manual");
}

export function beginMetaTrackingPermissionUpgrade(storeId: string) {
  return providerStoreApi<{ authorizationUrl: string }>(storeId, "meta", "/tracking/permission", {
    method: "POST",
  });
}

export function applyMetaTracking(
  storeId: string,
  input: { adIds?: string[]; dryRun?: boolean },
) {
  return providerStoreApi<MetaTrackingApplyResult>(
    storeId,
    "meta",
    "/tracking/apply",
    {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(input),
    },
    {
      // The provider endpoint deliberately uses POST for both preview and apply.
      // A dry run cannot mutate Meta or Metrico read models, so clearing the
      // completed analytical cache would only reintroduce tab-navigation lag.
      invalidateResourceCache: input.dryRun !== true,
    },
  );
}
