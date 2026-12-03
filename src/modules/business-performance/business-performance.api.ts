import { storeApi } from "@/shared/lib/store-api";

export type RevenueState = "ASSUMED" | "PENDING_UNVERIFIED" | "DELIVERED" | "EXCLUDED" | "UNKNOWN";

export type StateCell = { orders: number; amount: number; unknownAmountOrders: number };

export type TimelineBucket = {
  date: string;
  byState: Partial<Record<RevenueState, StateCell>>;
  expectedAmount: number;
  expectedUnknownAmountOrders: number;
};

export type BusinessPerformance = {
  contractVersion: number;
  range: { from: string; to: string; timezone: string };
  currency: string;
  orders: {
    total: number;
    demandEligible: number;
    /** Orders whose demand eligibility could not be decided. Unknown, never counted as zero. */
    demandUnknown: number;
    excludedTest: number;
    otherCurrency: number;
  };
  revenue: {
    byState: Partial<Record<RevenueState, StateCell>>;
    expected: { amount: number; unknownAmountOrders: number };
  };
  series: { event: TimelineBucket[]; cohort: TimelineBucket[] };
};

export type SyncAlert = "NEVER_SYNCED" | "STALE" | "NOT_ACTIVE" | "BUDGET_PAUSED";
export type SyncProvider = "SHOPIFY" | "META" | "TIKTOK" | "GOOGLE_ADS";

export type SyncHealth = {
  day: string;
  integrations: Array<{
    provider: SyncProvider;
    connectionStatus: string;
    freshness: "FRESH" | "STALE" | "NEVER_SYNCED";
    lastSuccessAt: string | null;
    suppressRecommendations: boolean;
    bytesToday: number;
    alerts: SyncAlert[];
  }>;
  supabase: {
    status: "UNKNOWN";
    databaseBytes: null;
    storageBytes: null;
    egressBytes: null;
    reason: string;
  };
  alertCount: number;
};

export function getBusinessPerformance(storeId: string, range: { days: number } | { from: string; to: string }) {
  const query = new URLSearchParams();
  if ("from" in range) {
    query.set("from", range.from);
    query.set("to", range.to);
  } else {
    query.set("days", String(range.days));
  }
  return storeApi<BusinessPerformance>(storeId, `/business-performance?${query.toString()}`);
}

export function getSyncHealth(storeId: string) {
  return storeApi<SyncHealth>(storeId, "/sync-health");
}

export function getFeatureFlags(storeId: string) {
  return storeApi<{ flags: Record<string, boolean> }>(storeId, "/feature-flags");
}
