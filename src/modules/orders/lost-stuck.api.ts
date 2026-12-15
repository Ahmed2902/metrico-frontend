import { api } from "@/shared/lib/api";

/* Lost and stuck parcels (backend AHM-293): GET /v1/stores/:storeId/shipments/lost-stuck. A parcel with an Unknown cost has amountAtStake null: it is never counted as 0,
   and the total is never the smaller known number on its own. Export: GET /v1/stores/:storeId/exports/lost-stuck?format=csv|xlsx. */

export type LostStuckKind = "LOST_OR_DAMAGED" | "STUCK";
export type LostStuckItem = {
  kind: LostStuckKind; shipmentId: string; orderId: string | null; orderName: string | null; trackingNumber: string | null; status: string; courierStatus: string | null;
  daysStuck: number | null; currency: string | null; codAmount: number | null; productCost: number | null; amountAtStake: number | null; lastEvent: { occurredAt: string; label: string } | null;
};
export type LostStuckTotals = { parcels: number; lostOrDamaged: number; stuck: number; amountAtStake: number | null; knownAmountAtStake: number; unknownParcels: number; currency: string | null };
export type LostStuck =
  | { courierConnected: false; note: string; items: []; total: 0 }
  | { courierConnected: true; label?: string; totals: LostStuckTotals; items: LostStuckItem[]; total: number; page: number; hasMore: boolean; coverage?: { mayBeIncomplete: boolean } };

export const getLostStuck = (storeId: string, q: { page?: number; limit?: number } = {}) => {
  const p = new URLSearchParams();
  if (q.page) p.set("page", String(q.page));
  if (q.limit) p.set("limit", String(q.limit));
  const s = p.toString();
  return api<LostStuck>(`/v1/stores/${storeId}/shipments/lost-stuck${s ? `?${s}` : ""}`);
};
