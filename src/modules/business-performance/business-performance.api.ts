import { storeApi } from "@/shared/lib/store-api";

export type RevenueState = "ASSUMED" | "PENDING_UNVERIFIED" | "DELIVERED" | "EXCLUDED" | "UNKNOWN";

export type StateCell = { orders: number; amount: number; unknownAmountOrders: number };

export type TimelineBucket = {
  date: string;
  byState: Partial<Record<RevenueState, StateCell>>;
  expectedAmount: number;
  expectedUnknownAmountOrders: number;
};

/** Courier block (AHM-210). Present when the store has a courier; null otherwise. Counts are orders. */
export type CourierRevenue = {
  mode: "ASSUMED" | "COURIER_CONFIRMED";
  /** Store-local date the live courier connection was created. Orders before it stay Assumed until the courier reports an outcome. */
  switchDate: string | null;
  confirmedDelivered: number;
  reversed: number;
  pendingWithCourier: number;
  /** Delivered orders with no courier date: counted in revenue but not on the event timeline. */
  confirmedWithoutDate?: number;
};

/** Refund and return evidence. A courier reversal is never subtracted twice with a Shopify refund. Null with no courier. */
export type CourierReconciliation = {
  deliveredButFullyRefunded: number;
  orders: { orderId: string; refunded?: number; courierOutcome?: string; amount?: number; reversalDate?: string | null }[];
};

export type BusinessPerformance = {
  contractVersion: number;
  /** Labels from the server, per state. DELIVERED reads "Courier-confirmed". Prefer these over local wording. */
  stateLabels?: Partial<Record<RevenueState, string>>;
  courier?: CourierRevenue | null;
  reconciliation?: CourierReconciliation | null;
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
    /** Null: it has never synced. Undefined: the server did not send a time that can be read. */
    lastSuccessAt?: string | null;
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
