import { api } from "@/shared/lib/api";

/* Days of ad spend each account has left (backend AHM-298): GET /v1/stores/:storeId/ads/funds. Amounts are in the ad account's own currency, as of its last sync.
   An amount the platform does not share is UNKNOWN with a reason, never 0. Read only: nothing here changes a limit or tops anything up. */
export type AdFundsStatus = "OK" | "LOW" | "REACHED" | "NO_RECENT_SPEND" | "UNKNOWN";
export type AdFundsAccount = {
  id: string; providerEntityId: string; provider: "META" | "TIKTOK" | "GOOGLE_ADS"; displayLabel: string; name: string; currency: string | null;
  status: AdFundsStatus; limitedBy: "SPEND_CAP" | "BALANCE" | null; remaining: number | null; spendCap: number | null; averageDailySpend: number | null; daysLeft: number | null; asOf: string | null; reason: string | null;
};
export type AdFunds = { warningDays: number; warningDaysIsDefault: boolean; spendWindow: { from: string; to: string }; state: "OK" | "BLOCKED" | "NO_AD_ACCOUNT"; accounts: AdFundsAccount[] };

export const getAdFunds = (storeId: string, demo = false) => api<AdFunds>(`/v1/stores/${storeId}/ads/funds`, {}, demo ? { serverDemo: true } : {});
