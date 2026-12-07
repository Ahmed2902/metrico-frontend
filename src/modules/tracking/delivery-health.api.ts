import { api } from "@/shared/lib/api";

/* Event delivery health (backend AHM-235): GET /v1/stores/:storeId/event-delivery?days=&from=&to=&provider=&compare=
   "Did the purchase signal reach each ad platform?" Counts of Metrico's delivery records. Delivery is not attribution: a
   platform accepting an event is not proof it matched a person or credited an ad. Rates can be null: Unknown, never 0. */

export type DeliveryProvider = "META" | "TIKTOK" | "GOOGLE_ADS";
export type ProviderFilter = "ALL" | DeliveryProvider;
export type ProviderState = "LIVE" | "SHADOW" | "PAUSED" | "NO_DESTINATION";
export type DeliveryAlert = "NO_PURCHASES_RECEIVED" | "DELIVERY_FAILURE_RATE" | "CREDENTIAL_RECONNECT_REQUIRED" | "PURCHASES_OVERDUE";
export type IdentifierKind = "clickId" | "browserId" | "email" | "phone" | "externalId" | "userAgent" | "ip";

export type DeliveryCell = {
  accepted: number; failed: number; failedByReason: Record<string, number>;
  inFlight: number; skipped: number; skippedByReason: Record<string, number>;
  late: number; overdue: number; finished: number;
  acceptanceRate: number | null; failureRate: number | null;
  deduplicated: { state: "UNKNOWN"; count: null; reason: string };
};
export type PurchaseGap = {
  state: "KNOWN" | "UNKNOWN"; shopifyOrders: number; accepted: number; waiting: number; failed: number; excluded: number; notQueued: number;
  gapRate: number | null; unexplainedGapRate: number | null; basis: string;
};
export type ProviderHealth = {
  provider: DeliveryProvider; label: string; displayLabel: string; beta: boolean;
  state: ProviderState; activeDestinations: number;
  capabilities: { purchaseEvents: boolean; funnelEvents: string[]; platformMatchQuality: boolean; platformDeduplicationCount: boolean };
  purchases: DeliveryCell; purchaseGap: PurchaseGap;
  match: { label: string; note: string; state: "KNOWN" | "UNKNOWN"; measured: number; coverage: Record<IdentifierKind, number | null> };
  events: ({ eventName: string; supported: boolean } & DeliveryCell)[];
  series: ({ date: string; eventName: string } & DeliveryCell)[];
  alerts: DeliveryAlert[];
};
export type DeliveryHealth = {
  contractVersion: string;
  range: { from: string; to: string; timezone: string; days: number };
  lateAfterHours: number;
  providers: ProviderHealth[];
  previous: { range: { from: string; to: string }; providers: { provider: DeliveryProvider; purchases: DeliveryCell; purchaseGap: PurchaseGap }[] } | null;
  notes: string[];
};

export type DeliveryQuery = { from?: string; to?: string; days?: number; provider?: ProviderFilter; compare?: boolean };

export function getDeliveryHealth(storeId: string, q: DeliveryQuery = {}) {
  const p = new URLSearchParams();
  if (q.from && q.to) { p.set("from", q.from); p.set("to", q.to); } else if (q.days) p.set("days", String(q.days));
  if (q.provider && q.provider !== "ALL") p.set("provider", q.provider);
  if (q.compare !== undefined) p.set("compare", String(q.compare));
  const s = p.toString();
  return api<DeliveryHealth>(`/v1/stores/${storeId}/event-delivery${s ? `?${s}` : ""}`);
}
