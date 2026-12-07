import { api } from "@/shared/lib/api";

/* Courier data quality (backend AHM-212): GET /v1/stores/:storeId/shipments/health. Where Shopify and the courier disagree. With no courier
   connected there is nothing to compare, so the screen says that: it is never a healthy badge. */

export type HealthCode = "FULFILLED_ORDER_NO_SHIPMENT" | "SHIPMENT_NO_ORDER" | "SHIPMENT_STUCK" | "SHIPMENT_FEE_MISSING" | "COD_AMOUNT_MISMATCH";
export type HealthLink = { type: "ORDER" | "SHIPMENT"; id: string; label: string; detail: string };
export type HealthItem = {
  code: HealthCode; severity: "WARNING" | "INFO";
  /** The server sends title and message; older notes called the message `summary`. */
  title?: string; message?: string; summary?: string;
  count: number; links: HealthLink[]; truncated: boolean;
};
export type CourierHealth =
  | { checkedAt: string; courierConnected: false; thresholds: Record<string, unknown>; items: []; note: string }
  | { checkedAt: string; courierConnected: true; thresholds: Record<string, unknown>; coverage: { note: string; ordersFrom: string; ordersChecked: number; shipmentsChecked: number; mayBeIncomplete: boolean }; items: HealthItem[] };

export const getCourierHealth = (storeId: string) => api<CourierHealth>(`/v1/stores/${storeId}/shipments/health`);
