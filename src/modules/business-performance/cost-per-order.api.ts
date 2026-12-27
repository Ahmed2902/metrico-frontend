import { api } from "@/shared/lib/api";

/* Cost per delivered order (backend AHM-274): GET /v1/stores/:storeId/business-performance/cost-per-order.
   (shipping + COD fees + packaging and other fulfilment + return loss) / delivered orders. Every figure is worked out on the server; nothing here adds it up again.
   A value that is null is Unknown or Partial, never 0. change.percent is in percent (12.3 means 12.3%), not a fraction. Money role only: a Viewer is refused. */

export type CostComponentKey = "shipping" | "codFee" | "packaging" | "returnLoss";
export type CostComponent = { knownAmount: number; unknownOrders: number; perDeliveredOrder: number | null; state: "KNOWN" | "PARTIAL" };
export type CostTotals = {
  orders: number;
  deliveredOrders: number;
  components: Record<CostComponentKey, CostComponent>;
  knownTotal: number;
  value: number | null;
  knownValue: number | null;
  state: "KNOWN" | "PARTIAL" | "NO_DELIVERED_ORDERS";
  missing: CostComponentKey[];
};
export type CostGroup = CostTotals & { key: string; label: string; lowSample: boolean };
export type DeliveredBasis = "ASSUMED" | "MIXED" | "COURIER_CONFIRMED";
export type CostPerOrderResponse = {
  range: { from: string; to: string; timezone: string };
  currency: string;
  courier: { connected: boolean };
  basis: { formula: string; delivered: string; deliveredBasis: DeliveredBasis; packaging: string; returnLoss: string; unknown: string; orders?: string };
  total: CostTotals;
  byRegion: CostGroup[];
  byProduct: CostGroup[];
  comparison: { range: { from: string; to: string }; total: CostTotals; change: { absolute: number; percent: number | null } | null } | null;
  dataQuality: { code: string; severity: "INFO" | "WARNING"; message: string; count?: number }[];
};

export type CostPerOrderQuery = { from?: string; to?: string; days?: number; compare?: boolean; compareWith?: "year" };

export function getCostPerOrder(storeId: string, query: CostPerOrderQuery = {}) {
  const q = new URLSearchParams();
  if (query.from && query.to) { q.set("from", query.from); q.set("to", query.to); } else if (query.days) q.set("days", String(query.days));
  if (query.compare !== undefined) q.set("compare", String(query.compare));
  if (query.compareWith) q.set("compareWith", query.compareWith);
  const s = q.toString();
  return api<CostPerOrderResponse>(`/v1/stores/${storeId}/business-performance/cost-per-order${s ? `?${s}` : ""}`);
}
