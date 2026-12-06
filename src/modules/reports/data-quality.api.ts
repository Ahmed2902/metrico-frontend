import { api } from "@/shared/lib/api";

/* Central data quality (backend AHM-220): GET /v1/stores/:storeId/data-quality?days=30. One list of everything that makes the store's numbers less
   trustworthy, most serious first. An area whose source could not be read is "Could not check" with its reason: never a clean badge. moneyAffected is
   null (Unknown) unless the amount really is known: it is never 0 as a stand-in. */

export type DqArea = "COSTS" | "PAYMENT_FEES" | "SHIPPING" | "SYNC" | "FX" | "ADVERTISING" | "DELIVERY" | "REGIONS";
export type DqSeverity = "INFO" | "WARNING" | "CRITICAL";
export type DqUnit = "orders" | "units" | "shipments" | "integrations" | "currencies";
export type DqItem = {
  id: string; area: DqArea; code: string; severity: DqSeverity; title: string; message: string;
  count: number | null; unit: DqUnit | null; moneyAffected: { amount: number; currencyCode: string } | null; fix: { label: string; path: string } | null;
};
export type DqAreaSummary = { area: DqArea; state: "AVAILABLE" | "UNAVAILABLE"; reason: string | null; score: number | null; items: number };
export type DataQuality = {
  range: { from: string; to: string; timezone?: string; days?: number };
  courierMode: "none" | "bosta";
  overallScore: number | null;
  areas: DqAreaSummary[]; items: DqItem[];
  counts: { critical: number; warning: number; info: number };
};

export const getDataQuality = (storeId: string, days = 30) => api<DataQuality>(`/v1/stores/${storeId}/data-quality?days=${days}`);
