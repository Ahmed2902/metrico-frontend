import { api } from "@/shared/lib/api";

/* Matching courier shipments to Shopify orders (backend, /v1/stores/:storeId/shipments). Any member reads; linking and unlinking are owner/admin only,
   limited to 120 an hour, and need a reason (3 to 500 characters) that is kept in the link history. The write bodies are strict: nothing else is sent. */

export type WaitingBecause = "LINK" | "NO_REFERENCE" | "NO_ORDER" | "AMBIGUOUS_ORDER" | "AMBIGUOUS_SHIPMENT" | "MANUAL_HISTORY" | "ALREADY_LINKED" | "NOT_FOUND" | "RACE";
export type UnmatchedShipment = {
  id: string; providerShipmentId: string; trackingNumber: string | null; merchantReference: string | null; kind: string; status: string;
  statusOccurredAt: string | null; waitingBecause: WaitingBecause | string;
};
/** `total` is how many shipments are waiting in all, not just on this page. Absent on a server that does not send it. */
export type UnmatchedPage = { items: UnmatchedShipment[]; nextCursor: string | null; total?: number };
export type LinkHistoryItem = { id: string; orderId: string | null; action: "LINKED" | "UNLINKED"; method: "AUTO_EXACT" | "MANUAL"; actorUserId: string | null; actorName?: string | null; reason: string | null; createdAt: string };
export type LinkedShipment = { id: string; trackingNumber: string | null; merchantReference: string | null; linkedOrderId: string | null; status: string };

const base = (storeId: string) => `/v1/stores/${storeId}/shipments`;
const post = (body: unknown): RequestInit => ({ method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });

export function getUnmatchedShipments(storeId: string, cursor?: string | null, limit = 25) {
  const p = new URLSearchParams({ limit: String(limit) });
  if (cursor) p.set("cursor", cursor);
  return api<UnmatchedPage>(`${base(storeId)}/unmatched?${p.toString()}`);
}
export const getShipmentLinks = (storeId: string, shipmentId: string) => api<{ items: LinkHistoryItem[] }>(`${base(storeId)}/${encodeURIComponent(shipmentId)}/links`);
export const linkShipment = (storeId: string, shipmentId: string, orderId: string, reason: string) => api<LinkedShipment>(`${base(storeId)}/${encodeURIComponent(shipmentId)}/link`, post({ orderId, reason }));
export const unlinkShipment = (storeId: string, shipmentId: string, reason: string) => api<LinkedShipment>(`${base(storeId)}/${encodeURIComponent(shipmentId)}/unlink`, post({ reason }));
