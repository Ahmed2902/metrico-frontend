import { providerStoreApi } from "./advertising.api";
export type TikTokTrackingAudit = {
  manualConfiguration: { urlParameters: string; smartPlusUrlParameters: string; note: string };
  automaticPermissionStatus: "PROVIDER_CHECK_REQUIRED";
  coverage: { total: number; exact: number; partial: number; missing: number; exactPercent: number; truncated: boolean };
  ads: Array<{ tiktokAdId: string; name: string; advertiserId: string; campaignId: string; adGroupId: string; trackingStatus: "EXACT" | "PARTIAL" | "MISSING"; automaticSupported: boolean; automaticSkipReason: string | null }>;
};
export type TikTokTrackingResult = {
  mode: "DRY_RUN" | "AUTOMATIC"; previewToken: string | null;
  results: Array<{ tiktokAdId: string; status: "PLANNED" | "SKIPPED" | "UPDATED" | "FAILED" | "MANUAL_REQUIRED"; currentUrls?: string[]; nextUrls?: string[]; errorCode?: string; message?: string }>;
};
export function getTikTokTrackingAudit(storeId: string) { return providerStoreApi<TikTokTrackingAudit>(storeId, "tiktok", "/tracking"); }
export function applyTikTokTracking(storeId: string, input: { adIds: string[]; dryRun: boolean; previewToken?: string }) {
  return providerStoreApi<TikTokTrackingResult>(storeId, "tiktok", "/tracking/apply", {
    method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(input),
  }, { invalidateResourceCache: !input.dryRun });
}

