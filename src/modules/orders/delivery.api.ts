import { api } from "@/shared/lib/api";

/* Delivery (backend AHM-213): GET /v1/stores/:storeId/delivery/overview. Shopify fulfilment counts, plus courier outcomes when a courier is connected.
   A metric is never a bare number that could pass for zero: it is AVAILABLE with its sample, or it says why not (needs a courier, data not synced,
   no final outcome yet). Rates are fractions from 0 to 1. */

export type MetricValue =
  | { state: "AVAILABLE"; value: number; sample?: number }
  | { state: "NEEDS_COURIER"; message: string }
  | { state: "DATA_NOT_SYNCED"; message: string }
  | { state: "COURIER_DATA_PENDING"; message: string };
export type RateValue = { state: "AVAILABLE" | "NO_FINAL_ORDERS"; value: number | null; of: number };
/** What refused parcels cost in courier fees. Money: null for a role that cannot see it, and absent on a server that does not send it. */
export type RefusalFees = { byCurrency: { currencyCode: string; amount: number }[]; parcelsWithoutFee: number };
export type GroupOutcome = { refusalFees?: RefusalFees | null; key: string; label: string; orders: number; final: number; delivered: number; returnedToOrigin: number; returnedAfterDelivery: number; deliveryRate: RateValue; returnToOriginRate: RateValue; postDeliveryReturnRate?: RateValue; lowSample: boolean };
export type OutcomeKey = "NO_SHIPMENT" | "IN_PROGRESS" | "DELIVERED" | "PARTIALLY_DELIVERED" | "RETURNED" | "FAILED" | "CANCELLED" | "UNKNOWN";
export type CourierOutcomes = {
  range: { from: string; to: string; timezone: string }; courierConnectedSince: string | null; truncated: boolean; unmatchedShipments: number;
  orders: number; funnel: Record<OutcomeKey, number>; final: number; delivered: number; returnedToOrigin: number; returnedAfterDelivery: number;
  deliveryRate: RateValue; returnToOriginRate: RateValue; postDeliveryReturnRate: RateValue;
  averageDeliveryDays: { state: "AVAILABLE" | "NO_DELIVERED_ORDERS"; value: number | null; sample: number; withoutDates: number };
  cashAtRisk: { byCurrency: { currencyCode: string; amount: number }[]; /** Null for a role that may not see money. */ shipmentsWithoutAmount: number | null; shipmentsWithoutCurrency: number };
  byRegion: GroupOutcome[]; byProduct: GroupOutcome[];
};
export type DeliveryOverview = {
  range: { from: string; to: string; timezone: string };
  courierMode: "none" | "bosta";
  shopify: { orders: number; unfulfilled: number; partiallyFulfilled: number; fulfilled: number; other: number; unknown: number; cancelled: number; /** Null for a role that may not see money, as is the next one. */ refunded: number | null; partiallyRefunded: number | null; timeToFulfil: MetricValue };
  courier: { deliveryRate: MetricValue; refusalRate: MetricValue; returnToOriginRate: MetricValue; averageDeliveryDays: MetricValue; outcomes: CourierOutcomes | null };
};

export type DeliveryRange = { from?: string; to?: string; days?: number };
/** For a role that may not see money the server can send no cash block at all. */
export const deliveryShape = (d: DeliveryOverview): DeliveryOverview =>
  d.courier?.outcomes && !d.courier.outcomes.cashAtRisk ? { ...d, courier: { ...d.courier, outcomes: { ...d.courier.outcomes, cashAtRisk: { byCurrency: [], shipmentsWithoutAmount: null, shipmentsWithoutCurrency: 0 } } } } : d;

export const getDeliveryOverview = (storeId: string, q: DeliveryRange = {}) => {
  const p = new URLSearchParams();
  if (q.from && q.to) { p.set("from", q.from); p.set("to", q.to); } else if (q.days) p.set("days", String(q.days));
  const s = p.toString();
  return api<DeliveryOverview>(`/v1/stores/${storeId}/delivery/overview${s ? `?${s}` : ""}`).then(deliveryShape);
};
