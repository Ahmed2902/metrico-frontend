import { api } from "@/shared/lib/api";

/* Delivery boards (backend AHM-312 and AHM-311). Right now: GET /v1/stores/:storeId/shipments/right-now. Returns: GET /v1/stores/:storeId/shipments/returns?days= (or from, to).
   A figure the server cannot work out is null: Unknown, never 0. Without a courier both reads say so, and Right now is Shopify fulfilment only, never proof of delivery. */

export type RightNowGroupKey = "WAITING_ON_YOU" | "OUT_FOR_DELIVERY" | "IN_TRANSIT" | "NOT_PICKED_UP" | "COMING_BACK";
export type RightNowGroup = {
  group: RightNowGroupKey; label: string; hint: string; count: number; oldestDays: number | null; olderThanLimit: number; olderThanDays: number;
  cashToCollect: { amount: number | null; shipmentsWithAmount: number; shipmentsWithoutAmount: number; currency: string | null };
};
export type RightNow =
  | { courierConnected: false; checkedAt: string; basis: "SHOPIFY_FULFILMENT"; note: string; shopify: { unfulfilled: number; partiallyFulfilled: number } }
  | { courierConnected: true; checkedAt: string; basis: "COURIER"; groups: RightNowGroup[]; open: number; mayBeIncomplete: boolean };

export type ReturnReasonKey = "NOT_ANSWERING" | "REJECTED_AT_DOOR" | "WRONG_ADDRESS" | "CHANGED_MIND" | "STORE_ISSUE" | "COURIER_ISSUE" | "OTHER" | "UNKNOWN";
export type ReturnSideKey = "CUSTOMER" | "STORE" | "COURIER" | "UNKNOWN";
export type ReturnAreas = { storeReturnRate: number | null; minParcels: number; hiddenForTooFewParcels: number; rows: { area: string; parcels: number; returned: number; returnRate: number | null; previousReturnRate: number | null; vsStore: number | null }[] };
export type ReturnsRead =
  | { courierConnected: false; note: string }
  | {
    courierConnected: true; label?: string; currency: string; window: { from: string; to: string };
    /** Every rate and share here is a percent from 0 to 100. */
    closedParcels: number; returned: number; returnRate: number | null; previousReturnRate: number | null;
    why: { reason: ReturnReasonKey; count: number; sharePercent: number | null; previousSharePercent: number | null }[];
    who: { side: ReturnSideKey; count: number; sharePercent: number | null }[];
    cost: { total: number | null; knownTotal: number; perReturn: number | null; returnsWithBothFees: number; returns: number } | null;
    areas: ReturnAreas;
    /** The same by "City, District". Absent on an older server. */ districts?: ReturnAreas;
    drivers: { state: "NOT_AVAILABLE"; reason: string };
    mayBeIncomplete: boolean;
  };

/** For a role that may not see money the server can send no cash block at all. It reads as an amount that is not known, so the parcel counts still show. */
const NO_CASH: RightNowGroup["cashToCollect"] = { amount: null, shipmentsWithAmount: 0, shipmentsWithoutAmount: 0, currency: null };
export const rightNowShape = (r: RightNow): RightNow => (r.courierConnected ? { ...r, groups: r.groups.map((g) => ({ ...g, cashToCollect: g.cashToCollect ?? NO_CASH })) } : r);
export const getRightNow = (storeId: string) => api<RightNow>(`/v1/stores/${storeId}/shipments/right-now`).then(rightNowShape);
export const getReturns = (storeId: string, q: { from?: string; to?: string; days?: number } = {}) => {
  const p = new URLSearchParams();
  if (q.from && q.to) { p.set("from", q.from); p.set("to", q.to); } else if (q.days) p.set("days", String(q.days));
  const s = p.toString();
  return api<ReturnsRead>(`/v1/stores/${storeId}/shipments/returns${s ? `?${s}` : ""}`);
};
